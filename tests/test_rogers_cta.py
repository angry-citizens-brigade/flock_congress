"""Release scope: the civic-action feature must remain out until separately approved."""
from pathlib import Path
import unittest

class HeldCTA(unittest.TestCase):
    def test_cta_not_in_release_template(self):
        source = (Path(__file__).resolve().parents[1] / "watch" / "explorer.html").read_text(encoding="utf-8")
        for marker in ("rogers-ethics-cta", "rogers-cta-style", "rogers-cta-script", "data-rogers-copy", "Got a few seconds to make a difference?"):
            self.assertNotIn(marker, source)
