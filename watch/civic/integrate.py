#!/usr/bin/env python3
"""Apply the same action assets and HTML to a local staged site; not a deployment tool."""
from pathlib import Path
import argparse,re,shutil
p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('files',nargs='+');a=p.parse_args();shared=Path(__file__).resolve().parent
controls=(shared/'controls.html').read_text().strip();panel=(shared/'panel.html').read_text().strip()
for name in a.files:
    f=a.site/name;s=f.read_text();assert 'acb-civic-actions' not in s and '</head>' in s and '</body>' in s,name
    # Preserve the existing property-specific Share button exactly; actions precede it.
    pattern=r'(<div class="field-action">)(.*?)(</div>)'
    def wrap(m):
        inner=m.group(2);assert 'button' in inner and 'share' in inner.lower(),name+' share missing'
        return m.group(1)+'<div class="acb-civic-actions" role="group" aria-label="Civic actions and sharing">'+controls+inner+'</div>'+m.group(3)
    s,n=re.subn(pattern,wrap,s,count=1,flags=re.S);assert n==1,name+' header action missing'
    s=s.replace('</head>','<link rel="stylesheet" href="/acb-civic-actions.css?v=4">\n</head>',1)
    s=s.replace('</body>',panel+'<script src="/acb-civic-actions.js?v=1" defer></script></body>',1);f.write_text(s)
for filename in ['acb-civic-actions.css','acb-civic-actions.js']:
    shutil.copyfile(shared/filename,a.site/filename)
(a.site/'media').mkdir(exist_ok=True)
for filename in ['acb-civic-call.svg','acb-civic-write.svg','acb-civic-assemble.png']:
    shutil.copyfile(shared/'media'/filename,a.site/'media'/filename)
