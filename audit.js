/* Injected into the active tab on demand (activeTab). Exposes window.__pqa. */
(function () {
  'use strict';
  if (window.__pqa) return;

  var MAX_EL = 25;

  function stable(s) { return /^[a-zA-Z_][\w-]*$/.test(s) && !/\d{3,}/.test(s); }
  function selectorFor(node) {
    var parts = [];
    while (node && node.nodeType === 1 && node !== document.documentElement && parts.length < 6) {
      if (node.id && stable(node.id) && document.querySelectorAll('#' + node.id).length === 1) { parts.unshift('#' + node.id); break; }
      var part = node.tagName.toLowerCase();
      var cls = Array.prototype.filter.call(node.classList, stable).slice(0, 2);
      if (cls.length) part += '.' + cls.join('.');
      var sibs = node.parentNode ? Array.prototype.filter.call(node.parentNode.children, function (c) { return c.tagName === node.tagName; }) : [];
      if (sibs.length > 1) part += ':nth-of-type(' + (sibs.indexOf(node) + 1) + ')';
      parts.unshift(part);
      node = node.parentNode;
    }
    return parts.join(' > ');
  }
  function snippet(el) {
    var h = el.outerHTML || '';
    return h.replace(/\s+/g, ' ').slice(0, 140);
  }
  function hidden(el) {
    if (el.closest('[hidden],[aria-hidden="true"]')) return true;
    var st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') return true;
    return el.offsetParent === null && st.position !== 'fixed';
  }
  function accName(el) {
    var t = (el.getAttribute('aria-label') || '').trim();
    if (t) return t;
    var lb = el.getAttribute('aria-labelledby');
    if (lb) {
      t = lb.split(/\s+/).map(function (id) { var n = document.getElementById(id); return n ? n.textContent : ''; }).join(' ').trim();
      if (t) return t;
    }
    t = (el.textContent || '').trim();
    if (t) return t;
    var img = el.querySelector('img[alt]');
    if (img && img.alt.trim()) return img.alt.trim();
    var svgt = el.querySelector('svg title');
    if (svgt && svgt.textContent.trim()) return svgt.textContent.trim();
    t = (el.getAttribute('title') || '').trim();
    if (t) return t;
    if (el.tagName === 'INPUT' && (el.value || '').trim()) return el.value.trim();
    return '';
  }
  function hasLabel(el) {
    if ((el.getAttribute('aria-label') || '').trim() || el.getAttribute('aria-labelledby') || (el.getAttribute('title') || '').trim()) return true;
    if (el.closest('label')) return true;
    if (el.id && document.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]')) return true;
    return false;
  }
  function meta(name, attr) {
    var m = document.querySelector('meta[' + (attr || 'name') + '="' + name + '"]');
    return m ? (m.getAttribute('content') || '').trim() : null;
  }

  function audit() {
    var issues = [];
    function add(id, category, severity, title, help, els) {
      var list = els ? Array.prototype.slice.call(els) : [];
      if (els && !list.length) return;
      issues.push({
        id: id, category: category, severity: severity, title: title, help: help,
        count: els ? list.length : 1,
        elements: els ? list.slice(0, MAX_EL).map(function (e) { return { sel: selectorFor(e), snip: snippet(e) }; }) : []
      });
    }
    function page(id, category, severity, title, help, cond) { if (cond) add(id, category, severity, title, help, null); }

    /* ---------- SEO ---------- */
    var title = (document.title || '').trim();
    page('title-missing', 'SEO', 'error', 'Page has no <title>', 'Add a unique, descriptive title (10-60 characters).', !title);
    page('title-length', 'SEO', 'warn', 'Title length is ' + title.length + ' characters', 'Aim for roughly 10-60 characters so it is not cut off in search results.', title && (title.length < 10 || title.length > 60));
    var desc = meta('description');
    page('desc-missing', 'SEO', 'warn', 'Missing meta description', 'Add <meta name="description"> (about 50-160 characters).', desc === null || desc === '');
    page('desc-length', 'SEO', 'info', 'Meta description length is ' + (desc || '').length + ' characters', 'Aim for roughly 50-160 characters.', desc && (desc.length < 50 || desc.length > 160));
    var h1s = Array.prototype.filter.call(document.querySelectorAll('h1'), function (h) { return !hidden(h); });
    page('h1-missing', 'SEO', 'warn', 'No <h1> heading', 'Each page should have one main heading.', h1s.length === 0);
    add('h1-multiple', 'SEO', 'warn', 'Multiple <h1> headings (' + h1s.length + ')', 'Use a single <h1> per page and <h2>-<h6> for sections.', h1s.length > 1 ? h1s : []);
    page('canonical-missing', 'SEO', 'info', 'No canonical link', 'Add <link rel="canonical"> to avoid duplicate-content issues.', !document.querySelector('link[rel="canonical"]'));
    page('og-missing', 'SEO', 'info', 'Missing Open Graph tags (og:title / og:image)', 'Social shares look better with og:title and og:image.', !meta('og:title', 'property') || !meta('og:image', 'property'));
    var robots = meta('robots');
    page('noindex', 'SEO', 'warn', 'Page is set to noindex', 'This page will not appear in search results. Remove it before launch if unintended.', robots && /noindex/i.test(robots));

    /* ---------- Document ---------- */
    page('lang-missing', 'Accessibility', 'warn', 'Missing lang attribute on <html>', 'Add lang="en" (or your language) for screen readers and search engines.', !(document.documentElement.getAttribute('lang') || '').trim());
    page('viewport-missing', 'Mobile', 'error', 'Missing viewport meta tag', 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> for mobile layouts.', !document.querySelector('meta[name="viewport"]'));
    page('main-missing', 'Accessibility', 'info', 'No <main> landmark', 'Wrap the primary content in <main> to help keyboard and screen-reader users.', !document.querySelector('main,[role="main"]'));

    /* ---------- Headings ---------- */
    var heads = Array.prototype.filter.call(document.querySelectorAll('h1,h2,h3,h4,h5,h6'), function (h) { return !hidden(h); });
    var skipped = [], prev = 0;
    heads.forEach(function (h) {
      var lvl = parseInt(h.tagName.charAt(1), 10);
      if (prev && lvl > prev + 1) skipped.push(h);
      prev = lvl;
    });
    add('heading-skip', 'Accessibility', 'warn', 'Heading levels skipped', 'Do not jump from e.g. <h2> to <h4>. Keep levels in order.', skipped);

    /* ---------- Images ---------- */
    var imgs = Array.prototype.slice.call(document.images);
    add('img-alt', 'Images', 'error', 'Images missing alt attribute', 'Add alt text (use alt="" only for purely decorative images).', imgs.filter(function (i) { return !i.hasAttribute('alt') && !hidden(i); }));
    add('img-broken', 'Images', 'error', 'Broken images', 'These images failed to load. Check the file path.', imgs.filter(function (i) { return i.complete && i.naturalWidth === 0 && i.currentSrc; }));
    add('img-oversized', 'Images', 'warn', 'Images much larger than displayed', 'Resize or serve responsive images (srcset) to save bandwidth.', imgs.filter(function (i) { return i.naturalWidth > 800 && i.clientWidth && i.naturalWidth > i.clientWidth * 2; }));
    add('img-dims', 'Images', 'info', 'Images without width/height', 'Set width and height attributes to reduce layout shift (CLS).', imgs.filter(function (i) { return !i.hasAttribute('width') && !i.hasAttribute('height') && !i.style.width && !hidden(i); }));

    /* ---------- Links & buttons ---------- */
    var links = Array.prototype.filter.call(document.querySelectorAll('a[href]'), function (a) { return !hidden(a); });
    add('link-empty', 'Links', 'error', 'Links with no accessible text', 'Add visible text or aria-label so users know where the link goes.', links.filter(function (a) { return !accName(a); }));
    add('link-placeholder', 'Links', 'warn', 'Placeholder links (href="#")', 'Replace with a real URL or use a <button>.', links.filter(function (a) { var h = a.getAttribute('href'); return h === '#' || h === ''; }));
    add('link-js', 'Links', 'info', 'javascript: links', 'Use a real URL or a <button> instead of javascript: hrefs.', links.filter(function (a) { return /^\s*javascript:/i.test(a.getAttribute('href')); }));
    var buttons = Array.prototype.filter.call(document.querySelectorAll('button,[role="button"]'), function (b) { return !hidden(b); });
    add('button-empty', 'Accessibility', 'error', 'Buttons with no accessible name', 'Add text or aria-label to icon-only buttons.', buttons.filter(function (b) { return !accName(b); }));

    /* ---------- Forms ---------- */
    var fields = Array.prototype.filter.call(document.querySelectorAll('input,select,textarea'), function (f) {
      var type = (f.getAttribute('type') || '').toLowerCase();
      return ['hidden', 'submit', 'button', 'image', 'reset'].indexOf(type) === -1 && !hidden(f);
    });
    add('form-label', 'Accessibility', 'error', 'Form fields without a label', 'Associate each field with a <label> or aria-label. Placeholders are not labels.', fields.filter(function (f) { return !hasLabel(f); }));

    /* ---------- Accessibility extras ---------- */
    var idMap = {}, dupes = [];
    Array.prototype.forEach.call(document.querySelectorAll('[id]'), function (e) {
      if (!e.id) return;
      if (idMap[e.id]) { if (idMap[e.id] === 1) dupes.push(document.querySelector('[id="' + e.id.replace(/"/g, '\\"') + '"]')); idMap[e.id]++; if (idMap[e.id] === 2) dupes.push(e); }
      else idMap[e.id] = 1;
    });
    add('dup-id', 'Accessibility', 'error', 'Duplicate id attributes', 'IDs must be unique. Duplicates break labels, anchors and scripts.', dupes.filter(Boolean));
    add('tabindex', 'Accessibility', 'warn', 'Positive tabindex values', 'Avoid tabindex greater than 0; it breaks natural keyboard order.', Array.prototype.filter.call(document.querySelectorAll('[tabindex]'), function (e) { return parseInt(e.getAttribute('tabindex'), 10) > 0; }));
    add('iframe-title', 'Accessibility', 'warn', 'iframes without a title', 'Add a title attribute describing the embedded content.', Array.prototype.filter.call(document.querySelectorAll('iframe'), function (f) { return !(f.getAttribute('title') || '').trim() && !hidden(f); }));

    /* ---------- Best practice / performance ---------- */
    add('deprecated', 'Best practice', 'warn', 'Deprecated HTML tags', 'Replace <font>, <center>, <marquee>, <blink> with CSS.', document.querySelectorAll('font,center,marquee,blink,big,strike'));
    if (location.protocol === 'https:') {
      add('mixed', 'Best practice', 'error', 'Mixed content (http:// resources on an https page)', 'Load all resources over https.', document.querySelectorAll('img[src^="http:"],script[src^="http:"],iframe[src^="http:"],link[rel~="stylesheet"][href^="http:"],source[src^="http:"],form[action^="http:"]'));
    }
    add('blocking-script', 'Performance', 'info', 'Render-blocking scripts in <head>', 'Add defer or async to scripts that are not needed for first paint.', document.querySelectorAll('head script[src]:not([async]):not([defer]):not([type="module"])'));
    var nodes = document.getElementsByTagName('*').length;
    page('dom-size', 'Performance', 'info', 'Large DOM (' + nodes + ' elements)', 'Very large pages are slower on mobile. Consider simplifying the markup.', nodes > 1500);

    return {
      url: location.href,
      title: title,
      timestamp: new Date().toISOString(),
      stats: { images: imgs.length, links: links.length, headings: heads.length, fields: fields.length, nodes: nodes },
      issues: issues
    };
  }

  /* ---------- link checking (same-origin, no extra permission) ---------- */
  function collectLinks() {
    var seen = {}, out = [];
    Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (a) {
      var href = a.getAttribute('href') || '';
      if (/^(#|mailto:|tel:|javascript:|data:|sms:)/i.test(href.trim())) return;
      var u;
      try { u = new URL(a.href); } catch (e) { return; }
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
      u.hash = '';
      var key = u.href;
      if (seen[key]) return;
      seen[key] = 1;
      out.push({ url: key, internal: u.origin === location.origin, sel: selectorFor(a), text: (a.textContent || '').trim().slice(0, 50) });
    });
    return out;
  }

  function probe(url) {
    function go(method) {
      return fetch(url, { method: method, redirect: 'follow', credentials: 'same-origin', cache: 'no-store' });
    }
    return go('HEAD').then(function (r) {
      if (r.status === 405 || r.status === 501 || r.status === 403) return go('GET');
      return r;
    }).catch(function () { return go('GET'); })
      .then(function (r) { return { status: r.status }; })
      .catch(function () { return { status: 0 }; });
  }

  function checkInternalLinks() {
    var all = collectLinks();
    var internal = all.filter(function (l) { return l.internal; }).slice(0, 120);
    var external = all.filter(function (l) { return !l.internal; }).map(function (l) { return { url: l.url, sel: l.sel, text: l.text }; });
    var results = [], i = 0;
    function worker() {
      if (i >= internal.length) return Promise.resolve();
      var l = internal[i++];
      return probe(l.url).then(function (p) {
        results.push({ url: l.url, sel: l.sel, text: l.text, status: p.status });
      }).then(worker);
    }
    var pool = [];
    for (var k = 0; k < 6; k++) pool.push(worker());
    return Promise.all(pool).then(function () {
      return { internal: results, external: external, truncated: all.filter(function (l) { return l.internal; }).length > 120 };
    });
  }

  /* ---------- highlight ---------- */
  var boxEl = null, boxTimer = null;
  function highlight(sel) {
    var node = null;
    try { node = document.querySelector(sel); } catch (e) {}
    if (!node) return false;
    node.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(function () {
      var r = node.getBoundingClientRect();
      if (boxEl) boxEl.remove();
      boxEl = document.createElement('div');
      boxEl.setAttribute('data-pqa', '1');
      boxEl.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:3px solid #ef4444;background:rgba(239,68,68,.15);border-radius:4px;box-shadow:0 0 0 4px rgba(239,68,68,.25);left:' + (r.left - 3) + 'px;top:' + (r.top - 3) + 'px;width:' + (r.width + 6) + 'px;height:' + (r.height + 6) + 'px;';
      document.documentElement.appendChild(boxEl);
      clearTimeout(boxTimer);
      boxTimer = setTimeout(function () { if (boxEl) { boxEl.remove(); boxEl = null; } }, 2600);
    }, 350);
    return true;
  }

  window.__pqa = { audit: audit, checkInternalLinks: checkInternalLinks, highlight: highlight };
})();
