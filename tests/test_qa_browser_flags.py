import unittest
from scripts.qa_browser_flags import analytics_browser_flags

class BrowserQaFlagsTests(unittest.TestCase):
    def test_analytics_blocked_by_default(self):
        flags = analytics_browser_flags()
        self.assertEqual(len(flags), 1)
        self.assertIn("MAP static.cloudflareinsights.com ~NOTFOUND", flags[0])
        self.assertIn("MAP cloudflareinsights.com ~NOTFOUND", flags[0])

    def test_only_explicit_analytics_test_can_opt_in(self):
        self.assertEqual(analytics_browser_flags(allow_analytics=True), [])
