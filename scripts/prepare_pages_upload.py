"""Derive Cloudflare Pages upload input from the exact verified Flock artifact.

Pages appends its configured Web Analytics beacon at deploy time. The canonical
build contains that exact snippet, so the release verifier compares the deployed
HTML byte-for-byte against the tested artifact. This script removes only the
single known suffix from the upload input and proves the inverse against every
manifest hash; it never changes the canonical artifact or the verifier.
"""
import argparse
import json
from pathlib import Path
from shutil import copytree

try:
    from scripts.build_site import WEB_ANALYTICS_SNIPPET
    from scripts.release_site import MANIFEST, digest, verify
except ModuleNotFoundError as exc:
    if exc.name != "scripts":
        raise
    from build_site import WEB_ANALYTICS_SNIPPET
    from release_site import MANIFEST, digest, verify

HTML_ROUTES = {"index.html", "explorer.html", "project/index.html", "methodology.html", "luna.html", "404.html"}
ANALYTICS_HTML_ROUTES = HTML_ROUTES - {"404.html"}
SNIPPET = WEB_ANALYTICS_SNIPPET.encode("utf-8")
BEACON = b"https://static.cloudflareinsights.com/beacon.min.js"
ANCHOR = b"</body>"


def prepare(source, destination, commit):
    source, destination = source.resolve(), destination.resolve()
    if destination.exists() or source in destination.parents or destination in source.parents:
        raise ValueError("Upload directory must be new and separate from the canonical artifact")
    verify(source, commit)
    manifest = (source / MANIFEST).read_bytes()
    files = json.loads(manifest)["files"]
    if {name for name in files if name.endswith(".html")} != HTML_ROUTES:
        raise ValueError("Expected the six verified Flock HTML routes")

    # The platform does not add the beacon to HTTP 404 error responses.
    # Keep the exact, intentionally beacon-free 404 unchanged.
    error = (source / "404.html").read_bytes()
    if BEACON in error or SNIPPET in error or error.count(ANCHOR) != 1:
        raise ValueError("Expected verified 404 HTML without Web Analytics")
    replacements = {}
    for name in sorted(ANALYTICS_HTML_ROUTES):
        canonical = (source / name).read_bytes()
        if (canonical.count(SNIPPET) != 1 or canonical.count(BEACON) != 1
                or canonical.count(ANCHOR) != 1 or canonical.count(SNIPPET + ANCHOR) != 1):
            raise ValueError(f"Expected exactly one official Web Analytics beacon before </body>: {name}")
        replacements[name] = canonical.replace(SNIPPET + ANCHOR, ANCHOR, 1)

    copytree(source, destination)
    for name, data in replacements.items():
        (destination / name).write_bytes(data)

    # Verify the entire new tree and invert only the known Pages transformation.
    observed = {p.relative_to(destination).as_posix() for p in destination.rglob("*") if p.is_file()}
    if observed != set(files) | {MANIFEST} or (destination / MANIFEST).read_bytes() != manifest:
        raise ValueError("Upload file set or manifest differs from canonical artifact")
    for name, expected_hash in files.items():
        data = (destination / name).read_bytes()
        if name in ANALYTICS_HTML_ROUTES:
            if BEACON in data or data.count(ANCHOR) != 1:
                raise ValueError(f"Unexpected upload HTML: {name}")
            data = data.replace(ANCHOR, SNIPPET + ANCHOR, 1)
        if digest(data) != expected_hash:
            raise ValueError(f"Reconstituted upload differs from tested bytes: {name}")
    # Also verify the original again; no transformation is permitted in dist.
    verify(source, commit)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("commit")
    args = parser.parse_args()
    prepare(args.source, args.destination, args.commit)
    print(f"Verified deterministic Pages upload input at {args.commit}; canonical artifact unchanged")


if __name__ == "__main__":
    main()
