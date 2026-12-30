"""Validate the comparison manifest independently of browser interaction."""
import json
import re
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ArchiveComparisonManifestTests(unittest.TestCase):
    def test_exact_archive_mirror_identity_and_actor(self):
        data = json.loads((ROOT / "watch/data.json").read_text())
        archive = data["archiveTextRevisions"]
        self.assertEqual(archive["compareRepository"], "angry-citizens-brigade/flock_congress")
        self.assertRegex(archive["catalogBlob"], r"^[0-9a-f]{40}$")
        events = {e["id"] for e in data["events"]}
        by_original = {}
        by_mirror = {}
        for key, r in archive["records"].items():
            self.assertIn(key, events)
            for field in ("blob", "commit", "compareCommit"):
                self.assertRegex(r[field], r"^[0-9a-f]{40}$")
            self.assertNotEqual(r["commit"], r["compareCommit"])
            self.assertTrue(r["actor"].strip())
            self.assertTrue(r["path"].startswith("119th-congress/"))
            self.assertTrue(r["source"].startswith("https://"))
            original = (r["commit"], r["path"], r["blob"])
            self.assertEqual(by_original.setdefault(original, r["compareCommit"]), r["compareCommit"])
            self.assertEqual(by_mirror.setdefault(r["compareCommit"], original), original)
        self.assertGreaterEqual(len(by_mirror), 27)
        a, b = (archive["records"][k] for k in ("senate-6691", "senate-6574"))
        self.assertNotEqual(a["path"], b["path"])
        self.assertNotEqual(a["compareCommit"], b["compareCommit"])
        self.assertIn("Roger Wicker", a["actor"])
        self.assertIn("Tom Cotton", b["actor"])
        self.assertIn("Mark Warner", b["actor"])
