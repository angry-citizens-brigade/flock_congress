#!/usr/bin/env python3
"""One-level Brigade navigation, applied to static pages before staging.
The local-only links never appear in a release. Production requires the public game URL."""
from pathlib import Path
from html import escape
import re, argparse
PROD={'field':'https://angry-citizens.pages.dev/','flock':'https://flock-congress.pages.dev/','advent':'https://acb-advent-calendar.pages.dev/'}
LOCAL={'field':'http://127.0.0.1:4193/','flock':'http://127.0.0.1:4191/','advent':'http://127.0.0.1:4192/','hunt':'http://127.0.0.1:4187/'}
LABELS=[('field','Field Desk'),('flock','Flock Congress'),('advent','Advent Calendar'),('hunt','Congressional Hunt')]
CSS='''/* ACB property navigation — shared release component. */
#acb-property-nav{position:sticky;top:0;isolation:isolate;z-index:2147482100;display:block;width:100%;margin:0;padding:0;border:0;border-radius:0;border-bottom:1px solid #d6ddd1;background:#fffefa;color:#17374c;font:600 13px/1.15 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;box-sizing:border-box}
#acb-property-nav *{box-sizing:border-box}
body #acb-red-alert-tray{position:fixed!important;top:0!important;left:50%!important;transform:translateX(-50%);margin:0;z-index:2147483000!important;max-height:calc(100vh - 8px);max-height:calc(100dvh - 8px)}
#acb-property-nav .acb-nav-list{display:flex;justify-content:center;align-items:stretch;max-width:1800px;margin:0 auto;padding:0 12px;list-style:none;gap:clamp(3px,2vw,24px)}
#acb-property-nav .acb-nav-list li{display:flex;min-width:0;margin:0;padding:0}
#acb-property-nav .acb-nav-list a{display:flex;align-items:center;justify-content:center;min-height:44px;padding:9px 13px;text-align:center;text-decoration:none;white-space:nowrap;color:#17374c;border-bottom:3px solid transparent;font-weight:700;background:transparent;border-radius:0}
#acb-property-nav .acb-nav-list a:hover{background:#edf2f7;color:#0753a9}
#acb-property-nav .acb-nav-list a[aria-current=page]{border-bottom-color:#c6202b;color:#094c9b;font-weight:800}
#acb-property-nav .acb-nav-list a:focus-visible{outline:2px solid #0b64cb;outline-offset:-3px}
@media(max-width:600px){#acb-property-nav .acb-nav-list{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:0 3px;gap:0}#acb-property-nav .acb-nav-list a{width:100%;padding:7px 3px;font-size:11px;white-space:normal;line-height:1.1;min-height:44px}}
/* Field Desk: logo, one-level property navigation, and existing archive switch in one square header. */
body{--acb-field-header-height:clamp(180px,12vw,216px);--acb-field-logo-height:calc(var(--acb-field-header-height) - 19px)}
header.acb-field-header{position:relative;top:0;z-index:2147482100;border:0;margin:0;padding:0;background:#fffefa;border-radius:0}
body:has(.acb-fullbleed){overflow-x:clip}
header.acb-field-header.acb-fullbleed{width:100vw;margin-left:calc(50% - 50vw);margin-right:calc(50% - 50vw);margin-top:-1rem;margin-bottom:1.25rem}
#acb-property-nav.acb-field-nav{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);grid-template-rows:minmax(0,1fr);align-items:stretch;gap:clamp(8px,2vw,28px);height:var(--acb-field-header-height);margin:0;padding:0 clamp(15px,3vw,52px);border:0;border-bottom:3px solid #ed0d0d;border-radius:0}
#acb-property-nav.acb-field-nav .field-brand{display:flex;align-items:center;min-width:0;min-height:0;padding:8px 0}
#acb-property-nav.acb-field-nav .stomping-eagle{display:block;max-width:320px;width:min(100%,320px,calc(var(--acb-field-logo-height) * 1.8295));height:auto;min-height:0;max-height:100%;aspect-ratio:1610/880;overflow:hidden;margin:0;min-height:0;padding:0;border:0;background:transparent}
#acb-property-nav.acb-field-nav .stomping-eagle{position:relative;transform-origin:top left;transition:transform 220ms cubic-bezier(.2,.8,.2,1)}
@media(hover:hover) and (pointer:fine){#acb-property-nav.acb-field-nav .field-brand:hover{position:relative;z-index:2}#acb-property-nav.acb-field-nav .stomping-eagle:hover,#acb-property-nav.acb-field-nav .stomping-eagle:focus-visible{transform:scale(2.1);background:transparent;z-index:2;mix-blend-mode:multiply}}
@media(prefers-reduced-motion:reduce){#acb-property-nav.acb-field-nav .stomping-eagle{transition:none}}
#acb-property-nav.acb-field-nav .stomping-eagle img{display:block;width:100%;height:auto;max-height:none;object-fit:initial;object-position:left center;background:transparent;mix-blend-mode:multiply}
#acb-property-nav.acb-field-nav .acb-nav-list{align-self:end;align-items:stretch;justify-content:center;padding:0;gap:clamp(3px,1.4vw,18px)}
#acb-property-nav.acb-field-nav .acb-nav-list a{position:relative;border:0;border-radius:0;min-height:44px;padding:9px 10px;font-size:clamp(17px,1.5vw,22px)}
#acb-property-nav.acb-field-nav .acb-nav-list a[aria-current=page]{color:#004ed5}
#acb-property-nav.acb-field-nav .acb-nav-list a[aria-current=page]::after{content:"";position:absolute;left:0;right:0;bottom:-3px;height:3px;background:#0752d6;pointer-events:none}
@font-face{font-family:"ACB Finger Paint";src:url("/media/finger-paint.ttf") format("truetype");font-display:swap}
#acb-property-nav .acb-hunt-word{position:relative;display:inline-block}
#acb-property-nav .acb-nav-new{position:absolute;bottom:calc(50% - 6px);right:-31px;display:flex;align-items:flex-start;color:#d82027;font:400 clamp(24px,2.1vw,31px)/1 "ACB Finger Paint",cursive;white-space:nowrap;pointer-events:none}
#acb-property-nav .acb-nav-new svg{width:54px;height:34px;margin-left:6px;margin-top:12px;overflow:visible}
@media(max-width:900px){#acb-property-nav .acb-hunt-word{position:static}#acb-property-nav .acb-nav-new{top:-25px;bottom:auto;left:50%;right:auto;transform:translateX(-50%);width:52px;height:31px;display:block;text-align:center;font-size:16px;line-height:1}#acb-property-nav .acb-nav-new svg{position:absolute;left:50%;top:12px;width:28px;height:20px;margin:0;transform:translateX(-50%)}}
#acb-property-nav.acb-field-nav .field-action{display:flex;align-items:center;justify-content:flex-end;min-width:0}
.acb-field-title{display:flex;align-items:center;gap:clamp(12px,2vw,28px);flex-wrap:wrap}
.acb-field-title a{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:44px;border:1px solid #9fb3d8;border-radius:9px;padding:10px 16px;color:#004ed5;background:#fff;text-decoration:none;font-weight:750;font-size:clamp(14px,1.4vw,20px);white-space:nowrap;line-height:1.2}
.acb-field-title a:hover{background:#eaf1ff;text-decoration:none}
.acb-field-title a.all-posts-new{background:#004ed5;color:white;border-color:#004ed5;padding-right:34px;min-height:52px}
.acb-field-title a.all-posts-new:hover{background:#003fae;color:white}
.acb-field-title .all-posts-new-ribbon{position:absolute;top:-1px;right:-1px;width:35px;height:35px;pointer-events:none}
@media(max-width:420px){.acb-field-title{gap:8px 12px}.acb-field-title a{min-height:44px;padding:8px 12px}.acb-field-title a.all-posts-new{padding-right:26px;min-height:44px}.acb-field-title .all-posts-new-ribbon{width:27px;height:27px}}

@media(max-width:900px){body{--acb-field-header-height:151px;--acb-field-logo-height:96px}#acb-property-nav.acb-field-nav{grid-template-columns:minmax(0,1fr) auto;grid-template-rows:104px 44px;gap:0;padding:0 12px}#acb-property-nav.acb-field-nav .field-brand{grid-area:1/1;padding:4px 0}#acb-property-nav.acb-field-nav .stomping-eagle{max-width:205px}#acb-property-nav.acb-field-nav .field-action{grid-area:1/2}#acb-property-nav.acb-field-nav .acb-nav-list{grid-area:2/1/3/3;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;width:100%}#acb-property-nav.acb-field-nav .acb-nav-list a{white-space:normal;text-align:center;font-size:clamp(11px,3.25vw,14px);padding:5px 3px;line-height:1.1;overflow-wrap:anywhere}#acb-property-nav.acb-field-nav .field-action a.all-posts-new{font-size:15px;min-height:44px;padding:8px 26px 8px 12px}}
@media(max-width:420px){#acb-property-nav.acb-field-nav .acb-hunt-label{font-size:10px;letter-spacing:-.15px;overflow-wrap:normal}}
'''
def markup(current,local=False,game_url=None,field_parts=None):
    urls=LOCAL if local else {**PROD,'hunt':game_url}
    if not local and current!='hunt' and not (game_url and game_url.startswith('https://')):raise ValueError('Public game URL must be confirmed before a cross-property release.')
    if current=='hunt' and not local:urls={**urls,'hunt':'/'}
    new_callout='<span class="acb-nav-new" aria-hidden="true">NEW<svg viewBox="0 0 56 35" fill="none"><path d="M2 5C18 4 43 5 50 12S48 26 28 29M35 17L28 29L40 34" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
    links=''.join(f'<li><a data-acb-property="{k}" href="{escape(urls[k],quote=True)}"'+(' aria-current="page"' if k==current else '')+('><span class="acb-hunt-label">Congressional <span class="acb-hunt-word">Hunt'+new_callout+'</span></span>' if k=='hunt' else f'>{label}')+'</a></li>' for k,label in LABELS)
    if current!='field':
        home=escape(urls[current] if local else '/',quote=True)
        label=escape(dict(LABELS)[current],quote=True)
        share = ''
        if current == 'flock':
            share = f'<button id="propertyShare" class="property-share-button" type="button" aria-label="Share {label.lower()}" data-share-title="{label}" data-share-url="{escape(PROD[current],quote=True)}"><span class="property-share-icon" aria-hidden="true"></span><span>Share {label.lower()}</span></button>'
        field_parts=(f'<a class="stomping-eagle" href="{home}" aria-label="{label} home"><img src="/media/acb-stomping-eagle.png" loading="lazy" decoding="async" width="1610" height="977" alt="Angry Citizens Brigade stomping eagle"></a>',share)
    if field_parts:
        logo,action=field_parts
        return '<!-- acb-property-nav:start -->\n<header class="acb-field-header'+(' acb-fullbleed' if current=='advent' else '')+'"><nav id="acb-property-nav" class="acb-field-nav" aria-label="Angry Citizens Brigade properties"><div class="field-brand">'+logo+'</div><ul class="acb-nav-list">'+links+'</ul><div class="field-action">'+action+'</div></nav></header>\n<!-- acb-property-nav:end -->'
    return '<!-- acb-property-nav:start -->\n<nav id="acb-property-nav" aria-label="Angry Citizens Brigade properties"><ul class="acb-nav-list">'+links+'</ul></nav>\n<!-- acb-property-nav:end -->'
