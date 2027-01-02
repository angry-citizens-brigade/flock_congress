#!/usr/bin/env python3
"""Render the checked-in brief and methodology as a dependency-free static site."""
from base64 import b64encode
from datetime import date
from hashlib import sha256
from html import escape
from pathlib import Path
import json
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
INLINE = re.compile(r"\[([^\]\n]+)\]\((https://(?:[^()\s]|\([^()\s]*\))+)\)|\*\*([^*\n]+)\*\*|\x60([^\x60\n]+)\x60")

LOGO = '<img src="watch/flock-congress-acb-sticker.png" width="320" alt="Flock Congress by Angry Citizens Brigade">'
IMAGE = r"!\[([^\]\n]+)\]\((docs/(?:screenshots|promo)/[a-z0-9-]+\.(?:jpg|png))\)"
VIDEO = r"(docs/promo/[a-z0-9-]+\.mp4)"
SCREENSHOT = re.compile(IMAGE)
VIDEO_THUMB = re.compile(r"\[" + IMAGE + r"\]\(" + VIDEO + r"\)")
VIDEO_LINK = re.compile(r"\[([^\]\n]+)\]\(" + VIDEO + r"\)")

# Public Flock Web Analytics site identifier, copied from the official Pages
# beacon. This is intentionally in the tested artifact, not injected by the edge.
WEB_ANALYTICS_SNIPPET = '<!-- Cloudflare Pages Analytics --><script defer src=\'https://static.cloudflareinsights.com/beacon.min.js\' data-cf-beacon=\'{"token": "742352a859374d1da7cfcbf9b65755e7"}\'></script><!-- Cloudflare Pages Analytics -->'

SITE_ORIGIN = "https://flock-congress.pages.dev"
SOCIAL_COVER = ("/docs/promo/bill-replay-cover.jpg", 1440, 810, "Flock Congress legislative replay board")
SEO_PAGES = {
    "index.html": ("/", "Flock Congress | Legislative Watch", "Follow bills, votes, and changes to legislative text in the U.S. Congress, with links to the official records.", SOCIAL_COVER),
    "explorer.html": ("/", "Flock Congress | Legislative Watch", "Follow bills, votes, and changes to legislative text in the U.S. Congress, with links to the official records.", SOCIAL_COVER),
    "project/index.html": ("/project/", "Flock Congress · Project Docs", "Learn how Flock Congress tracks bills, votes, and changes to legislative text.", SOCIAL_COVER),
    "methodology.html": ("/methodology", "Flock Congress · Methodology", "Read the evidence, verification, legislative tracking, and release methods behind Flock Congress.", SOCIAL_COVER),
    "luna.html": ("/luna", "Representative Luna (R–FL) | Flock Congress", "Explore Representative Anna Paulina Luna’s recorded legislative activity and amendments, with links to original congressional records.", ("/docs/promo/luna-amendment-panel.png", 2048, 1150, "Flock Congress evidence panel for Representative Luna’s amendment")),
}


def with_seo(html, entry):
    path, title, description, (cover, width, height, alt) = SEO_PAGES[entry]
    url = SITE_ORIGIN + path
    image_url = SITE_ORIGIN + cover
    # Replace the existing canonical and description where already present;
    # leave every other byte of the source head untouched.
    html = re.sub(r'<link rel="canonical" href="[^"]*">\s*', '', html)
    html = re.sub(r'<meta name="description" content="[^"]*">\s*', '', html)
    attrs = [
        ("name", "description", description),
        ("property", "og:type", "website"),
        ("property", "og:site_name", "Flock Congress"),
        ("property", "og:title", title),
        ("property", "og:description", description),
        ("property", "og:url", url),
        ("property", "og:image", image_url),
        ("property", "og:image:width", str(width)),
        ("property", "og:image:height", str(height)),
        ("property", "og:image:alt", alt),
        ("name", "twitter:card", "summary_large_image"),
        ("name", "twitter:title", title),
        ("name", "twitter:description", description),
        ("name", "twitter:image", image_url),
        ("name", "twitter:image:alt", alt),
    ]
    head = f'<link rel="canonical" href="{escape(url, quote=True)}">\n' + "\n".join(
        f'<meta {kind}="{key}" content="{escape(value, quote=True)}">' for kind, key, value in attrs
    ) + "\n"
    if html.count("</head>") != 1:
        raise ValueError("Expected one explicit head")
    return html.replace("</head>", head + "</head>", 1)


