#!/usr/bin/env python3
"""Draft offline Flock projection: validated events -> board history, badges and stops.

This is not the production renderer or a source-completeness certification.
Custody comes from the producer v0.3 contract or a reviewed v0.2 sidecar;
never derive it from a namespace, actor, event order, or legacy replay frame.
Unreviewed procedure records remain visible and block promotion.
"""
import argparse
from copy import deepcopy
import json
from pathlib import Path

from plan_backbone_replay import plan
from validate_backbone_snapshot import ATLAS, CUSTODY_SCHEMA

# The only places available in watch/custody.js; keys are reviewed state names.
NODES = {
    "house_introduction": "hd", "house_committee": "hc",
    "house_floor": "hf", "committee_of_the_whole": "hf",
    "house_enrolling_clerk": "he", "senate_introduction": "sd",
    "senate_committee": "sc", "senate_floor": "sf",
    "senate_enrolling_clerk": "se", "conference": "cf",
    "president": "pr", "law": "law", "dead": "dead",
}
# Existing named connectors. A documented express bypass can be a direct arc
# with no lit connector; a source gap is always a visibly different arc.
CONNECTORS = {
    ("hd", "hc"), ("sd", "sc"), ("hc", "hf"), ("sc", "sf"),
    ("hf", "he"), ("sf", "se"), ("he", "pr"), ("se", "pr"),
    ("pr", "law"), ("pr", "dead"),
}
# Explicit proposal-only methods exercised in the reviewed slices. Their
# descriptions cannot establish custody; this is not a general transition
# table or a substitute for verified text states. Keep dispositions separate.
PROPOSAL_ONLY = {129, 258}


def evidence_key(source):
    return (source.get("url"), source.get("locator"))


def bound_evidence(values, event):
    """Require exact source URL + locator already accepted on this event."""
    return (isinstance(values, list) and bool(values)
            and all(isinstance(s, dict) for s in values)
            and all(evidence_key(s) in {evidence_key(x) for x in event["evidence"]}
                    for s in values))


def reverse(motion):
    if motion is None:
        return None
    return dict(motion, start=motion["end"], end=motion["start"],
                connectors=[[b, a] for a, b in reversed(motion["connectors"])])


