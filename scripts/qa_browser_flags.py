"""QA-only browser flags; default to zero analytics traffic.

An explicit analytics test can opt in deliberately. Ordinary staging and
production smoke browsers use fresh profiles and the blocking flag below.
"""
import argparse

def analytics_browser_flags(*, allow_analytics=False):
    if allow_analytics:
        return []
    # A fresh profile cannot load the Cloudflare Web Analytics client or
    # reuse a previously cached copy. Also block its separate collection host.
    return ["--host-resolver-rules=MAP static.cloudflareinsights.com ~NOTFOUND, MAP cloudflareinsights.com ~NOTFOUND"]

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--allow-analytics", action="store_true", help="Only for a deliberate analytics test")
    for flag in analytics_browser_flags(allow_analytics=parser.parse_args().allow_analytics):
        print(flag)