def write_crawl_files(dest):
    paths = sorted({path for path, *_ in SEO_PAGES.values()})
    (dest / "robots.txt").write_text(
        "User-agent: *\nAllow: /\nSitemap: " + SITE_ORIGIN + "/sitemap.xml\n", encoding="utf-8")
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    sitemap += "".join(f"  <url><loc>{SITE_ORIGIN}{path}</loc></url>\n" for path in paths)
    (dest / "sitemap.xml").write_text(sitemap + "</urlset>\n", encoding="utf-8")
    (dest / "404.html").write_text("""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, follow">
<title>Page not found | Flock Congress</title>
<style>body{font:1rem/1.6 system-ui,sans-serif;margin:0;background:#f4f6f9;color:#182034}main{max-width:55rem;margin:auto;padding:2rem 1.2rem}a{color:#164f99}</style>
</head>
<body>
<main><h1>Page not found</h1><p>This address does not match a Flock Congress page.</p><p><a href="/">Open the legislative board</a> · <a href="/project/">Project docs</a> · <a href="/methodology">Methodology</a></p></main>
</body>
</html>
""", encoding="utf-8")


def with_web_analytics(html):
    if html.count("</body>") != 1 or "https://static.cloudflareinsights.com/beacon.min.js" in html:
        raise ValueError("Expected a single explicit body and no existing Web Analytics beacon")
    return html.replace("</body>", WEB_ANALYTICS_SNIPPET + "</body>", 1)


def image(alt, path):
    return f'<img src="{escape(path, quote=True)}" alt="{escape(alt, quote=True)}" loading="lazy">'

def inline(line):
    if "[Release log](CHANGE.log)" in line:
        before, after = line.split("[Release log](CHANGE.log)", 1)
        return inline(before) + '<a href="CHANGE.log">Release log</a>' + inline(after)
    if line == LOGO:
        return LOGO.replace('src="watch/', 'src="')
    screenshot = SCREENSHOT.fullmatch(line)
    if screenshot:
        return image(*screenshot.groups())
    thumbnail = VIDEO_THUMB.fullmatch(line)
    if thumbnail:
        alt, path, video = thumbnail.groups()
        return f'<a href="{escape(video, quote=True)}">{image(alt, path)}</a>'
    video_link = VIDEO_LINK.fullmatch(line)
    if video_link:
        label, video = video_link.groups()
        return f'<a href="{escape(video, quote=True)}">{escape(label)}</a>'
    chunks, pos = [], 0
    for token in INLINE.finditer(line):
        chunks.append(escape(line[pos:token.start()]))
        label, url, bold, code = token.groups()
        if url:
            chunks.append(f'<a href="{escape(url, quote=True)}" target="_blank" rel="noopener noreferrer">{escape(label)}</a>')
        elif bold:
            chunks.append(f"<strong>{escape(bold)}</strong>")
        else:
            chunks.append(f"<code>{escape(code)}</code>")
        pos = token.end()
    chunks.append(escape(line[pos:]))
    return "".join(chunks)

def render(markdown):
    lines, out, i = markdown.splitlines(), [], 0
    while i < len(lines):
        line = lines[i]
        i += 1
        if not line.strip():
            continue
        if line.startswith(chr(96) * 3):
            block = []
            while i < len(lines) and not lines[i].startswith(chr(96) * 3):
                block.append(lines[i])
                i += 1
            i += 1
            out.append("<pre><code>" + escape("\n".join(block)) + "</code></pre>")
        elif re.match(r"^#{1,6} ", line):
            mark, title = line.split(" ", 1)
            n = len(mark)
            out.append(f"<h{n}>{inline(title)}</h{n}>")
        elif line.startswith("- "):
            items = [line[2:]]
            while i < len(lines) and lines[i].startswith("- "):
                items.append(lines[i][2:])
                i += 1
            out.append("<ul>" + "".join(f"<li>{inline(item)}</li>" for item in items) + "</ul>")
        elif line.startswith("|") and i < len(lines) and re.fullmatch(r"[| :\-]+", lines[i]):
            def cells(row, tag):
                scope = ' scope="col"' if tag == "th" else ""
                return "<tr>" + "".join(f"<{tag}{scope}>{inline(c.strip())}</{tag}>" for c in row.strip("|").split("|")) + "</tr>"
            header = cells(line, "th")
            i += 1
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append(cells(lines[i], "td"))
                i += 1
            out.append('<div class="table"><table><thead>' + header + '</thead><tbody>' + "".join(rows) + "</tbody></table></div>")
        else:
            out.append(f"<p>{inline(line)}</p>")
    return "\n".join(out)