def project(snapshot, reviews=None, atlas_path=ATLAS, *, legacy=None):
    """Build a read-only draft projection from a pinned, validated snapshot.

    reviews: per-event reviewed display/custody annotations, bound to exact
      evidence already on the event. No annotation = explicit unknown.
      A position has measure, location, optional exact text_id. If moving
      between nodes, both positions must carry the same verified text_id and
      explicit continuity_verified=true. Same-node observations may omit it.
      A route contains verified evidence and zero or one documented connector.
    legacy: optional read-only watch/data.json input for reviewed alias receipts.
      Legacy records never become a second event, badge, or stop here.
    """
    planned = plan(snapshot, atlas_path)
    input_events = {r["event_id"]: r for r in snapshot["events"]}
    sidecar = reviews or {}
    annotations = sidecar.get("events", {})
    if not isinstance(annotations, dict) or set(annotations) - set(input_events):
        raise ValueError("Projection review references unknown event(s)")
    review_items = deepcopy(planned["intake"]["review_items"])
    history, badges, transitions = {}, {}, {}
    roll_ids = {}
    seen_aliases = set()
    legacy_rows = {}
    if legacy is not None:
        for row in legacy.get("events", []):
            lid = row.get("id")
            if lid in legacy_rows:
                raise ValueError(f"Duplicate legacy record: {lid}")
            legacy_rows[lid] = row

    def flag(eid, reason):
        review_items.append({"event_id": eid, "reason": reason,
                             "blocks_promotion": True})

    for eid, event in sorted(input_events.items()):
        roll = event.get("roll")
        if roll is not None:
            rid = roll.get("id")
            if not rid or rid in roll_ids:
                raise ValueError(f"Missing or duplicate canonical roll: {rid!r}")
            roll_ids[rid] = eid
        annotation = annotations.get(eid)
        if snapshot["schema_version"] == CUSTODY_SCHEMA:
            # Producer owns custody; a display review may not override it.
            if annotation is not None and ({"custody_effect", "positions"} & set(annotation)):
                raise ValueError(f"{eid}: v0.3 producer custody cannot be overridden by sidecar")
            custody = event["custody"]
            annotation = dict(annotation or {"display": "badge",
                              "display_reason": "Visible until optional display review",
                              "evidence": custody["evidence"]},
                              custody_effect=custody["effect"], positions=deepcopy(custody["positions"]))
            # Translate documentary route categories to Flock geometry only here.
            for pos in annotation["positions"]:
                r = pos.get("route")
                if r:
                    before, after = pos["before"], pos["after"]
                    start, end = NODES.get(before["location"]), NODES.get(after["location"])
                    connectors = [[start, end]] if r["kind"] == "direct" and (start, end) in CONNECTORS else []
                    pos["route"] = dict(connectors=connectors, evidence=r["evidence"])
        display = "badge"
        display_reason = "Unreviewed; retain for review"
        positions = []
        motions = []
        if annotation is not None:
            if not bound_evidence(annotation.get("evidence"), event):
                raise ValueError(f"{eid}: projection review lacks event-bound evidence")
            display = annotation.get("display")
            display_reason = annotation.get("display_reason")
            if display not in {"badge", "history"} or not display_reason:
                raise ValueError(f"{eid}: missing display review decision and reason")
        else:
            flag(eid, "display_review_pending")

        # Context/gaps and unclassified or invalid method records cannot move text.
        action_blocked = any(x["event_id"] == eid and x["blocks_promotion"]
                             for x in planned["intake"]["review_items"])
        immobile = (event["event_type"] != "procedure" or action_blocked)
        if annotation is not None and annotation.get("custody_effect") not in {
                "none", "verified", "unknown"}:
            raise ValueError(f"{eid}: custody_effect must be explicit")
        rows = [] if annotation is None else annotation.get("positions", [])
        if not isinstance(rows, list):
            raise ValueError(f"{eid}: positions must be a list")
        if immobile:
            if rows or (annotation is not None and annotation.get("custody_effect") == "verified"):
                # Do not silently animate a contradictory input.
                flag(eid, "unclassified_or_nonprocedural_custody_claim")
        elif annotation is None or annotation["custody_effect"] == "unknown":
            flag(eid, "custody_projection_pending")
            # Partial evidence is a static observation, never an animated handoff.
            if snapshot["schema_version"] == CUSTODY_SCHEMA:
                for row in rows:
                    observed = {"evidence": deepcopy(row["evidence"]), "status": "incomplete_handoff"}
                    for key in ("before", "after"):
                        endpoint = row.get(key)
                        observed[key] = (dict(endpoint, node=NODES.get(endpoint["location"]))
                                         if endpoint else None)
                    positions.append(observed)
                if rows:
                    flag(eid, "incomplete_handoff")
        elif annotation["custody_effect"] == "none":
            if rows:
                raise ValueError(f"{eid}: no-effect review cannot assert positions")
        else:
            if not rows:
                flag(eid, "missing_verified_position")
            for row in rows:
                b, a = row.get("before", {}), row.get("after", {})
                start, end = NODES.get(b.get("location")), NODES.get(a.get("location"))
                if (not bound_evidence(row.get("evidence"), event)
                        or not start or not end or b.get("measure") != a.get("measure")
                        or b.get("measure") not in event["targets"]):
                    flag(eid, "text_position_unverified")
                    continue
                position = {"before": dict(b, node=start), "after": dict(a, node=end),
                            "evidence": deepcopy(row["evidence"])}
                if start == end:
                    # A move between bodies mapped to one node is not a transfer.
                    positions.append(position)
                    continue
                if event.get("method_id") in PROPOSAL_ONLY or (
                        roll is not None and roll.get("disposition") == "failed"):
                    flag(eid, "proposal_or_failed_vote_cannot_establish_transfer")
                    continue
                text_id = b.get("text_id")
                if (not text_id or a.get("text_id") != text_id
                        or row.get("continuity_verified") is not True):
                    flag(eid, "text_continuity_unverified")
                    continue
                positions.append(position)
                route = row.get("route")
                motion = {"event_id": eid, "text_id": text_id, "start": start,
                          "end": end, "connectors": [], "kind": "gap_arc",
                          "note": "Route not verified", "evidence": deepcopy(row["evidence"])}
                if route is not None:
                    if not isinstance(route, dict):
                        raise ValueError(f"{eid}: route must be an object")
                    connectors = route.get("connectors")
                    if (not bound_evidence(route.get("evidence"), event)
                            or not isinstance(connectors, list)
                            or connectors not in ([], [[start, end]])
                            or any(tuple(c) not in CONNECTORS for c in connectors)):
                        flag(eid, "route_projection_unverified")
                    else:
                        motion.update(kind="documented", note="",
                                      connectors=deepcopy(connectors),
                                      route_evidence=deepcopy(route["evidence"]))
                motions.append(motion)
        if len(motions) > 1:
            # A single exact event cannot be fabricated into ordered pseudo-events.
            flag(eid, "multiple_transfers_require_review")
        if motions and display == "history":
            # A custody transfer is material even if review called it routine.
            display = "badge"
            flag(eid, "transfer_requires_visible_badge")
        transitions[eid] = motions

        # Keep actual occurrence time separate from roll/publication metadata.
        record = {"event_id": eid, "date": event.get("date"),
                  "time_precision": event["time_precision"],
                  "event_type": event["event_type"], "method_id": event.get("method_id"),
                  "actor": event.get("actor"), "targets": deepcopy(event["targets"]),
                  "summary": event.get("summary") or event.get("label"),
                  "evidence": deepcopy(event["evidence"]), "args": deepcopy(event.get("args")),
                  "positions": positions, "legacy_evidence": [],
                  "display_reason": display_reason}
        if event["time_precision"] in {"minute", "second"}:
            record["occurred_at"] = event["occurred_at"]
        if snapshot["schema_version"] == CUSTODY_SCHEMA:
            record["actor_refs"] = deepcopy(event["actor_refs"])
            record["custody"] = deepcopy(event["custody"])
        if "occurrence_context" in event:
            record["occurrence_context"] = deepcopy(event["occurrence_context"])
        if roll is not None:
            record["roll"] = deepcopy(roll)
        for key in ("classification", "classification_note", "missing_detail", "material",
                    "relevance", "congressional_custody_effect"):
            if key in event:
                record[key] = deepcopy(event[key])
        history[eid] = record
        aliases = [] if annotation is None else annotation.get("legacy_evidence", [])
        for alias in aliases:
            lid, relation = alias.get("id"), alias.get("relation")
            old = legacy_rows.get(lid)
            if (not old or lid in seen_aliases or old.get("date") != event.get("date")
                    or relation not in {"same_action", "related_evidence_only"}
                    or not alias.get("reason") or not bound_evidence(alias.get("evidence"), event)):
                raise ValueError(f"{eid}: invalid legacy evidence alias {lid!r}")
            if relation == "same_action":
                # Current narrow migration slice: separately confirm roll identity
                # in the actual legacy record; no title-only equivalence guesses.
                if roll is None or not any(
                        s[1] in {e["url"] for e in event["evidence"]}
                        and "/Votes/" in s[1]
                        for s in old.get("sources", [])
                        if isinstance(s, list) and len(s) > 1 and isinstance(s[1], str)):
                    raise ValueError(f"{eid}: same-action legacy alias lacks roll-source identity")
            seen_aliases.add(lid)
            record["legacy_evidence"].append(
                dict(deepcopy(alias), title=old.get("title"), sources=deepcopy(old.get("sources", []))))
        # Unknown/pending/history-only records that block still get a review badge:
        # an unknown-date badge is listed in the review panel, not put at midnight.
        reasons = [x["reason"] for x in review_items if x["event_id"] == eid]
        if display == "badge" or reasons:
            badges[eid] = {"event_id": eid, "history_id": eid,
                           "draft_label": event.get("summary") or event.get("label") or "Recorded; classification pending",
                           "placement": "dated" if event.get("date") else "undated_review",
                           "review_reasons": reasons}
            if snapshot["schema_version"] == CUSTODY_SCHEMA:
                badges[eid]["actor_refs"] = deepcopy(event["actor_refs"])

    timeline = []
    for day in planned["timeline"]:
        stops = []
        for s in day["stops"]:
            members = [r["event_id"] for r in s["members"]]
            motion = None
            if s["order"] == "evidence_backed" and len(members) == 1:
                ms = transitions[members[0]]
                if len(ms) == 1:
                    motion = ms[0]
            # Static positions refer to observed per-event endpoints; never pick an
            # arbitrary end state of the unordered group from ID sorting.
            stop = {"event_ids": members,
                    "badge_ids": [eid for eid in members if eid in badges],
                    "order": s["order"], "animate": motion is not None,
                    "forward": motion, "back": reverse(motion),
                    "position_history_ids": [eid for eid in members if history[eid]["positions"]]}
            if "ordinal" in s:
                stop.update(ordinal=s["ordinal"], count=s["count"])
            stops.append(stop)
        timeline.append({"date": day["date"], "stops": stops})
    unknown = [r["event_id"] for r in planned["unknown_date_history"]]
    emitted = [i for d in timeline for s in d["stops"] for i in s["event_ids"]] + unknown
    if len(emitted) != len(input_events) or set(emitted) != set(input_events):
        raise ValueError("Projection dropped or duplicated event identity")
    return {"status": "offline_projection_draft", "release_certified": False,
            "source_status": deepcopy(snapshot["source_status"]),
            "atlas_sha256": snapshot["atlas_sha256"], "history": history, "badges": badges,
            "timeline": timeline, "unknown_date_history_ids": unknown,
            "legacy_evidence_ids": sorted(seen_aliases), "roll_event_ids": roll_ids,
            "review_items": review_items, "promotion_blocked": bool(review_items)}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("snapshot", type=Path)
    p.add_argument("--reviews", type=Path)
    p.add_argument("--legacy", type=Path)
    p.add_argument("--atlas", type=Path, default=ATLAS)
    a = p.parse_args()
    result = project(json.loads(a.snapshot.read_text()),
                     json.loads(a.reviews.read_text()) if a.reviews else None,
                     a.atlas, legacy=json.loads(a.legacy.read_text()) if a.legacy else None)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 2 if result["promotion_blocked"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
