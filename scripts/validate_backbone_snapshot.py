#!/usr/bin/env python3
"""Offline Flock v2 snapshot intake. Validate; never invent or silently drop events.

Draft schemas v0.2 and v0.3. This is not yet wired into the live renderer or a release gate.
"""
import argparse
import csv
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

SCHEMA = "0.2-draft"
CUSTODY_SCHEMA = "0.3-draft"
ROOT = Path(__file__).resolve().parents[1]
ATLAS = (ROOT / "congress_corpus" / "119th Congress" / "congress_methods"
         / "Congressional Legislative Methods Atlas_2025-2026.tsv")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def atlas_index(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    index = {}
    for row in rows:
        key = int(row["ID"])
        signature = row["Namespaced method"]
        match = re.fullmatch(r".*:: [A-Za-z_0-9]+\(([^()]*)\)", signature)
        require(match and key not in index, f"Bad or duplicate atlas signature: {key}")
        args = [a.strip() for a in match[1].split(",") if a.strip()]
        require(all(re.fullmatch(r"[A-Za-z_][A-Za-z_0-9]*", a) for a in args)
                and len(args) == len(set(args)), f"Bad atlas arguments: {key}")
        index[key] = (set(args), {a for a in args if not a.startswith("optional_")},
                      signature.startswith("Context::"), signature)
    return index


def precise_interval(row):
    """An observed minute is an interval; equal or overlapping times impose no order."""
    if row.get("time_precision") not in {"minute", "second"}:
        return None
    seen = datetime.fromisoformat(row["occurred_at"])
    utc = seen.astimezone(timezone.utc)
    return utc, utc + timedelta(seconds=60 if row["time_precision"] == "minute" else 1)


def clock_edges(by_id):
    """Only use actual occurrence observations; roll metadata/post times are not occurrences."""
    groups = {}
    for eid, row in by_id.items():
        interval = precise_interval(row)
        if interval is not None:
            groups.setdefault(row["date"], []).append((eid, interval))
    return {(a, b) for group in groups.values()
            for a, ia in group for b, ib in group if a != b and ia[1] <= ib[0]}


def bound(values, row):
    refs = {(s["url"], s["locator"]) for s in row["evidence"]}
    return (isinstance(values, list) and bool(values)
            and all(isinstance(s, dict)
                    and isinstance(s.get("url"), str) and isinstance(s.get("locator"), str)
                    and (s["url"], s["locator"]) in refs for s in values))


def verify_occurrence_context(row):
    """A schedule is context, never an actual time or precedence edge."""
    if "occurrence_context" not in row:
        return
    eid=row["event_id"]
    context=row["occurrence_context"]
    require(row.get("date") is None and row.get("time_precision") == "unknown"
            and row.get("occurred_at") is None, f"{eid}: date context cannot replace observation")
    require(isinstance(context,dict) and set(context)=={"scheduled_window","completed_by","note"}
            and isinstance(context["note"],str) and bool(context["note"].strip()),
            f"{eid}: invalid occurrence context")
    window, completed=context["scheduled_window"],context["completed_by"]
    require(isinstance(window,dict) and set(window)=={"start_date","end_date","evidence"}
            and isinstance(completed,dict) and set(completed)=={"date","evidence"},
            f"{eid}: invalid date context fields")
    try:
        values=[window["start_date"],window["end_date"],completed["date"]]
        days=[date.fromisoformat(d) for d in values]
        require(all(d.isoformat()==v for d,v in zip(days,values)) and days[0]<=days[1],
                f"{eid}: invalid scheduled window")
    except (ValueError,TypeError) as e:
        raise ValueError(f"{eid}: invalid context date") from e
    require(bound(window["evidence"],row) and bound(completed["evidence"],row),
            f"{eid}: unbound date context")

def verify_custody_contract(row):
    """Structural/evidence-reference checks, not a historical truth certification."""
    eid = row["event_id"]
    custody = row.get("custody")
    require(isinstance(custody, dict) and set(custody) == {"effect", "positions", "evidence"},
            f"{eid}: v0.3 requires explicit custody contract")
    require(custody["effect"] in {"none", "verified", "unknown"} and bound(custody["evidence"], row),
            f"{eid}: custody effect needs event-bound evidence")
    positions = custody["positions"]
    require(isinstance(positions, list), f"{eid}: invalid custody positions")
    require(custody["effect"] != "none" or not positions, f"{eid}: no-effect custody has positions")
    require(custody["effect"] != "verified" or bool(positions), f"{eid}: missing verified positions")
    require(row["event_type"] == "procedure" or custody["effect"] == "none",
            f"{eid}: nonprocedural event cannot claim custody")
    for pos in positions:
        require(isinstance(pos, dict) and set(pos) <= {"before", "after", "continuity_verified", "evidence", "route"},
                f"{eid}: invalid custody position")
        require(bound(pos.get("evidence"), row), f"{eid}: position needs event-bound evidence")
        require(type(pos.get("continuity_verified")) is bool, f"{eid}: continuity requires explicit boolean")
        before, after = pos.get("before"), pos.get("after")
        require(before is not None or after is not None, f"{eid}: empty custody position")
        for end in (before, after):
            if end is None:
                continue
            require(isinstance(end, dict) and set(end) <= {"measure", "location", "text_id"}
                    and end.get("measure") in row["targets"]
                    and isinstance(end.get("location"), str) and bool(end["location"])
                    and ("text_id" not in end or isinstance(end["text_id"], str) and bool(end["text_id"])),
                    f"{eid}: invalid source custody endpoint")
        if before is None or after is None:
            require(custody["effect"] == "unknown" and not pos["continuity_verified"] and "route" not in pos,
                    f"{eid}: incomplete endpoint cannot establish handoff")
        else:
            require(before["measure"] == after["measure"], f"{eid}: different measures cannot establish handoff")
            if pos["continuity_verified"]:
                require(bool(before.get("text_id")) and before.get("text_id") == after.get("text_id"),
                        f"{eid}: continuity requires same exact text version")
        if "route" in pos:
            route = pos["route"]
            require(isinstance(route, dict) and set(route) == {"kind", "evidence"}
                    and route["kind"] in {"direct", "documented_bypass"}
                    and bound(route["evidence"], row) and pos["continuity_verified"],
                    f"{eid}: route claim lacks evidence or continuity")
    actors = row.get("actor_refs")
    require(isinstance(actors, list), f"{eid}: actor_refs required (empty if unknown)")
    seen = set()
    for actor in actors:
        require(isinstance(actor, dict) and set(actor) == {"actor_id", "role", "label", "evidence"}
                and isinstance(actor["actor_id"], str)
                and re.fullmatch(r"[a-z][a-z0-9_-]*:[^\s:]+", actor["actor_id"])
                and isinstance(actor["role"], str) and bool(actor["role"].strip())
                and isinstance(actor["label"], str) and bool(actor["label"].strip())
                and bound(actor["evidence"], row), f"{eid}: invalid or unbound actor reference")
        key = (actor["actor_id"], actor["role"])
        require(key not in seen, f"{eid}: duplicate actor role")
        seen.add(key)


def verify_snapshot(snapshot, atlas_path=ATLAS):
    expected = hashlib.sha256(atlas_path.read_bytes()).hexdigest()
    schema = snapshot.get("schema_version")
    require(schema in {SCHEMA, CUSTODY_SCHEMA}, "Unsupported snapshot schema")
    require(snapshot.get("atlas_sha256") == expected, "Atlas revision differs from snapshot")
    require(isinstance(snapshot.get("source_status"), dict) and snapshot["source_status"],
            "Source freshness inventory required")
    methods = atlas_index(atlas_path)
    events = snapshot.get("events")
    require(isinstance(events, list) and events, "No accepted events")
    by_id, reviews = {}, []
    for row in events:
        eid = row.get("event_id")
        require(isinstance(eid, str) and eid.strip() and eid not in by_id,
                f"Missing or duplicate canonical event ID: {eid!r}")
        by_id[eid] = row
        precision = row.get("time_precision")
        day = row.get("date")
        if day is None:
            require(precision == "unknown", f"{eid}: missing observed date without unknown precision")
            reviews.append({"event_id": eid, "reason": "date_unknown", "blocks_promotion": True})
        else:
            try:
                require(date.fromisoformat(day).isoformat() == day, f"{eid}: noncanonical date")
            except (TypeError, ValueError) as e:
                raise ValueError(f"{eid}: invalid observed date") from e
        require(precision in {"day", "minute", "second", "shared_block", "unknown"},
                f"{eid}: unsupported time precision")
        when = row.get("occurred_at")
        if precision in {"minute", "second"}:
            try:
                parsed = datetime.fromisoformat(when)
                require(parsed.tzinfo is not None, f"{eid}: timestamp lacks offset")
                require(parsed.date().isoformat() == day, f"{eid}: timestamp and recorded date disagree")
                require(not parsed.microsecond and (precision == "second" or not parsed.second),
                        f"{eid}: timestamp exceeds its stated precision")
            except (TypeError, ValueError) as e:
                raise ValueError(f"{eid}: invalid precise occurrence time") from e
        else:
            require(when is None, f"{eid}: do not forge a clock time from {precision} precision")
        require(isinstance(row.get("targets"), list) and row["targets"] and
                all(isinstance(t, str) and t for t in row["targets"]),
                f"{eid}: missing target references")
        evidence = row.get("evidence")
        require(isinstance(evidence, list) and evidence and all(
                isinstance(s, dict) and urlsplit(s.get("url", "")).scheme == "https"
                and bool(urlsplit(s["url"]).netloc) and bool(s.get("locator"))
                for s in evidence), f"{eid}: missing source URL or locator")
        verify_occurrence_context(row)
        kind = row.get("event_type")
        require(kind in {"procedure", "context", "coverage_gap"}, f"{eid}: unknown event type")
        if schema == CUSTODY_SCHEMA:
            verify_custody_contract(row)
        else:
            require("custody" not in row and "actor_refs" not in row, f"{eid}: v0.3 fields in v0.2 snapshot")
        if kind == "context":
            require(row.get("congressional_custody_effect") == "none" and
                    bool(row.get("relevance")), f"{eid}: context cannot move text")
        if kind == "coverage_gap":
            require(row.get("method_id") is None and row.get("congressional_custody_effect") == "none"
                    and bool(row.get("missing_detail")) and type(row.get("material")) is bool,
                    f"{eid}: gap is not a fabricated action and needs materiality")
            if row["material"]:
                reviews.append({"event_id": eid, "reason": "material_coverage_gap",
                                "blocks_promotion": True})
            continue
        method = row.get("method_id")
        args = row.get("args")
        if method is None:
            require(row.get("classification") == "pending", f"{eid}: missing classification")
            reviews.append({"event_id": eid, "reason": "classification_pending",
                            "blocks_promotion": True})
            continue
        require(type(method) is int and method in methods, f"{eid}: unknown canonical method ID")
        permitted, required, is_context, signature = methods[method]
        if signature == "Chamber:: Intake:: hold_at_desk(item)":
            bodies = {a["actor_id"] for a in row.get("actor_refs", [])
                      if a["role"] == "procedural_body"}
            require(len(bodies) == 1 and bodies <= {"body:house", "body:senate"},
                    f"{eid}: shared desk hold requires exactly one verified receiving chamber")
            # The desk status itself may not prove a move. Incomplete handoffs
            # must remain disclosed; a claimed verified transfer is invalid.
            require(row.get("custody", {}).get("effect") != "verified",
                    f"{eid}: desk hold alone cannot establish a verified transfer")
        require(is_context == (kind == "context"), f"{eid}: method namespace and event type differ")
        require(isinstance(args, dict), f"{eid}: missing typed argument map")
        require(set(args) <= permitted, f"{eid}: unexpected arguments {sorted(set(args)-permitted)}")
        missing = required - {key for key, value in args.items()
                              if value is not None and value not in ("", [], {})}
        if missing:
            reviews.append({"event_id": eid, "reason": "missing_required_arguments",
                            "arguments": sorted(missing), "blocks_promotion": True})
    # Evidence-backed precedence graph; don't infer order from array or event ID.
    edges = snapshot.get("precedence", [])
    require(isinstance(edges, list), "Invalid precedence graph")
    graph = {eid: set() for eid in by_id}
    for edge in edges:
        before, after = edge.get("before"), edge.get("after")
        require(before in by_id and after in by_id and before != after,
                "Dangling or self-referential precedence")
        require(bool(edge.get("evidence")), "Precedence must be sourced")
        first, second = by_id[before].get("date"), by_id[after].get("date")
        require(first is None or second is None or first <= second,
                "Precedence contradicts recorded day")
        graph[before].add(after)
    for before, after in clock_edges(by_id):
        graph[before].add(after)
    visiting, done = set(), set()

    def visit(eid):
        require(eid not in visiting, "Precedence cycle")
        if eid in done:
            return
        visiting.add(eid)
        for target in graph[eid]:
            visit(target)
        visiting.remove(eid)
        done.add(eid)

    for eid in graph:
        visit(eid)
    return {"schema_version": schema, "atlas_sha256": expected,
            "event_count": len(by_id), "review_items": reviews,
            "intake_blocked": bool(reviews), "release_certified": False,
            "event_ids": sorted(by_id)}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("snapshot", type=Path)
    p.add_argument("--atlas", type=Path, default=ATLAS)
    a = p.parse_args()
    result = verify_snapshot(json.loads(a.snapshot.read_text()), a.atlas)
    print(json.dumps(result, indent=2))
    return 2 if result["intake_blocked"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
