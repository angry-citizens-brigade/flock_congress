#!/usr/bin/env python3
"""Review-only, source-ledger-bound Flock gap and backfill projection.

This is an offline consumer of a reviewed source ledger, its disclosure register,
and the matching snapshot. It never changes canonical records or production UI.
"""
import argparse
from copy import deepcopy
import hashlib
import html
import json
from pathlib import Path
from urllib.parse import urlsplit
from project_backbone_board_draft import project
from validate_backbone_snapshot import ATLAS, CUSTODY_SCHEMA

SCHEMA = "v2-disclosure-register-review-0.1"
KINDS = {"occurrence_date_unknown": ("occurrence_date", "undated_history_only"),
         "custody_handoff_unverified": ("custody_handoff", "static_observation_no_animation")}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def evidence_keys(items):
    require(isinstance(items, list) and bool(items), "Missing disclosure evidence")
    keys = set()
    for e in items:
        require(isinstance(e, dict) and isinstance(e.get("url"), str)
                and urlsplit(e["url"]).scheme in {"http", "https"}
                and urlsplit(e["url"]).netloc and isinstance(e.get("locator"), str)
                and e["locator"], "Malformed disclosure evidence")
        keys.add(canonical(e))
    return keys


def exact_gap_ids(event):
    ids = set()
    if event["time_precision"] == "unknown":
        ids.add(f"gap:{event['event_id']}:occurrence_date")
    if event["custody"]["effect"] == "unknown":
        ids.add(f"gap:{event['event_id']}:custody_handoff")
    return ids


def validated_register(snapshot, ledger_raw, register):
    require(snapshot["schema_version"] == CUSTODY_SCHEMA, "Disclosures require v0.3 custody fields")
    require(register.get("schema") == SCHEMA and register.get("status") == "review_only_not_release_certified", "Unsupported review register")
    require(hashlib.sha256(ledger_raw).hexdigest() == register.get("ledger_sha256"), "Disclosure ledger digest mismatch")
    ledger = json.loads(ledger_raw)
    records = ledger["records"]
    prior = {r["event_id"]: r for r in records}
    events = {r["event_id"]: r for r in snapshot["events"]}
    require(len(prior) == len(records) and len(events) == len(snapshot["events"]) and set(prior) == set(events), "Disclosure snapshot does not match ledger IDs")
    require(ledger["source_status"] == snapshot["source_status"] and {canonical(x) for x in ledger.get("precedence", [])} == {canonical(x) for x in snapshot["precedence"]}, "Disclosure snapshot provenance or precedence differs")
    for eid, row in prior.items():
        event = events[eid]
        require({k:v for k,v in row.items() if k != "evidence"} == {k:v for k,v in event.items() if k != "evidence"}
                and evidence_keys(row["evidence"]) == evidence_keys(event["evidence"]), f"Disclosure ledger event differs: {eid}")
    expected = set().union(*(exact_gap_ids(e) for e in events.values()))
    gaps = register.get("gaps")
    require(isinstance(gaps,list), "Missing gap inventory")
    by_id = {}
    for g in gaps:
        gid, eid, kind = g.get("gap_id"), g.get("event_id"), g.get("type")
        require(eid in events and kind in KINDS, "Unknown event or disclosure type")
        suffix, display = KINDS[kind]
        require(gid == f"gap:{eid}:{suffix}" and gid not in by_id and g.get("display") == display, "Invalid or duplicate gap identity")
        event = events[eid]
        require(g.get("targets") == event["targets"] and g.get("known") and g.get("missing") and g.get("backfill_check"), "Incomplete disclosure details")
        supplied=evidence_keys(g.get("evidence"))
        status=g.get("status")
        require(status in {"open", "pending_resolution_review", "resolved"}, "Invalid disclosure status")
        require((status == "open") == (gid in expected), "Gap status inconsistent with exact current ledger")
        if status == "open":
            source=event["evidence"] if kind == "occurrence_date_unknown" else event["custody"]["evidence"]
            require(supplied == evidence_keys(source), "Open gap source mismatch")
            if kind == "custody_handoff_unverified":
                require(g.get("partial_positions") == event["custody"]["positions"], "Partial position claim differs")
        else:
            initial=g.get("initial_disclosure")
            require(isinstance(initial,dict) and initial.get("gap_id") == gid and initial.get("event_id") == eid and initial.get("type") == kind and g.get("first_disclosed_at"), "Historical gap lacks original disclosure")
            evidence_keys(initial.get("evidence"))
        if status == "resolved":
            ids=g.get("resolution_event_ids",[])
            require(isinstance(ids,list) and bool(ids) and all(i in events for i in ids) and g.get("resolved_at") and g.get("resolution_note"), "Missing backfill receipt")
            receipts=set().union(*(evidence_keys(events[i]["evidence"]) for i in ids))
            require(evidence_keys(g.get("resolution_evidence")) <= receipts, "Unbound resolution evidence")
        else:
            require(g.get("resolution_event_ids") == [] and not g.get("resolution_evidence"), "Unresolved gap has a resolution receipt")
        by_id[gid]=deepcopy(g)
    require(expected == {k for k,v in by_id.items() if v["status"] == "open"}, "Missing disclosure for a current gap")
    require(register.get("gap_count") == len(by_id) and register.get("distinct_affected_events") == len({v["event_id"] for v in by_id.values()}), "Disclosure counts do not match")
    return by_id


