"""The release check rejects drift, including a stale or modified individual file."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.release_site import MANIFEST, PUBLIC_FILES, expected, live_fetch, verify
from unittest.mock import patch
from subprocess import CompletedProcess


class ReleaseSiteTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.commit = "a" * 40
        for name in PUBLIC_FILES:
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("explorer.html" if name == "index.html" else name)
        (self.root / MANIFEST).write_bytes(expected(self.root, self.commit))

    def test_live_missing_route_requires_http_404_and_exact_body(self):
        fetch = live_fetch("https://flock-congress.pages.dev", self.commit)
        body = b"<html><body>not found</body></html>\n"
        with patch("scripts.release_site.subprocess.run", return_value=CompletedProcess([], 0, body + b"\n404", b"")) as curl:
            self.assertEqual(fetch("404.html"), body)
            request = curl.call_args.args[0]
            self.assertNotIn("--fail", request)
            self.assertIn("https://flock-congress.pages.dev/__flock_release_route_that_does_not_exist__?release=" + self.commit, request)
        with patch("scripts.release_site.subprocess.run", return_value=CompletedProcess([], 0, body + b"\n200", b"")):
            with self.assertRaisesRegex(ValueError, "HTTP 404"):
                fetch("404.html")

    def test_accepts_exact_copy(self):
        verify(self.root, self.commit, lambda name: (self.root / name).read_bytes())

    def test_rejects_different_homepage(self):
        (self.root / "index.html").write_text("different board")
        with self.assertRaisesRegex(ValueError, "homepage and legacy Explorer route"):
            expected(self.root, self.commit)

    def test_rejects_mixed_deployment(self):
        def fetch(name):
            return b"stale" if name == "explorer.css" else (self.root / name).read_bytes()
        with self.assertRaisesRegex(ValueError, "Hosted file differs"):
            verify(self.root, self.commit, fetch)

    def test_rejects_wrong_commit_or_manifest(self):
        with self.assertRaisesRegex(ValueError, "Local artifact"):
            verify(self.root, "b" * 40)
        with self.assertRaisesRegex(ValueError, "Hosted release"):
            verify(self.root, self.commit, lambda name: b"stale")

    def test_rejects_tutorial_file_or_hook(self):
        p = self.root / "tutorial-studio.js"
        p.touch()
        with self.assertRaisesRegex(ValueError, "Not allowed"):
            verify(self.root, self.commit)
        p.unlink()
        (self.root / "explorer.js").write_text("window.FlockTutorialPreview")
        with self.assertRaisesRegex(ValueError, "Tutorial code"):
            verify(self.root, self.commit)

    def test_rejects_hidden_files_or_symlinks(self):
        p = self.root / ".env"
        p.touch()
        with self.assertRaisesRegex(ValueError, "Not allowed"):
            verify(self.root, self.commit)
        p.unlink()
        p = self.root / "linked.js"
        p.symlink_to(self.root / "explorer.js")
        with self.assertRaisesRegex(ValueError, "Not allowed"):
            verify(self.root, self.commit)