def released_notes(markdown):
    """Render only dated, numbered entries from the checkout's release log."""
    sections = re.split(r"^## (.+)$", markdown, flags=re.MULTILINE)
    groups = {}
    newest = None
    for title, notes in zip(sections[1::2], sections[2::2]):
        if not re.fullmatch(r"v\.\d+\.\d+\.\d+", title):
            continue
        stamp = re.search(r"^Released: (\d{4}-\d{2}-\d{2})$", notes, re.MULTILINE)
        if not stamp:
            raise ValueError(f"Missing Released: YYYY-MM-DD in {title}")
        day = date.fromisoformat(stamp[1])
        version = tuple(int(part) for part in title[2:].split("."))
        newest = max(newest, (version, title)) if newest else (version, title)
        clean = notes[:stamp.start()] + notes[stamp.end():]
        clean = re.sub(r"(?<=\n)\n+(?=- )", "", clean.strip())
        groups.setdefault(day, []).append((version, title, clean))
    output = []
    for day, entries in sorted(groups.items(), reverse=True):
        label = f"{day:%b}. {day.day}, {day.year}"
        output.append(f'<section class="release-log-day"><h3><time datetime="{day}">{label}</time></h3>')
        for _, title, notes in sorted(entries, reverse=True):
            output.append(f'<section class="release-log-version"><h4>{title}</h4>{render(notes)}</section>')
        output.append('</section>')
    return (newest[1] if newest else "", "".join(output))