def project_disclosures(snapshot, ledger_raw, register, atlas_path=ATLAS):
    """Enrich review history; disclosures are never new procedural stops."""
    gaps=validated_register(snapshot,ledger_raw,register)
    out=project(snapshot,atlas_path=atlas_path)
    for event in snapshot["events"]:
        receipt=event.get("backfill_receipt")
        if receipt is None:
            continue
        require(isinstance(receipt,dict) and isinstance(receipt.get("prior_ledger_sha256"),str)
                and len(receipt["prior_ledger_sha256"])==64
                and all(c in "0123456789abcdef" for c in receipt["prior_ledger_sha256"])
                and isinstance(receipt.get("discovered_at"),str)
                and receipt.get("discovery_note") and receipt.get("prior_scope")
                and evidence_keys(receipt.get("evidence")) <= evidence_keys(event["evidence"]),
                "Malformed or unbound newly discovered action receipt")
        from datetime import datetime
        observed=datetime.fromisoformat(receipt["discovered_at"].replace("Z","+00:00"))
        require(observed.tzinfo is not None,"Discovery timestamp requires timezone")
        out["history"][event["event_id"]]["backfill_receipt"]=deepcopy(receipt)
    pending=set()
    for gid,g in sorted(gaps.items()):
        eid=g["event_id"]
        out["history"][eid].setdefault("disclosure_ids",[]).append(gid)
        if eid in out["badges"]:
            out["badges"][eid].setdefault("disclosure_ids",[]).append(gid)
        if g["status"] == "pending_resolution_review":
            pending.add(eid)
            reason="disclosure_backfill_review_pending"
            if not any(v["event_id"] == eid and v["reason"] == reason for v in out["review_items"]):
                out["review_items"].append({"event_id":eid,"reason":reason,"blocks_promotion":True})
            if eid in out["badges"] and reason not in out["badges"][eid]["review_reasons"]:
                out["badges"][eid]["review_reasons"].append(reason)
    for day in out["timeline"]:
        for stop in day["stops"]:
            if set(stop["event_ids"]) & pending:
                stop.update(animate=False, forward=None, back=None)
    out["promotion_blocked"]=bool(out["review_items"])
    out["disclosure_register"]={"schema":register["schema"],"status":register["status"],
         "scope":register["scope"],"checked_at":register["checked_at"],"ledger_sha256":register["ledger_sha256"],
         "gaps":gaps,"gap_count":len(gaps),"open_gap_count":sum(g["status"] != "resolved" for g in gaps.values()),
         "resolved_gap_count":sum(g["status"] == "resolved" for g in gaps.values())}
    audit=register.get("contextual_audit")
    if audit:
        event_map={e["event_id"]:e for e in snapshot["events"]}
        ids=audit["source_event_ids"]
        require(len(ids)==2 and all(x in event_map for x in ids),"Missing context endpoints")
        start,end=(event_map[x] for x in ids)
        require(start["date"]==audit["start_date"] and end["date"]==audit["end_date"] and start["date"]<=end["date"],"Context window not source-dated")
        keys=evidence_keys(audit["evidence"])
        require(keys <= evidence_keys(start["evidence"]+end["evidence"]) and
                bool(keys & evidence_keys(start["evidence"])) and bool(keys & evidence_keys(end["evidence"])), "Context evidence not bound to both endpoints")
        require(audit["gap_ids"] and len(audit["gap_ids"])==len(set(audit["gap_ids"])) and all(
                gid in gaps and gaps[gid]["type"]=="occurrence_date_unknown" and gaps[gid]["status"]=="open"
                and event_map[gaps[gid]["event_id"]]["date"] is None and
                event_map[gaps[gid]["event_id"]]["targets"]==start["targets"]==end["targets"]
                for gid in audit["gap_ids"]),"Context audit must preserve undated events")
        evidence_keys([audit["corroboration"]])
        require(len(audit["prior_register_sha256"])==64 and audit["note"] and audit["observed_at"],"Missing contextual audit receipt")
        out["disclosure_register"]["contextual_audit"]=deepcopy(audit)
    return out


