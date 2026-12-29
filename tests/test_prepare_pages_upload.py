from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.prepare_pages_upload import ANCHOR, BEACON, HTML_ROUTES, ANALYTICS_HTML_ROUTES, SNIPPET, prepare
from scripts.release_site import MANIFEST, expected, verify


class PagesUploadTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / "dist"
        self.destination = Path(tmp.name) / "upload"
        self.commit = "a" * 40
        self.root.mkdir()
        for name in HTML_ROUTES:
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"<html><body>verified" + (SNIPPET if name in ANALYTICS_HTML_ROUTES else b"") + ANCHOR + b"</html>")
        for name in ("explorer.js", "explorer.css", "thread.png", "robots.txt", "sitemap.xml"):
            (self.root / name).write_bytes(b"unchanged\x00bytes")
        self.stamp()

    def stamp(self):
        (self.root / MANIFEST).write_bytes(expected(self.root, self.commit))

    def test_exact_inverse_and_unchanged_manifest(self):
        prepare(self.root, self.destination, self.commit)
        canonical = {p.relative_to(self.root).as_posix(): p.read_bytes() for p in self.root.rglob("*") if p.is_file()}
        for name, data in canonical.items():
            upload = (self.destination / name).read_bytes()
            if name in ANALYTICS_HTML_ROUTES:
                self.assertNotIn(BEACON, upload)
                self.assertEqual(data, upload.replace(ANCHOR, SNIPPET + ANCHOR))
            else:
                self.assertEqual(data, upload)
        verify(self.root, self.commit)
        # Simulate actual hosted bytes with exactly the observed Pages insertion.
        def fetch(name):
            data = (self.destination / name).read_bytes()
            return data.replace(ANCHOR, SNIPPET + ANCHOR) if name in ANALYTICS_HTML_ROUTES else data
        verify(self.root, self.commit, fetch)
        # Missing or duplicate injection must still fail unchanged hosted guard.
        with self.assertRaisesRegex(ValueError, "Hosted file differs"):
            verify(self.root, self.commit, lambda name: (self.destination / name).read_bytes())
        with self.assertRaisesRegex(ValueError, "Hosted file differs"):
            verify(self.root, self.commit, lambda name: fetch(name).replace(ANCHOR, SNIPPET + ANCHOR) if name in ANALYTICS_HTML_ROUTES else fetch(name))

    def test_404_stays_beacon_free_and_any_hosted_change_fails(self):
        original = (self.root / "404.html").read_bytes()
        prepare(self.root, self.destination, self.commit)
        self.assertEqual((self.destination / "404.html").read_bytes(), original)
        self.assertNotIn(BEACON, original)
        for changed in (original + b"arbitrary byte", original.replace(ANCHOR, SNIPPET + ANCHOR)):
            with self.subTest(changed=changed):
                with self.assertRaisesRegex(ValueError, "Hosted file differs.*404.html"):
                    verify(self.root, self.commit, lambda name: changed if name == "404.html" else (self.root / name).read_bytes())

    def test_rejects_beacon_in_canonical_404(self):
        path = self.root / "404.html"
        path.write_bytes(path.read_bytes().replace(ANCHOR, SNIPPET + ANCHOR))
        self.stamp()
        with self.assertRaisesRegex(ValueError, "404 HTML without Web Analytics"):
            prepare(self.root, self.destination, self.commit)

    def test_rejects_missing_duplicate_or_changed_snippet(self):
        page = self.root / "luna.html"
        original = page.read_bytes()
        for wrong in (original.replace(SNIPPET, b""), original.replace(SNIPPET, SNIPPET * 2), original.replace(SNIPPET, SNIPPET.replace(b" defer", b" async"))):
            with self.subTest(wrong=wrong):
                page.write_bytes(wrong)
                self.stamp()
                with self.assertRaisesRegex(ValueError, "exactly one official"):
                    prepare(self.root, self.destination, self.commit)
                self.assertFalse(self.destination.exists())

    def test_rejects_wrong_canonical_manifest_or_existing_destination(self):
        (self.root / "explorer.css").write_bytes(b"modified")
        with self.assertRaisesRegex(ValueError, "Local artifact"):
            prepare(self.root, self.destination, self.commit)
        self.stamp()
        self.destination.mkdir()
        with self.assertRaisesRegex(ValueError, "new and separate"):
            prepare(self.root, self.destination, self.commit)

    def test_rejects_extra_or_missing_html_route(self):
        (self.root / "luna.html").unlink()
        self.stamp()
        with self.assertRaisesRegex(ValueError, "six verified"):
            prepare(self.root, self.destination, self.commit)
        (self.root / "luna.html").write_bytes(b"<body>" + SNIPPET + ANCHOR)
        (self.root / "extra.html").write_bytes(b"<body>" + SNIPPET + ANCHOR)
        self.stamp()
        with self.assertRaisesRegex(ValueError, "six verified"):
            prepare(self.root, self.destination, self.commit)
