import json
import re
import tempfile
import unittest
from datetime import date
from pathlib import Path
from shutil import copytree

from scripts.build_site import build

ROOT = Path(__file__).resolve().parents[1]

class ExplorerTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((ROOT / "watch/data.json").read_text())

    def test_events_and_sources_are_consistent(self):
        lanes = {lane[0] for lane in self.data["lanes"]}
        events = {row["id"]: row for row in self.data["events"]}
        future = {row["id"]: row for row in self.data["next"]}
        terms = set(self.data["terms"])
        self.assertEqual(len(events) + len(future), len(set(events) | set(future)))
        for row in [*events.values(), *future.values()]:
            self.assertTrue(row["actor"] and row["authorship"])
            self.assertTrue(all(url.startswith("https://") for _, url in row["sources"]))
            self.assertLessEqual(set(row["terms"]), terms)
            self.assertLessEqual(set(re.findall(r"\[\[([\w-]+)", row["fact"])), terms)
            if "authorEntity" in row:
                self.assertIn(row["authorEntity"], terms)
        for row in events.values():
            self.assertIn(row["lane"], lanes)
            if "date" in row:
                if row.get("scheduled"):
                    self.assertGreater(date.fromisoformat(row["date"]), date.fromisoformat(self.data["asOf"]))
                    self.assertTrue("Scheduled" in row["status"] or "Statutory" in row["status"])
                else:
                    self.assertLessEqual(date.fromisoformat(row["date"]), date.fromisoformat(self.data["asOf"]))
            else:
                self.assertLess(date.fromisoformat(row["start"]), date.fromisoformat(row["end"]))
                self.assertEqual(row["actor"], "Flock Congress")
                if "parent" in row:
                    parent = events[row["parent"]]
                    self.assertLessEqual(parent["start"], row["start"])
                    self.assertGreaterEqual(parent["end"], row["end"])
        for row in future.values():
            self.assertFalse({"date", "start", "end"}.intersection(row))
            self.assertIn("no official date", row["status"])
            self.assertLess(date.fromisoformat(row["forecast"]["start"]), date.fromisoformat(row["forecast"]["end"]))
            self.assertTrue(row["forecast"]["recheck"])
        for a, b, relation, explanation, label in self.data["edges"]:
            for node in (a, b):
                self.assertIn(node, set(events) | set(future))
            self.assertIn(relation, {"version", "reference", "related", "watch"})
            self.assertTrue(explanation)
            self.assertTrue(label)

    def test_clean_static_build_and_profile(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ("README.md", "AGENTS.md"):
                (root / name).write_bytes((ROOT / name).read_bytes())
            copytree(ROOT / "watch", root / "watch")
            build(root)
            dist = root / "dist"
            self.assertIn('href="explorer.html"', (dist / "index.html").read_text())
            explorer = (dist / "explorer.html").read_text()
            self.assertIn('id="evidence"', explorer)
            self.assertNotIn("@@DATA@@", explorer)
            self.assertIn("Not officially scheduled", explorer)
            profile = (dist / "luna.html").read_text()
            self.assertIn('href="tel:+12022255961"', profile)
            self.assertIn('https://luna.house.gov/contact/', profile)
