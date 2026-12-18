import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class IranEvidenceTrailTests(unittest.TestCase):
    def test_evidence_is_replayable_without_movement_or_an_invented_vote(self):
        data = json.loads((ROOT / "watch/data.json").read_text())
        events = {event["id"]: event for event in data["events"]}
        frames = {record: frame for frame in data["replay"] for record in frame["records"]}
        states = {event["id"]: event for event in events.values() if event.get("custodyEvidenceState")}
        self.assertEqual(len(states), 8)
        for key, event in states.items():
            self.assertNotIn("recordedVote", event)
            self.assertNotIn("custodyRoute", event)
            self.assertNotIn("chipStatus", frames[key])
            self.assertNotIn("pieceMoves", frames[key])
            self.assertTrue(event["sources"])
            self.assertEqual(event["boardMarker"]["label"].endswith("?"), event["custodyEvidenceState"] == "missing")
            trail = event.get("evidenceTrail", {})
            for _, related in trail.get("related", []):
                self.assertIn(related, events)
            for _, _, sources in trail.get("sections", []):
                self.assertTrue(all(url.startswith("https://") for _, url in sources))
        objection = states["organ-iran-cutoff-consent-blocked"]
        self.assertEqual(objection["custodyEvidenceState"], "blocked")
        self.assertEqual(objection["custodyFloorActivity"]["alongside"], ["organ"])
        self.assertTrue(all(v["boardMarker"]["icon"] == "interview"
                            for v in states.values() if "interview" in v["status"].lower()))
        mast = states["iran-withdrawal-mast-floor-debate"]
        self.assertEqual(mast["custodyFloorActivity"]["alongside"], ["iran-withdrawal"])
        self.assertIn("freaking idiots", mast["fact"])
        self.assertIn("anonymous disclosure", mast["evidenceTrail"]["sections"][1][1])
