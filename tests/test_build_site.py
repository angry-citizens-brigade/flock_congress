import tempfile
import unittest
from pathlib import Path
from scripts.build_site import build, inline, render

class SiteTests(unittest.TestCase):
    def test_source_links_and_html_escaping(self):
        out = inline('[House](https://example.gov/#:~:text=319.%20Luna%20(FL)) <script>')
        self.assertIn('href="https://example.gov/#:~:text=319.%20Luna%20(FL)"', out)
        self.assertIn('&lt;script&gt;', out)
        self.assertNotIn('href="javascript:', inline('[not a link](javascript:alert(1))'))

    def test_table(self):
        out = render("| Who | Action |\n| --- | --- |\n| Senator | Signed |\n")
        self.assertIn('<th scope="col">Who</th>', out)
        self.assertIn('<td>Signed</td>', out)

    def test_build_from_only_checked_in_inputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "README.md").write_text("# Watch Desk\n")
            (root / "AGENTS.md").write_text("# Provenance\n")
            build(root)
            self.assertIn("<h1>Watch Desk</h1>", (root / "dist/index.html").read_text())
            self.assertIn("<h1>Provenance</h1>", (root / "dist/methodology.html").read_text())

if __name__ == "__main__":
    unittest.main()
