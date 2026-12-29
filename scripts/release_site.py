"""Stamp one Flock build and verify that a deployed copy matches it."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import quote

MANIFEST = "release.json"
PUBLIC_FILES = {"index.html", "explorer.html", "explorer.js", "explorer.css", "project/index.html", "404.html", "robots.txt", "sitemap.xml"}
REPO = "angry-citizens-brigade/flock_congress"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def files(root):
    found = {}
    for path in sorted(root.rglob("*")):
        entry = path.relative_to(root)
        if (path.is_symlink() or any(part.startswith(".") for part in entry.parts)
                or any("tutorial" in part.lower() for part in entry.parts)):
            raise ValueError(f"Not allowed in public artifact: {entry}")
        if path.is_file() and entry.as_posix() != MANIFEST:
            found[entry.as_posix()] = digest(path.read_bytes())
    if not PUBLIC_FILES.issubset(found):
        raise ValueError("The public entry points are missing")
    if found["index.html"] != found["explorer.html"]:
        raise ValueError("The homepage and legacy Explorer route must match")
    for name in ("explorer.js", "explorer.html"):
        data = (root / name).read_bytes()
        if any(marker in data for marker in (b"FlockTutorialPreview", b"tutorial-studio.js", b"restoreTutorialStop")):
            raise ValueError(f"Tutorial code found in {name}")
    return found


def expected(root, commit):
    if re.fullmatch(r"[a-f0-9]{40}", commit) is None:
        raise ValueError("Expected a full Git commit SHA")
    data = {"commit": commit, "source": f"https://github.com/{REPO}/commit/{commit}", "files": files(root)}
    return (json.dumps(data, indent=2, sort_keys=True) + "\n").encode()


def verify(root, commit, fetch=None):
    manifest = expected(root, commit)
    if (root / MANIFEST).read_bytes() != manifest:
        raise ValueError("Local artifact does not match its source manifest")
    if fetch is None:
        return
    if fetch(MANIFEST) != manifest:
        raise ValueError("Hosted release.json differs from the tested artifact")
    for name, sha in json.loads(manifest)["files"].items():
        if digest(fetch(name)) != sha:
            raise ValueError(f"Hosted file differs from the tested artifact: {name}")


def live_fetch(origin, commit):
    def fetch(name):
        not_found = name == "404.html"
        if not_found:
            # Verify the platform actually serves this exact artifact with
            # HTTP 404 for a missing route, rather than a 200 homepage fallback.
            name = "__flock_release_route_that_does_not_exist__"
        elif name == "index.html" or name.endswith("/index.html"):
            name = name[:-len("index.html")]
        elif name.endswith(".html"):
            name = name[:-5]  # Cloudflare Pages clean URLs
        url = origin.rstrip("/") + "/" + quote(name, safe="/") + "?release=" + commit
        # Pages serves these public URLs to the standard curl client used by CI.
        # Preserve all manifest and byte comparisons; a denied request still fails closed.
        request = [
            "curl", "--silent", "--show-error", "--location",
            *(["--write-out", "\n%{http_code}"] if not_found else ["--fail"]),
            "--proto", "=https", "--proto-redir", "=https", "--max-redirs", "3",
            "--max-time", "15", "--header", "Cache-Control: no-cache",
            "--header", "Accept-Encoding: identity", url,
        ]
        result = subprocess.run(request, capture_output=True)
        if result.returncode:
            error = result.stderr.decode(errors="replace").strip()
            raise OSError(f"Could not verify public file {name or 'index.html'}: {error}")
        if not_found:
            body, sep, status = result.stdout.rpartition(b"\n")
            if not sep or status != b"404":
                raise ValueError("Unknown route must serve the verified 404 page with HTTP 404")
            return body
        return result.stdout
    return fetch


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("command", choices=("stamp", "verify"))
    p.add_argument("directory", type=Path)
    p.add_argument("commit")
    p.add_argument("--origin")
    args = p.parse_args()
    if args.command == "stamp":
        (args.directory / MANIFEST).write_bytes(expected(args.directory, args.commit))
        return
    if args.origin and args.origin not in ("https://staging.flock-congress.pages.dev", "https://flock-congress.pages.dev"):
        p.error("origin must be the approved Flock staging or production site")
    fetch = live_fetch(args.origin, args.commit) if args.origin else None
    for attempt in range(6 if fetch else 1):
        try:
            verify(args.directory, args.commit, fetch)
            print(f"Verified {args.origin or args.directory} at {args.commit}")
            return
        except (OSError, ValueError) as error:
            if not fetch or attempt == 5:
                p.exit(1, f"{error}\n")
            time.sleep(8)


if __name__ == "__main__":
    main()
