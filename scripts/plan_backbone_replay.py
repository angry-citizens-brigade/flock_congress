#!/usr/bin/env python3
"""Build a draft replay plan from accepted backbone records, without CSS/UI effects.

An unordered day is a static group; don't fabricate a total order. Evidence-backed
precedence within it remains accessible. This is not the production board adapter.
"""
import argparse
from collections import defaultdict
import csv
import json
from pathlib import Path

from validate_backbone_snapshot import ATLAS, clock_edges, verify_snapshot


def plan(snapshot, atlas_path=ATLAS):
    report = verify_snapshot(snapshot, atlas_path)
    with atlas_path.open(encoding="utf-8-sig", newline="") as f:
        atlas = {int(r["ID"]): r for r in csv.DictReader(f, delimiter="\t")}
    days = defaultdict(list)
    unknown = []
    by_id = {r["event_id"]: r for r in snapshot["events"]}
    before = defaultdict(set)
    for e in snapshot.get("precedence", []):
        before[e["after"]].add(e["before"])
    for earlier, later in clock_edges(by_id):
        before[later].add(earlier)

    def ancestors(eid):
        todo, seen = list(before[eid]), set()
        while todo:
            source = todo.pop()
            if source not in seen:
                seen.add(source)
                todo.extend(before[source])
        return seen

    closure = {eid: ancestors(eid) for eid in by_id}
    for eid, row in by_id.items():
        method = atlas.get(row.get("method_id"))
        item = {"event_id": eid, "event_type": row["event_type"], "method_id": row.get("method_id"),
                "method_display_template": method["What was done (display text)"] if method else None,
                "summary": row.get("summary") or row.get("label"), "targets": row["targets"], "evidence": row["evidence"],
                "time_precision": row["time_precision"],
                "predecessors": sorted(before[eid]), "args": row.get("args")}
        if "occurrence_context" in row:
            item["occurrence_context"] = row["occurrence_context"]
        if row.get("date") is None:
            unknown.append(item)
        else:
            days[row["date"]].append(item)
    timeline = []
    for day, items in sorted(days.items()):
        ids = {r["event_id"] for r in items}
        # For a fully ordered set, each item has a distinct number of ancestors
        # inside the day, and the ranks must span the entire sequence.
        rank = {eid: len(closure[eid] & ids) for eid in ids}
        ordered = sorted(rank.values()) == list(range(len(ids)))
        if ordered:
            items.sort(key=lambda item: rank[item["event_id"]])
            stops = [{"members": [row], "order": "evidence_backed",
                      "ordinal": i+1, "count": len(items)} for i, row in enumerate(items)]
        else:
            # Id sort only ensures deterministic serialization.
            items.sort(key=lambda item: item["event_id"])
            stops = [{"members": items, "order": "unordered_or_partial", "animate": False}]
        timeline.append({"date": day, "stops": stops})
    # Every ID survives including gaps and unclassified history.
    emitted = [r["event_id"] for day in timeline for stop in day["stops"] for r in stop["members"]]
    emitted.extend(r["event_id"] for r in unknown)
    if len(emitted) != len(by_id) or set(emitted) != set(by_id):
        raise ValueError("Replay plan lost or duplicated an event")
    return {"intake": report, "timeline": timeline,
            "unknown_date_history": sorted(unknown, key=lambda row: row["event_id"]),
            "release_certified": False}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("snapshot", type=Path)
    p.add_argument("--atlas", type=Path, default=ATLAS)
    a = p.parse_args()
    print(json.dumps(plan(json.loads(a.snapshot.read_text()), a.atlas), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