def build(root=ROOT):
    dest = root / "dist"
    dest.mkdir(exist_ok=True)
    changelog = root / "CHANGE.log"
    if changelog.is_file():
        (dest / "CHANGE.log").write_bytes(changelog.read_bytes())
    watch = root / "watch"
    has_explorer = watch.is_dir()
    project = "project/index.html" if has_explorer else "index.html"
    for source, target, title in (("README.md", project, "Flock Congress · Project Docs"), ("AGENTS.md", "methodology.html", "Flock Congress · Methodology")):
        body = render((root / source).read_text(encoding="utf-8"))
        site_nav = '<a href="index.html">Watch Desk</a><a href="methodology.html">Methodology and handoff</a>'
        project_meta = ""
        if has_explorer:
            site_nav = '<a href="/">Explorer</a><a href="/project/">Project docs</a><a href="/methodology">Methodology and handoff</a>'
            if target == project:
                project_meta = (
                    '<base href="/">\n'
                    '<link rel="canonical" href="https://flock-congress.pages.dev/project/">\n'
                    '<meta name="description" content="Learn how Flock Congress tracks bills, votes, and changes to legislative text.">'
                )
                body = body.replace("</h1>", '</h1><p><a href="/"><strong>Open the interactive legislative trail →</strong></a></p>', 1)
        html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
{project_meta}
<style>
body{{font:1rem/1.6 system-ui,sans-serif;margin:0;background:#f4f6f9;color:#182034}}
nav,main{{max-width:60rem;margin:auto;padding:1rem 1.2rem}}
nav a{{margin-right:1rem}} a{{color:#164f99}} a:focus-visible{{outline:3px solid #a43100;outline-offset:3px}}
main img{{max-width:100%;height:auto}}
li{{margin:.6rem 0}} code,pre{{background:#e9edf5}}pre{{padding:1rem;overflow:auto}}
.table{{overflow:auto}}table{{border-collapse:collapse;width:100%}}td,th{{text-align:left;vertical-align:top;padding:.6rem;border:1px solid #aab4c6}}
</style>
</head>
<body>
<nav aria-label="Site">{site_nav}</nav>
<main>{body}</main>
</body>
</html>
"""
        output = dest / target
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(html, encoding="utf-8")

    for folder, suffixes in (("screenshots", (".jpg",)), ("promo", (".jpg", ".png", ".mp4"))):
        for suffix in suffixes:
            for asset in (root / "docs" / folder).glob(f"*{suffix}"):
                target = dest / "docs" / folder / asset.name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(asset.read_bytes())

    if has_explorer:
        dataset = json.loads((watch / "data.json").read_text(encoding="utf-8"))
        if (root / "backbone-review" / "snapshot.json").is_file():
            try:
                from scripts.native_backbone import compile_native
            except ModuleNotFoundError as exc:
                if exc.name != "scripts": raise
                from native_backbone import compile_native
            dataset = compile_native(dataset, root)
        evidence = json.dumps(dataset, ensure_ascii=True).replace("<", r"\u003c")
        page = (watch / "explorer.html").read_text(encoding="utf-8")
        for attr, asset in (("href", "explorer.css"), ("href", "comic-burst.png"), ("href", "apple-touch-icon.png"), ("href", "flock.webmanifest"), ("src", "explorer.js"), ("src", "custody.js"), ("src", "acb-red-alert.js"), ("src", "flock-congress-acb-sticker.png")):
            version = sha256((watch / asset).read_bytes()).hexdigest()[:12]
            page = page.replace(f'{attr}="{asset}"', f'{attr}="{asset}?v={version}"')
        # Keep the startup logo available even on a cache-bypassing phone
        # refresh; don't race a second request for the large desktop sticker.
        intro = watch / "flock-congress-phone-intro.webp"
        if intro.is_file():
            encoded = b64encode(intro.read_bytes()).decode("ascii")
            page = page.replace("@@PHONE_INTRO_IMAGE@@", "data:image/webp;base64," + encoded)
        else:
            stamp = sha256((watch / "flock-congress-acb-sticker.png").read_bytes()).hexdigest()[:12]
            page = page.replace("@@PHONE_INTRO_IMAGE@@", f"flock-congress-acb-sticker.png?v={stamp}")
        version, notes = released_notes(changelog.read_text(encoding="utf-8")) if changelog.is_file() else ("", "")
        page = (page.replace("@@DATA@@", evidence)
                .replace("@@RELEASE_VERSION@@", version)
                .replace("@@RELEASE_TRIGGER_STATE@@", "" if version else " hidden")
                .replace("@@RELEASE_NOTES@@", notes))
        # Serve Explorer directly at /; keep the old route and its deep links working.
        for entry in ("index.html", "explorer.html"):
            (dest / entry).write_text(page, encoding="utf-8")
        for asset in ("apple-touch-icon.png", "flock.webmanifest", "home-icon-192.png", "home-icon-512.png", "home-icon-maskable.png", "explorer.css", "explorer.js", "custody.js", "luna.html", "icon-letter.png", "icon-amendment.png", "icon-vote.png", "icon-draft.png", "icon-public-law.svg", "icon-signing.svg", "icon-debate-rules.svg", "icon-floor-debate.svg", "icon-hearing.svg", "icon-procedure.svg", "icon-board-flag.svg", "icon-public-speech.svg", "icon-interview.svg", "icon-consent.svg", "icon-frankenstein.svg", "icon-committee-hold.svg", "comic-burst.png", "flock-congress-acb-sticker.png", "UnifrakturMaguntia-Book.ttf", "UnifrakturMaguntia-OFL.txt", "acb-red-alert.js", "acb-red-alert.css", "thread.png"):
            (dest / asset).write_bytes((watch / asset).read_bytes())

        # Reuse the checked-in Brigade header across the public property routes.
        # Build from source inputs, retaining the existing origin analytics contract.
        try:
            from scripts.property_nav import CSS, install
        except ModuleNotFoundError as exc:
            if exc.name != "scripts": raise
            from property_nav import CSS, install
        game_url = "https://congressional-hunt.pages.dev/"
        (dest / "acb-property-nav.css").write_text(CSS, encoding="utf-8")
        (dest / "media").mkdir(exist_ok=True)
        for name in ("acb-stomping-eagle.png", "finger-paint.ttf", "finger-paint-OFL.txt"):
            (dest / "media" / name).write_bytes((watch / "media" / name).read_bytes())
        write_crawl_files(dest)
        for asset in ("acb-property-share.css", "acb-property-share.js"):
            (dest / asset).write_bytes((watch / asset).read_bytes())
        share_style = sha256((watch / "acb-property-share.css").read_bytes()).hexdigest()[:12]
        share_script = sha256((watch / "acb-property-share.js").read_bytes()).hexdigest()[:12]
        for entry in (*SEO_PAGES, "404.html"):
            target = dest / entry
            if entry in SEO_PAGES:
                target.write_text(with_seo(target.read_text(encoding="utf-8"), entry), encoding="utf-8")
            install(target, "flock", game_url=game_url)
            share_dialog = f"""<dialog id="propertyShareDialog" class="property-share-dialog" aria-labelledby="propertyShareTitle">
<div class="property-share-modal-top"><div class="acb-share-heading"><svg class="acb-panel-share-lead" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V2m-5 5 5-5 5 5m-2 3h5v11H4V10h5"/></svg><h2 id="propertyShareTitle">Share flock congress</h2></div><button type="button" id="closePropertyShare" autofocus>Close</button></div>
<p>Share flock congress with friends. Only the public homepage link is shared.</p>
<div class="property-share-actions"><button type="button" id="nativePropertyShare"><span class="property-share-icon" aria-hidden="true"></span><span>Share</span></button><button type="button" id="copyPropertyLink">Copy link</button></div>
<div class="property-share-networks" aria-label="Share options"></div>
<p id="propertyShareStatus" role="status" aria-live="polite"></p>
<input id="propertyShareUrl" type="url" aria-label="Public Flock Congress link" readonly value="{SITE_ORIGIN}/" hidden>
</dialog>
<script src="/acb-property-share.js?v={share_script}" defer></script>
"""
            html = target.read_text(encoding="utf-8")
            html = html.replace("</head>", f'<link rel="stylesheet" href="/acb-property-share.css?v={share_style}">\n</head>', 1)
            target.write_text(html.replace("</body>", share_dialog + "</body>", 1), encoding="utf-8")
            if entry in ("index.html", "explorer.html"):
                # The board's phone layout reserves one complete viewport for
                # its chart and 44px controls. Keep the property navigation
                # immediately after that board on phones, before other records.
                # Move the real element (not a duplicate) before deferred board
                # initialization, and on viewport changes.
                mobile_nav = """<script>
(() => {
  const header = document.querySelector(".acb-field-header");
  const board = document.querySelector("#timeline > .process-panel");
  const phone = matchMedia("(max-width:760px)");
  const place = () => phone.matches ? board.after(header) : document.body.prepend(header);
  place();
  phone.addEventListener("change", place);
})();
</script>"""
                html = target.read_text(encoding="utf-8")
                target.write_text(html.replace("</body>", mobile_nav + "</body>", 1), encoding="utf-8")

        # Integrate the exact shared ACB civic controls from checked-in
        # source assets. Keep the site's existing Share handler and SEO.
        subprocess.run([sys.executable, str(watch / "civic" / "integrate.py"),
                        str(dest), *SEO_PAGES, "404.html"], check=True)
        flock_civic_style = (watch / "acb-flock-civic.css").read_bytes()
        civic_style_hash = sha256(flock_civic_style).hexdigest()[:12]
        (dest / "acb-flock-civic.css").write_bytes(flock_civic_style)
        for entry in (*SEO_PAGES, "404.html"):
            target = dest / entry
            html = target.read_text(encoding="utf-8")
            html = html.replace("</head>", f'<link rel="stylesheet" href="/acb-flock-civic.css?v={civic_style_hash}">\n</head>', 1)
            if entry in ("index.html", "explorer.html"):
                # Clone the approved button markup exactly; labels stay in
                # the DOM for accessibility but are visually hidden on board.
                controls = (watch / "civic" / "controls.html").read_text(encoding="utf-8").strip()
                proxy = '<button id="boardPropertyShare" class="acb-civic-button board-property-share" type="button" title="Share flock congress" aria-label="Share flock congress" aria-haspopup="dialog" aria-controls="propertyShareDialog"><span class="property-share-icon" aria-hidden="true"></span><span>Share</span></button>'
                toolbar = ('<div id="board-civic-actions" role="group" aria-label="Civic actions and sharing" hidden>'
                           '<div id="board-civic-tray" inert><div class="board-civic-tray-inner">' + proxy
                           + ''.join(reversed(re.findall(r'<button\b.*?</button>', controls, re.DOTALL)))
                           + '</div></div><button id="board-act-now" type="button" aria-expanded="false" aria-controls="board-civic-tray" aria-label="Act now: show civic actions"><span class="act-now-face">Act<br>Now</span></button></div>')
                html = html.replace("@@BOARD_CIVIC_ACTIONS@@", toolbar, 1)
            target.write_text(html, encoding="utf-8")

        # Explicitly enumerate the public HTML entry points, never depend on
        # mutable Cloudflare injection or add analytics to test-only fixtures.
        # Cloudflare Pages intentionally omits automatic Web Analytics on
        # HTTP 404 responses. The tested 404 is therefore beacon-free, unlike
        # the five public content pages, and is verified byte-for-byte too.
        for entry in SEO_PAGES:
            target = dest / entry
            target.write_text(with_web_analytics(target.read_text(encoding="utf-8")), encoding="utf-8")

if __name__ == "__main__":
    build()
