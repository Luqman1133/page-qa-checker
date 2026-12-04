(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var state = { tabId: null, url: '', data: null, linkIssues: [], filter: 'all' };
  var CATS = ['SEO', 'Accessibility', 'Images', 'Links', 'Mobile', 'Best practice', 'Performance'];
  var SEV = { error: 0, warn: 1, info: 2 };
  var SEV_LABEL = { error: 'Error', warn: 'Warning', info: 'Info' };

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg; t.hidden = false;
    setTimeout(function () { t.hidden = true; }, 1800);
  }
  function showNotice(msg) { var n = $('notice'); n.textContent = msg; n.hidden = !msg; }

  function allIssues() { return (state.data ? state.data.issues : []).concat(state.linkIssues); }

  /* ---------- score ---------- */
  function score(issues) {
    var s = 100;
    issues.forEach(function (i) {
      var base = i.severity === 'error' ? 6 : i.severity === 'warn' ? 3 : 1;
      var factor = i.count >= 10 ? 2 : i.count >= 5 ? 1.5 : 1;
      s -= base * factor;
    });
    return Math.max(0, Math.round(s));
  }

  /* ---------- rendering ---------- */
  function render() {
    var issues = allIssues();
    var sc = score(issues);
    $('score').textContent = sc;
    var fg = $('ring-fg');
    fg.setAttribute('stroke-dasharray', sc + ' 100');
    fg.style.stroke = sc >= 85 ? 'var(--ok)' : sc >= 60 ? 'var(--warn)' : 'var(--err)';

    var counts = { error: 0, warn: 0, info: 0 };
    issues.forEach(function (i) { counts[i.severity]++; });
    $('chips').innerHTML = '';
    ['error', 'warn', 'info'].forEach(function (k) {
      var c = document.createElement('span');
      c.className = 'chip ' + k;
      c.textContent = counts[k] + ' ' + (k === 'warn' ? 'warnings' : k === 'error' ? 'errors' : 'info');
      $('chips').appendChild(c);
    });

    var wrap = $('results');
    wrap.innerHTML = '';
    var shown = issues.filter(function (i) { return state.filter === 'all' || i.severity === state.filter; });
    if (!shown.length) {
      var e = document.createElement('div');
      e.className = 'empty';
      e.textContent = issues.length ? 'Nothing in this filter.' : '\u2713 No issues found.';
      wrap.appendChild(e);
      return;
    }
    CATS.forEach(function (cat) {
      var list = shown.filter(function (i) { return i.category === cat; }).sort(function (a, b) { return SEV[a.severity] - SEV[b.severity]; });
      if (!list.length) return;
      var d = document.createElement('details');
      d.className = 'cat';
      d.open = list.some(function (i) { return i.severity !== 'info'; }) || state.filter !== 'all';
      var sum = document.createElement('summary');
      sum.innerHTML = '<span></span><span class="n"></span>';
      sum.firstChild.textContent = cat;
      sum.lastChild.textContent = list.length + (list.length === 1 ? ' issue' : ' issues');
      d.appendChild(sum);
      list.forEach(function (i) { d.appendChild(issueNode(i)); });
      wrap.appendChild(d);
    });
  }

  function issueNode(i) {
    var box = document.createElement('div');
    box.className = 'issue';
    var head = document.createElement('div');
    head.className = 'issue-head';
    var dot = document.createElement('span'); dot.className = 'dot ' + i.severity;
    var tt = document.createElement('div'); tt.className = 'issue-title';
    tt.textContent = i.title;
    if (i.elements && i.elements.length) {
      var c = document.createElement('span'); c.className = 'count'; c.textContent = ' \u00d7' + i.count; tt.appendChild(c);
    }
    head.appendChild(dot); head.appendChild(tt);
    box.appendChild(head);
    if (i.help) { var h = document.createElement('div'); h.className = 'help'; h.textContent = i.help; box.appendChild(h); }
    if (i.elements && i.elements.length) {
      var els = document.createElement('div'); els.className = 'els';
      i.elements.slice(0, 5).forEach(function (el) {
        var b = document.createElement('button');
        b.className = 'el'; b.title = 'Click to highlight on the page: ' + el.sel;
        b.textContent = el.snip || el.sel;
        b.addEventListener('click', function () { highlight(el.sel); });
        els.appendChild(b);
      });
      box.appendChild(els);
      if (i.count > 5) {
        var m = document.createElement('div'); m.className = 'more';
        m.textContent = '+ ' + (i.count - 5) + ' more (see the copied report)';
        box.appendChild(m);
      }
    }
    return box;
  }

  /* ---------- talking to the page ---------- */
  function run(func, args) {
    return chrome.scripting.executeScript({ target: { tabId: state.tabId }, func: func, args: args || [] }).then(function (r) { return r && r[0] ? r[0].result : null; });
  }
  function inject() {
    return chrome.scripting.executeScript({ target: { tabId: state.tabId }, files: ['audit.js'] });
  }
  function highlight(sel) { run(function (s) { return window.__pqa && window.__pqa.highlight(s); }, [sel]); }

  function scan() {
    showNotice('');
    $('results').innerHTML = '';
    $('score').textContent = '\u2013';
    return inject().then(function () {
      return run(function () { return window.__pqa.audit(); });
    }).then(function (data) {
      state.data = data;
      state.linkIssues = [];
      $('host').textContent = (function () { try { return new URL(data.url).host + new URL(data.url).pathname; } catch (e) { return data.url; } })();
      $('links-status').textContent = 'Not checked yet';
      $('check-external').hidden = true;
      render();
    }).catch(function (err) {
      $('host').textContent = 'Cannot scan this page';
      showNotice('This page cannot be scanned (browser pages, the Chrome Web Store and some protected pages are blocked). Open a normal website and click the extension icon again. ' + (err && err.message ? '[' + err.message + ']' : ''));
    });
  }

  /* ---------- broken links ---------- */
  function statusKind(s) {
    if (s >= 200 && s < 400) return 'ok';
    if (s === 404 || s === 410) return 'error';
    if (s === 0) return 'warn';
    return s >= 400 ? 'warn' : 'ok';
  }
  function linkLabel(s) { return s === 0 ? 'unreachable' : String(s); }

  function toIssues(results, scope) {
    var bad = results.filter(function (r) { return statusKind(r.status) !== 'ok'; });
    var errs = bad.filter(function (r) { return statusKind(r.status) === 'error'; });
    var warns = bad.filter(function (r) { return statusKind(r.status) === 'warn'; });
    var out = [];
    function mk(list, sev, title, help) {
      if (!list.length) return;
      out.push({
        id: 'links-' + scope + '-' + sev, category: 'Links', severity: sev, title: title, help: help, count: list.length,
        elements: list.slice(0, 25).map(function (r) { return { sel: r.sel, snip: '[' + linkLabel(r.status) + '] ' + r.url }; })
      });
    }
    mk(errs, 'error', 'Broken ' + scope + ' links (404 / 410)', 'These pages do not exist. Fix or remove the links.');
    mk(warns, 'warn', scope.charAt(0).toUpperCase() + scope.slice(1) + ' links with errors or no response', 'Server errors, blocked requests or timeouts. Open them manually to confirm.');
    return out;
  }

  function checkLinks() {
    $('check-links').disabled = true;
    $('links-status').textContent = 'Checking internal links\u2026';
    run(function () { return window.__pqa.checkInternalLinks(); }).then(function (res) {
      state.extLinks = res.external;
      state.linkIssues = state.linkIssues.filter(function (i) { return i.id.indexOf('links-external') !== 0; });
      state.linkIssues = state.linkIssues.filter(function (i) { return i.id.indexOf('links-internal') !== 0; }).concat(toIssues(res.internal, 'internal'));
      var bad = res.internal.filter(function (r) { return statusKind(r.status) !== 'ok'; }).length;
      state.intStatus = res.internal.length + ' internal checked, ' + bad + ' problem' + (bad === 1 ? '' : 's') + (res.truncated ? ' (first 120)' : '');
      $('links-status').textContent = state.intStatus;
      var ext = $('check-external');
      ext.hidden = !res.external.length;
      ext.textContent = 'Also check ' + Math.min(res.external.length, 60) + ' external links';
      render();
    }).catch(function () {
      $('links-status').textContent = 'Could not check links on this page';
    }).then(function () { $('check-links').disabled = false; });
  }

  function fetchStatus(url) {
    function go(method) {
      var ctl = new AbortController();
      var t = setTimeout(function () { ctl.abort(); }, 8000);
      return fetch(url, { method: method, redirect: 'follow', signal: ctl.signal, cache: 'no-store', credentials: 'omit' })
        .then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
    }
    return go('HEAD').then(function (r) { return (r.status === 405 || r.status === 501 || r.status === 403) ? go('GET') : r; })
      .catch(function () { return go('GET'); })
      .then(function (r) { return r.status; }, function () { return 0; });
  }

  function checkExternal() {
    var list = (state.extLinks || []).slice(0, 60);
    if (!list.length) return;
    // Must be called from a user gesture. Chrome shows its own permission prompt.
    // Least privilege: ask only for the sites that are actually linked, not for every website.
    var origins = [];
    list.forEach(function (l) { try { var o = new URL(l.url).origin + '/*'; if (origins.indexOf(o) === -1) origins.push(o); } catch (e) {} });
    chrome.permissions.request({ origins: origins }).then(function (granted) {
      if (!granted) { toast('Permission not granted'); return; }
      $('check-external').disabled = true;
      $('links-status').textContent = 'Checking external links\u2026';
      var results = [], i = 0;
      function worker() {
        if (i >= list.length) return Promise.resolve();
        var l = list[i++];
        return fetchStatus(l.url).then(function (s) { results.push({ url: l.url, sel: l.sel, text: l.text, status: s }); }).then(worker);
      }
      return Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]).then(function () {
        state.linkIssues = state.linkIssues.filter(function (x) { return x.id.indexOf('links-external') !== 0; }).concat(toIssues(results, 'external'));
        var bad = results.filter(function (r) { return statusKind(r.status) !== 'ok'; }).length;
        $('links-status').textContent = (state.intStatus || '') + ' \u00b7 ' + results.length + ' external checked, ' + bad + ' problem' + (bad === 1 ? '' : 's');
        $('check-external').hidden = true;
        render();
      });
    }).catch(function () { toast('Could not check external links'); })
      .then(function () { $('check-external').disabled = false; });
  }

  /* ---------- reports ---------- */
  function sorted() {
    return allIssues().slice().sort(function (a, b) {
      return SEV[a.severity] - SEV[b.severity] || CATS.indexOf(a.category) - CATS.indexOf(b.category);
    });
  }
  function markdown() {
    var d = state.data, issues = sorted();
    var lines = ['# QA report: ' + (d.title || d.url), '', '- **URL:** ' + d.url, '- **Date:** ' + d.timestamp.slice(0, 10), '- **Score:** ' + score(issues) + '/100', '- **Found:** ' + issues.filter(function (i) { return i.severity === 'error'; }).length + ' errors, ' + issues.filter(function (i) { return i.severity === 'warn'; }).length + ' warnings, ' + issues.filter(function (i) { return i.severity === 'info'; }).length + ' info', ''];
    ['error', 'warn', 'info'].forEach(function (sev) {
      var list = issues.filter(function (i) { return i.severity === sev; });
      if (!list.length) return;
      lines.push('## ' + SEV_LABEL[sev] + 's (' + list.length + ')', '');
      list.forEach(function (i) {
        lines.push('- **[' + i.category + '] ' + i.title + '**' + (i.elements.length ? ' (' + i.count + ')' : ''));
        if (i.help) lines.push('  - Fix: ' + i.help);
        i.elements.slice(0, 5).forEach(function (el) { lines.push('  - `' + el.sel + '`'); });
        if (i.count > 5) lines.push('  - ...and ' + (i.count - 5) + ' more');
      });
      lines.push('');
    });
    if (!issues.length) lines.push('No issues found.');
    return lines.join('\n');
  }
  function jira() {
    var d = state.data, issues = sorted();
    var lines = ['h2. QA report: ' + (d.title || d.url), '*URL:* ' + d.url, '*Date:* ' + d.timestamp.slice(0, 10) + ' | *Score:* ' + score(issues) + '/100', ''];
    ['error', 'warn', 'info'].forEach(function (sev) {
      var list = issues.filter(function (i) { return i.severity === sev; });
      if (!list.length) return;
      lines.push('h3. ' + SEV_LABEL[sev] + 's (' + list.length + ')');
      list.forEach(function (i) {
        lines.push('* *[' + i.category + '] ' + i.title + '*' + (i.elements.length ? ' (' + i.count + ')' : ''));
        if (i.help) lines.push('** Fix: ' + i.help);
        i.elements.slice(0, 5).forEach(function (el) { lines.push('** {{' + el.sel.replace(/[{}]/g, '') + '}}'); });
      });
      lines.push('');
    });
    return lines.join('\n');
  }
  function copy(text, msg) {
    navigator.clipboard.writeText(text).then(function () { toast(msg); }, function () { toast('Copy failed'); });
  }

  /* ---------- events ---------- */
  $('filters').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-f]');
    if (!b) return;
    state.filter = b.getAttribute('data-f');
    Array.prototype.forEach.call($('filters').children, function (x) { x.classList.toggle('on', x === b); });
    render();
  });
  $('rescan').addEventListener('click', scan);
  $('check-links').addEventListener('click', checkLinks);
  $('check-external').addEventListener('click', checkExternal);
  $('copy-md').addEventListener('click', function () { if (state.data) copy(markdown(), 'Markdown report copied'); });
  $('copy-jira').addEventListener('click', function () { if (state.data) copy(jira(), 'Jira report copied'); });

  // ?tabId=N lets the popup be opened as a normal tab for development and testing.
  var q = new URLSearchParams(location.search).get('tabId');
  (q ? Promise.resolve([{ id: parseInt(q, 10) }]) : chrome.tabs.query({ active: true, currentWindow: true })).then(function (tabs) {
    state.tabId = tabs[0] && tabs[0].id;
    if (state.tabId == null) { showNotice('No active tab found.'); return; }
    scan();
  });
})();
