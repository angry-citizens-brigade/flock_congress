(() => {
  'use strict';
  if (document.getElementById('acb-red-alert-tray')) return;
  const assetBase = new URL('.', document.currentScript.src);
  const post = 'https://bsky.app/profile/angry-citizens-br.bsky.social/post/3n5qtukmylc2w';
  const style = document.createElement('link');
  style.rel = 'stylesheet'; style.href = new URL('acb-red-alert.css?v=480f45efa12c', assetBase).href;
  document.head.append(style);
  const tray = document.createElement('aside');
  tray.id = 'acb-red-alert-tray';
  tray.setAttribute('aria-label', 'Red alert from Angry Citizens Brigade');
  tray.hidden = true;
  tray.innerHTML = '<div class="acb-red-alert-head"><a class="acb-red-alert-title" target="_blank" rel="noopener noreferrer">🚨 RED ALERT<span class="acb-red-alert-destination">Open original post on Bluesky ↗</span></a><button type="button" class="acb-red-alert-close" aria-label="Dismiss red alert">×</button></div><div class="acb-red-alert-body"><a class="acb-red-alert-thread" target="_blank" rel="noopener noreferrer" aria-label="Open the original Bluesky post: Demand an immediate end to military aggression against CUBA!"><img width="735" height="976" alt="Angry Citizens Brigade&#39;s Bluesky post calls for an immediate end to military aggression against Cuba and links to CODEPINK&#39;s rallies, with an embedded CODEPINK article preview. Open the original post for the accessible text and the CODEPINK link for the article and event details."></a></div>';
  for (const a of tray.querySelectorAll('a')) a.href = post;
  // Transparent link regions align with the visible rows at every rendered image size.
  const codepink = 'https://www.codepink.org/breaking_the_us_has_bombed_cuba';
  const regions = [
    ['Open the original Angry Citizens Brigade Bluesky post', post, 0, 0, 735, 100],
    ['CODEPINK article and rally details', codepink, 28, 335, 665, 44],
    ['CODEPINK article and rally details', codepink, 32, 402, 686, 568],
  ];
  const body = tray.querySelector('.acb-red-alert-body');
  const wrapper = document.createElement('div'); wrapper.className = 'acb-red-alert-image-wrap';
  wrapper.append(body.querySelector('.acb-red-alert-thread')); body.append(wrapper);
  for (const [label, href, x, y, w, h] of regions) {
    const link = document.createElement('a'); link.className = 'acb-red-alert-hotspot';
    link.href = href; link.setAttribute('aria-label', label); link.title = label;
    if (!href.startsWith('tel:')) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    link.style.left = (x/735*100) + '%'; link.style.top = (y/976*100) + '%';
    link.style.width = (w/735*100) + '%'; link.style.height = (h/976*100) + '%';
    wrapper.append(link);
  }
  const image = tray.querySelector('img');
  image.src = new URL('thread.png?v=6fc4df2fbca2', assetBase).href;
  const dismiss = () => { tray.hidden = true; };
  tray.querySelector('button').addEventListener('click', dismiss);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !tray.hidden) dismiss(); });
  document.body.prepend(tray);
  const show = () => { tray.hidden = false; };
  if (style.sheet) show(); else { style.addEventListener('load', show, { once:true }); style.addEventListener('error', () => { tray.remove(); }, { once:true }); }
})();