def install(path,current,local=False,game_url=None):
    s=path.read_text()
    field_parts=None
    if current=='field':
        header=re.search(r'<header\b[^>]*>.*?</header>',s,flags=re.S|re.I)
        if not header:raise ValueError(f'Field Desk header missing: {path}')
        anchors=re.findall(r'<a\b[^>]*>.*?</a>',header.group(),flags=re.S|re.I)
        logo=next(a for a in anchors if 'stomping-eagle' in a)
        action=next((a for a in anchors if re.search(r'href="/(posts|pinned)"',a)),None)
        if action is None:
            title=re.search(r'<div class="acb-field-title">(<h1>.*?</h1>)(<a\b.*?</a>)</div>',s,flags=re.S)
            if title:
                action=title.group(2);s=s[:title.start()]+title.group(1)+s[title.end():]
                header=re.search(r'<header\b[^>]*>.*?</header>',s,flags=re.S|re.I)
        if action is None:raise ValueError(f'Field Desk archive link missing: {path}')
        field_parts=(logo,'')
        s=s[:header.start()]+s[header.end():]
        s,n=re.subn(r'<h1>.*?</h1>',lambda m:'<div class="acb-field-title">'+m.group()+action+'</div>',s,count=1,flags=re.S)
        assert n==1
    s=re.sub(r'<!-- acb-property-nav:start -->.*?<!-- acb-property-nav:end -->\s*','',s,flags=re.S)
    s=re.sub(r'<link[^>]+data-acb-nav-style[^>]*>\s*','',s)
    s,n=re.subn(r'</head>',lambda m:'<link data-acb-nav-style rel="stylesheet" href="/acb-property-nav.css?v=21">\n'+m.group(),s,count=1,flags=re.I);assert n==1
    s,n=re.subn(r'<body\b[^>]*>',lambda m:m.group()+'\n'+markup(current,local,game_url,field_parts),s,count=1,flags=re.I);assert n==1
    path.write_text(s)
def install_alert(directory):
    alert=directory/'acb-red-alert.js'
    if alert.exists():
        s=alert.read_text().replace('document.body.append(tray);','document.body.prepend(tray);')
        alert.write_text(s)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('property',choices=dict(LABELS));p.add_argument('directory',type=Path);p.add_argument('--local',action='store_true');p.add_argument('--game-url');p.add_argument('files',nargs='+');a=p.parse_args()
    for file in a.files:install(a.directory/file,a.property,a.local,a.game_url)
    (a.directory/'acb-property-nav.css').write_text(CSS)
    install_alert(a.directory)
