import tempfile
import shutil
import unittest
from xml.etree import ElementTree
from pathlib import Path
from scripts.build_site import build, inline, released_notes, render, with_web_analytics, WEB_ANALYTICS_SNIPPET, SEO_PAGES, SITE_ORIGIN

class SiteTests(unittest.TestCase):
    def test_source_links_and_html_escaping(self):
        out = inline('[House](https://example.gov/#:~:text=319.%20Luna%20(FL)) <script>')
        self.assertIn('href="https://example.gov/#:~:text=319.%20Luna%20(FL)"', out)
        self.assertIn('&lt;script&gt;', out)
        self.assertNotIn('href="javascript:', inline('[not a link](javascript:alert(1))'))

    def test_release_log_groups_physical_dates_and_ignores_unreleased(self):
        latest, out = released_notes("""## Unreleased
- Not shipped
## v.1.9.0
Released: 2026-12-14
- First & safe

- Another note
## v.1.10.0
Released: 2026-12-15
- New
## v.1.9.1
Released: 2026-12-14
- Patch
""")
        self.assertEqual(latest, "v.1.10.0")
        self.assertEqual(out.count("<time "), 2)
        self.assertEqual(out.count("<h4>"), 3)
        self.assertLess(out.index("Dec. 15, 2026"), out.index("Dec. 14, 2026"))
        self.assertLess(out.index("v.1.9.1"), out.index("v.1.9.0"))
        self.assertIn("<li>First &amp; safe</li><li>Another note</li>", out)
        self.assertNotIn("Not shipped", out)
        with self.assertRaises(ValueError):
            released_notes("## v.1.2.3\n- Missing date")

    def test_table(self):
        out = render("| Who | Action |\n| --- | --- |\n| Senator | Signed |\n")
        self.assertIn('<th scope="col">Who</th>', out)
        self.assertIn('<td>Signed</td>', out)

    def test_debate_rule_icon_has_a_white_ball_and_dark_strap(self):
        assets = Path(__file__).resolve().parent.parent / "watch"
        ns = {"s": "http://www.w3.org/2000/svg"}
        rule = ElementTree.parse(assets / "icon-debate-rules.svg")
        ball = rule.find("s:circle", ns)
        self.assertIsNotNone(ball)
        self.assertEqual(ball.attrib["fill"], "white")
        self.assertEqual(ball.attrib["stroke"], "black")
        self.assertTrue(any(e.attrib.get("stroke") == "black" for e in rule.findall("s:path", ns)))
        self.assertTrue(any(e.attrib.get("stroke") == "white" for e in rule.findall("s:path", ns)))
        debate = ElementTree.parse(assets / "icon-floor-debate.svg")
        self.assertIsNone(debate.find("s:circle", ns))

    def assert_explicit_document_structure(self, page):
        tags = ("<head>", "</head>", "<body>", "</body>", "</html>")
        for tag in tags:
            self.assertEqual(page.count(tag), 1, tag)
        self.assertEqual([page.index(tag) for tag in tags],
                         sorted(page.index(tag) for tag in tags))
        self.assertTrue(page.rstrip().endswith("</body>\n</html>"))

    def test_explorer_and_profile_explicit_document_structure(self):
        watch = Path(__file__).resolve().parent.parent / "watch"
        for name in ("explorer.html", "luna.html"):
            with self.subTest(page=name):
                page = (watch / name).read_text()
                self.assert_explicit_document_structure(page)
                self.assertLess(page.rindex("</script>"), page.index("</body>"))

    def test_web_analytics_beacon_is_exactly_once_in_all_built_public_html(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = Path(__file__).resolve().parent.parent
            for name in ("README.md", "AGENTS.md", "CHANGE.log"):
                shutil.copyfile(source / name, root / name)
            shutil.copytree(source / "watch", root / "watch")
            shutil.copytree(source / "docs" / "promo", root / "docs" / "promo")
            build(root)
            html = sorted((root / "dist").rglob("*.html"))
            self.assertEqual({p.relative_to(root / "dist").as_posix() for p in html},
                             {*SEO_PAGES, "404.html"})
            for entry in html:
                with self.subTest(page=entry.name):
                    content = entry.read_text()
                    self.assertEqual(content.count('id="acb-property-nav"'), 1)
                    self.assertEqual(content.count('data-acb-nav-style'), 1)
                    self.assertEqual(content.count('id="propertyShare"'), 1)
                    self.assertEqual(content.count('id="propertyShareDialog"'), 1)
                    self.assertIn('data-share-title="Flock Congress" data-share-url="https://flock-congress.pages.dev/"', content)
                    self.assertIn('/acb-property-share.js?v=', content)
                    self.assertIn('/acb-property-share.css?v=', content)
                    self.assertEqual(content.count('id="acb-civic-dialog"'), 1)
                    self.assertEqual(content.count('class="acb-civic-actions"'), 1)
                    for action in ("call", "write", "assemble"):
                        self.assertIn(f'data-acb-civic-action="{action}"', content)
                    self.assertIn('/acb-civic-actions.css?v=', content)
                    self.assertIn('/acb-civic-actions.js?v=', content)
                    self.assertNotIn('@@BOARD_CIVIC_ACTIONS@@', content)
                    self.assertEqual(content.count('id="board-civic-actions"'), int(entry.name in ("index.html", "explorer.html") and entry.parent == root / "dist"))


                    self.assertIn('data-acb-property="flock" href="https://flock-congress.pages.dev/" aria-current="page"', content)
                    for name in ("field", "flock", "advent", "hunt"):
                        self.assertEqual(content.count(f'data-acb-property="{name}"'), 1)
                    self.assertIn('/media/acb-stomping-eagle.png', content)
                    self.assertIn('data-acb-property="hunt" href="https://congressional-hunt.pages.dev/"', content)
                    self.assertNotIn('127.0.0.1:', content.split('<!-- acb-property-nav:start -->')[1].split('<!-- acb-property-nav:end -->')[0])
                    relative = entry.relative_to(root / "dist").as_posix()
                    if relative in SEO_PAGES:
                        path, title, description, (cover, width, height, alt) = SEO_PAGES[relative]
                        canonical = SITE_ORIGIN + path
                        self.assertEqual(content.count('rel="canonical"'), 1)
                        self.assertIn(f'rel="canonical" href="{canonical}"', content)
                        self.assertIn(f'property="og:url" content="{canonical}"', content)
                        self.assertIn(f'property="og:image" content="{SITE_ORIGIN}{cover}"', content)
                        self.assertIn(f'name="twitter:image" content="{SITE_ORIGIN}{cover}"', content)
                        self.assertTrue((root / "dist" / cover.lstrip("/")).is_file())
                        self.assertEqual(content.count('name="description"'), 1)
                    else:
                        self.assertIn('name="robots" content="noindex, follow"', content)
                        self.assertNotIn('rel="canonical"', content)
                    if relative in SEO_PAGES:
                        self.assertEqual(content.count(WEB_ANALYTICS_SNIPPET), 1)
                        self.assertEqual(content.count("https://static.cloudflareinsights.com/beacon.min.js"), 1)
                        self.assertIn(WEB_ANALYTICS_SNIPPET + "</body>", content)
                        with self.assertRaises(ValueError):
                            with_web_analytics(content)
                    else:
                        self.assertNotIn(WEB_ANALYTICS_SNIPPET, content)
                        self.assertNotIn("https://static.cloudflareinsights.com/beacon.min.js", content)
            self.assertEqual((root / "dist/index.html").read_bytes(), (root / "dist/explorer.html").read_bytes())
            sitemap = ElementTree.parse(root / "dist/sitemap.xml")
            urls = {x.text for x in sitemap.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")}
            self.assertEqual(urls, {SITE_ORIGIN + path for path, *_ in SEO_PAGES.values()})
            self.assertIn("Sitemap: " + SITE_ORIGIN + "/sitemap.xml", (root / "dist/robots.txt").read_text())


    def test_build_from_only_checked_in_inputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "README.md").write_text("# Watch Desk\n")
            (root / "AGENTS.md").write_text("# Provenance\n")
            build(root)
            self.assertIn("<h1>Watch Desk</h1>", (root / "dist/index.html").read_text())
            self.assertIn("<h1>Provenance</h1>", (root / "dist/methodology.html").read_text())
            for name in ("index.html", "methodology.html"):
                self.assert_explicit_document_structure((root / "dist" / name).read_text())

if __name__ == "__main__":
    unittest.main()
