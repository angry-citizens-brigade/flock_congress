(() => {
  'use strict';
  if (document.getElementById('acb-red-alert-tray')) return;
  const assetBase = new URL('.', document.currentScript.src);
  const post = 'https://bsky.app/profile/angry-citizens-br.bsky.social/post/3n5mkim5eis2h';
  const style = document.createElement('link');
  style.rel = 'stylesheet'; style.href = new URL('acb-red-alert.css', assetBase).href;
  document.head.append(style);
  const tray = document.createElement('aside');
  tray.id = 'acb-red-alert-tray';
  tray.setAttribute('aria-label', 'Red alert from Angry Citizens Brigade');
  tray.hidden = true;
  tray.innerHTML = '<div class="acb-red-alert-head"><a class="acb-red-alert-title" target="_blank" rel="noopener noreferrer">🚨 RED ALERT<span class="acb-red-alert-destination">Open original post on Bluesky ↗</span></a><button type="button" class="acb-red-alert-close" aria-label="Dismiss red alert">×</button></div><div class="acb-red-alert-body"><a class="acb-red-alert-thread" target="_blank" rel="noopener noreferrer" aria-label="Open the original two-post Bluesky thread: NO WAR WITH CUBA."><img width="1098" height="1686" alt="Two Bluesky posts from Angry Citizens Brigade: NO WAR WITH CUBA. The first calls for congressional accountability and due process, links to commentary by Kyle Kulinski, and includes an imagined courtroom illustration, not a real trial. The second lists the phone number for Congress, a district-office visit guide, CODEPINK, 50501 and a call for peaceful civic action. Open the original thread for the full accessible text and links."></a></div>';
  for (const a of tray.querySelectorAll('a')) a.href = post;
  // Transparent link regions align with the visible rows at every rendered image size.
  const regions = [
    ['Open the original Angry Citizens Brigade Bluesky post', post, 26, 22, 1045, 42],
    ['Watch the full video on YouTube', 'https://www.youtube.com/watch?v=c4Fboc67iGA', 129, 246, 948, 38],
    ['Open the original Angry Citizens Brigade Bluesky post', post, 26, 1351, 1045, 40],
    ['Call Congress: 202-224-3121', 'tel:+12022243121', 129, 1391, 948, 36],
    ['Visit your representative: district office visit guide', 'https://indivisible.org/resource/how-have-successful-district-office-visit/', 129, 1427, 948, 37],
    ['CODEPINK Peacemaker', 'https://www.codepink.org/peacemaker', 129, 1499, 948, 37],
    ['50501 chapters', 'https://50501.co/connect/chapters/', 129, 1536, 948, 37],
  ];
  const body = tray.querySelector('.acb-red-alert-body');
  const wrapper = document.createElement('div'); wrapper.className = 'acb-red-alert-image-wrap';
  wrapper.append(body.querySelector('.acb-red-alert-thread')); body.append(wrapper);
  for (const [label, href, x, y, w, h] of regions) {
    const link = document.createElement('a'); link.className = 'acb-red-alert-hotspot';
    link.href = href; link.setAttribute('aria-label', label); link.title = label;
    if (!href.startsWith('tel:')) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    link.style.left = (x/1098*100) + '%'; link.style.top = (y/1686*100) + '%';
    link.style.width = (w/1098*100) + '%'; link.style.height = (h/1686*100) + '%';
    wrapper.append(link);
  }
  const image = tray.querySelector('img');
  image.src = new URL('thread.png', assetBase).href;
  const dismiss = () => { tray.hidden = true; };
  tray.querySelector('button').addEventListener('click', dismiss);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !tray.hidden) dismiss(); });
  document.body.append(tray);
  const show = () => { tray.hidden = false; };
  if (style.sheet) show(); else { style.addEventListener('load', show, { once:true }); style.addEventListener('error', () => { tray.remove(); }, { once:true }); }
})();
