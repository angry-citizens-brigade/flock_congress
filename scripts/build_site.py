#!/usr/bin/env python3
"""Render the checked-in brief and methodology as a dependency-free static site."""
from html import escape
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
INLINE = re.compile(r'\[([^\]\n]+)\]\((https?://(?:[^()\s]|\([^()\s]*\))+)(?:[ \t]+"([^"\n]+)")?\)|\*\*([^*\n]+)\*\*|\x60([^\x60\n]+)\x60|(<br>)')

def inline(line):
    chunks, pos = [], 0
    for token in INLINE.finditer(line):
        chunks.append(escape(line[pos:token.start()]))
        label, url, title, bold, code, linebreak = token.groups()
        if url:
            tooltip = f' title="{escape(title, quote=True)}"' if title else ""
            chunks.append(f'<a href="{escape(url, quote=True)}"{tooltip}>{escape(label)}</a>')
        elif linebreak:
            chunks.append("<br>")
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

def build(root=ROOT):
    dest = root / "dist"
    dest.mkdir(exist_ok=True)
    for source, target, title in (("README.md", "index.html", "Flock Congress"), ("AGENTS.md", "methodology.html", "Flock Congress · Methodology")):
        body = render((root / source).read_text(encoding="utf-8"))
        html = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
body{{font:1rem/1.6 system-ui,sans-serif;margin:0;background:#f4f6f9;color:#182034}}
nav,main{{max-width:60rem;margin:auto;padding:1rem 1.2rem}}
nav a{{margin-right:1rem}} a{{color:#164f99}} a:focus-visible{{outline:3px solid #a43100;outline-offset:3px}}
li{{margin:.6rem 0}} code,pre{{background:#e9edf5}}pre{{padding:1rem;overflow:auto}}
.table{{overflow:auto}}table{{border-collapse:collapse;width:100%}}td,th{{text-align:left;vertical-align:top;vertical-align:top;padding:.6rem;border:1px solid #aab4c6}}
</style>
<nav aria-label="Site"><a href="index.html">Watch Desk</a><a href="methodology.html">Methodology and handoff</a></nav>
<main>{body}</main>
</html>
"""
        (dest / target).write_text(html, encoding="utf-8")

if __name__ == "__main__":
    build()