def render_review(out):
    """Static, offline review preview with links; no runtime remote data calls."""
    esc=lambda x:html.escape(str(x),quote=True)
    register=out["disclosure_register"]
    def citations(items):
        return "<ul>"+"".join(f'<li><a href="{esc(e["url"])}" target="_blank" rel="noopener noreferrer">{esc(e["locator"])}</a></li>' for e in items)+"</ul>"
    cards=[]
    for gid,g in sorted(register["gaps"].items()):
        event=out["history"][g["event_id"]]
        status={"open":"Open gap", "pending_resolution_review":"Backfill review pending", "resolved":"Backfilled"}[g["status"]]
        old=g.get("initial_disclosure",g)
        missing_label="Previously missing" if g["status"] == "resolved" else "Missing"
        check_label="Original follow-up" if g["status"] == "resolved" else "Next check"
        first=g.get("first_disclosed_at",register["checked_at"])
        body=f'<p><strong>First disclosed:</strong> {esc(first)}</p><p><strong>Known:</strong> {esc(g["known"])}</p><p><strong>{missing_label}:</strong> {esc(g["missing"])}</p><p><strong>{check_label}:</strong> {esc(g["backfill_check"])}</p><h3>Original disclosure evidence</h3>'+citations(old["evidence"])
        if old["evidence"] != g["evidence"]:
            body+='<h3>Updated evidence</h3>'+citations(g["evidence"])
        if g["status"] == "resolved":
            body+=f'<h3>Backfill receipt</h3><p>{esc(g["resolved_at"])} · {esc(g["resolution_note"])}</p>'+citations(g["resolution_evidence"])
        cards.append(f'<article id="{esc(gid)}"><span class="status">{esc(status)}</span><h2>{esc(event["summary"])}</h2><p class="ident">{esc(gid)} · {esc(event.get("date") or "Occurrence date unknown")}</p>{body}</article>')
    return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Flock v2 disclosure review</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:960px;margin:auto;padding:16px;background:#f4f5f7;color:#202533}article{background:white;border:1px solid #b8beca;padding:16px;margin:16px 0;border-radius:8px;overflow-wrap:anywhere}.status{background:#fff0ce;border:1px solid #9c6917;padding:4px 8px;border-radius:4px;font-weight:bold}.ident{font-size:0.9rem;color:#4b5563}a{color:#154fa2}h2{font-size:1.2rem}h3{font-size:1rem}summary{cursor:pointer}</style><main><h1>Flock v2 • Disclosure review</h1><p><strong>Offline review prototype. Not a release or a complete record of Congress.</strong></p>'+f'<p>{len(out["history"])} source-ledger events · {register["gap_count"]} disclosed gaps · {register["open_gap_count"]} unresolved · {register["resolved_gap_count"]} backfilled.</p><p>{esc(register["scope"])}</p><p>Evidence and dates are shown without invented movements. A backfill preserves the original disclosure.</p>'+''.join(cards)+'</main></html>'


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("snapshot",type=Path); p.add_argument("ledger",type=Path); p.add_argument("register",type=Path)
    p.add_argument("--atlas",type=Path,default=ATLAS); p.add_argument("--html",action="store_true")
    a=p.parse_args()
    out=project_disclosures(json.loads(a.snapshot.read_text()),a.ledger.read_bytes(),json.loads(a.register.read_text()),a.atlas)
    print(render_review(out) if a.html else json.dumps(out,indent=2,ensure_ascii=False))
    return 2 if out["promotion_blocked"] else 0

if __name__ == "__main__":
    raise SystemExit(main())
