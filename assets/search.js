/* Sprouts API Docs — site-wide search.
   Opens from the nav Search button or Cmd/Ctrl+K on any page. It reads every
   docs page (same-origin, cached by the browser), indexes headings, table rows,
   filter options and paragraphs, and jumps to the matching spot on click. */
(function () {
  'use strict';
  if (window.SproutsSearch) return;

  var PAGES = [
    { path: '/pages/api.html', label: 'API Docs' },
    { path: '/pages/errors.html', label: 'Error Codes' },
    { path: '/pages/taxonomy.html', label: 'Taxonomy' }
  ];
  var STATIC = [
    { kind: 'page', title: 'Home', ctx: 'Documentation hub', page: 'Home', url: '/', body: 'home hub overview start' },
    { kind: 'page', title: 'API Docs', ctx: 'Endpoints, requests, responses and cURL examples', page: 'API Docs', url: '/pages/api.html', body: 'api reference endpoints' },
    { kind: 'page', title: 'Filter Taxonomy', ctx: 'Every account, contact and location filter option', page: 'Taxonomy', url: '/pages/taxonomy.html', body: 'filters options taxonomy' },
    { kind: 'page', title: 'Error Codes', ctx: 'Status codes, validation errors and recovery', page: 'Error Codes', url: '/pages/errors.html', body: 'errors status codes http' }
  ];
  var SUGGEST = [
    { kind: 'section', title: 'Free Search API', ctx: 'v2 · search accounts & contacts', page: 'API Docs', ver: 'v2', url: '/pages/api.html?v=2#v2-search' },
    { kind: 'section', title: 'Enrich API (Paid)', ctx: 'v2 · enrich accounts & contacts', page: 'API Docs', ver: 'v2', url: '/pages/api.html?v=2#v2-enrich' },
    { kind: 'section', title: 'Credits', ctx: 'v2 · what each enrich call costs', page: 'API Docs', ver: 'v2', url: '/pages/api.html?v=2#v2-e-credits' }
  ];

  var ICONS = {
    page: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    section: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    row: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
    option: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    text: '<path d="M4 6h16M4 12h16M4 18h10"/>'
  };
  var KIND_LABEL = { page: 'Page', section: 'Section', row: 'Field', option: 'Option', text: 'Text' };
  var KIND_WEIGHT = { page: 30, section: 26, row: 14, option: 10, text: 0 };

  /* ---------------- index ---------------- */
  var index = null, building = null;

  function clean(s) { return (s || '').replace(/\s+/g, ' ').trim(); }

  function indexPage(html, page) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var main = doc.querySelector('main') || doc.body;
    var out = [];
    var anchor = null;               /* the nearest preceding linkable spot */
    var seen = {};

    function url(id, el) {
      var holder = el.closest('[data-ver]');
      var ver = holder ? holder.getAttribute('data-ver') : null;
      return { url: page.path + (ver ? '?v=' + ver.slice(1) : '') + (id ? '#' + id : ''), ver: ver };
    }
    function push(e) {
      var key = e.kind + '|' + e.url + '|' + e.title + '|' + (e.kind === 'text' ? e.body.slice(0, 60) : '');
      if (seen[key]) return;
      seen[key] = 1;
      out.push(e);
    }
    function headText(h) {
      var c = h.cloneNode(true);
      Array.prototype.forEach.call(c.querySelectorAll('.num, .count, .pill, .h-anchor'), function (n) { n.remove(); });
      return clean(c.textContent);
    }
    function numOf(h) { var n = h.querySelector('.num'); return n ? clean(n.textContent) : ''; }

    var nodes = main.querySelectorAll('section[id], h1, h2, h3, tbody tr, .chip, .tags .tag, p, li, .note, .warn');
    Array.prototype.forEach.call(nodes, function (el) {
      if (el.closest('.code-wrap, .nav-tools, .ep-carousel')) return;
      var tag = el.tagName;

      if (tag === 'SECTION') {
        var h = el.querySelector('h1, h2, h3');
        if (!h) return;
        var u = url(el.id, el);
        anchor = { id: el.id, title: headText(h), url: u.url, ver: u.ver };
        push({ kind: 'section', title: anchor.title, num: numOf(h), ctx: sectionCtx(el), page: page.label, url: u.url, ver: u.ver, body: '' });
        return;
      }
      if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
        var t = headText(el);
        if (!t) return;
        if (el.id) {
          var u2 = url(el.id, el);
          var dup = anchor && anchor.title === t;    /* heading repeats its section's title */
          anchor = { id: el.id, title: t, url: u2.url, ver: u2.ver };
          if (dup) return;
          push({ kind: 'section', title: t, num: numOf(el), ctx: sectionCtx(el), page: page.label, url: u2.url, ver: u2.ver, body: '' });
        }
        return;
      }
      if (!anchor) return;

      if (tag === 'TR') {
        var cells = el.querySelectorAll('th, td');
        if (!cells.length) return;
        var first = clean(cells[0].textContent);
        var rest = clean(Array.prototype.slice.call(cells, 1).map(function (c) { return c.textContent; }).join(' · '));
        if (!first) return;
        push({ kind: 'row', title: first, ctx: anchor.title, page: page.label, url: anchor.url, ver: anchor.ver, body: rest.slice(0, 400) });
        return;
      }
      if (el.classList.contains('chip') || el.classList.contains('tag')) {
        var row = el.closest('tr');
        var group = row ? clean((row.querySelector('th') || {}).textContent) : '';
        push({ kind: 'option', title: clean(el.textContent), ctx: anchor.title + (group ? ' › ' + group : ''), page: page.label, url: anchor.url, ver: anchor.ver, body: '' });
        return;
      }
      /* paragraphs, list items, callouts */
      if (el.closest('td, th, .toc')) return;
      var txt = clean(el.textContent);
      if (txt.length < 24) return;
      push({ kind: 'text', title: anchor.title, ctx: '', page: page.label, url: anchor.url, ver: anchor.ver, body: txt });
    });
    return out;
  }
  function sectionCtx(el) {
    var tagEl = (el.closest('section') || el).querySelector('.section-tag, .eyebrow');
    return tagEl ? clean(tagEl.textContent).replace(/\s*·\s*/g, ' · ') : '';
  }

  function build() {
    if (index) return Promise.resolve(index);
    if (building) return building;
    building = Promise.all(PAGES.map(function (p) {
      return fetch(p.path, { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (html) { return html ? indexPage(html, p) : []; })
        .catch(function () { return []; });
    })).then(function (lists) {
      var all = STATIC.slice();
      lists.forEach(function (l) { all = all.concat(l); });
      all.forEach(function (e) {
        e._t = e.title.toLowerCase();
        e._h = (e.title + ' ' + (e.num || '') + ' ' + e.ctx + ' ' + (e.body || '') + ' ' + (e.ver || '')).toLowerCase();
      });
      index = all;
      return all;
    });
    return building;
  }

  /* ---------------- ranking ---------------- */
  function search(q) {
    var query = q.toLowerCase().trim();
    var toks = query.split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    var res = [];
    for (var i = 0; i < index.length; i++) {
      var e = index[i], ok = true, s = 0;
      for (var k = 0; k < toks.length; k++) { if (e._h.indexOf(toks[k]) === -1) { ok = false; break; } }
      if (!ok) continue;
      if (e._t === query) s += 120;
      else if (e._t.indexOf(query) === 0) s += 70;
      else if (e._t.indexOf(query) !== -1) s += 45;
      for (k = 0; k < toks.length; k++) {
        var at = e._t.indexOf(toks[k]);
        if (at === 0) s += 14; else if (at > 0) s += 9;
      }
      s += KIND_WEIGHT[e.kind] || 0;
      s -= Math.min(e.title.length, 80) / 16;      /* tighter titles first */
      res.push({ e: e, s: s });
    }
    res.sort(function (a, b) { return b.s - a.s; });
    /* keep text hits from crowding out everything else */
    var out = [], textCount = 0;
    for (i = 0; i < res.length && out.length < 40; i++) {
      if (res[i].e.kind === 'text' && ++textCount > 8) continue;
      out.push(res[i].e);
    }
    return out;
  }

  /* ---------------- rendering ---------------- */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function mark(text, toks) {
    var t = esc(text);
    if (!toks.length) return t;
    var re = new RegExp('(' + toks.map(function (x) { return esc(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'gi');
    return t.replace(re, '<mark>$1</mark>');
  }
  function excerpt(body, toks) {
    var low = body.toLowerCase(), at = -1;
    for (var i = 0; i < toks.length && at === -1; i++) at = low.indexOf(toks[i]);
    if (at === -1) return body.slice(0, 110) + (body.length > 110 ? '…' : '');
    var s = Math.max(0, at - 40), e = Math.min(body.length, at + 90);
    return (s > 0 ? '…' : '') + body.slice(s, e) + (e < body.length ? '…' : '');
  }

  var el, input, list, status, items = [], active = 0, lastQ = '', opener = null;

  function ui() {
    if (el) return;
    el = document.createElement('div');
    el.className = 'ss-overlay';
    el.innerHTML =
      '<div class="ss-dialog" role="dialog" aria-modal="true" aria-label="Search the documentation">' +
        '<div class="ss-head">' +
          '<svg class="ss-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>' +
          '<input class="ss-input" type="search" placeholder="Search endpoints, fields, filters, error codes…" autocomplete="off" spellcheck="false"' +
            ' role="combobox" aria-expanded="true" aria-controls="ss-list" aria-autocomplete="list">' +
          '<button type="button" class="ss-esc" aria-label="Close search">Esc</button>' +
        '</div>' +
        '<div class="ss-status" aria-live="polite"></div>' +
        '<ul class="ss-list" id="ss-list" role="listbox" aria-label="Search results"></ul>' +
        '<div class="ss-foot">' +
          '<span><kbd>↑</kbd><kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span><span><kbd>Esc</kbd> to close</span>' +
          '<span class="ss-scope">Searching all pages</span>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    input = el.querySelector('.ss-input');
    list = el.querySelector('.ss-list');
    status = el.querySelector('.ss-status');

    el.addEventListener('mousedown', function (e) { if (e.target === el) close(); });
    el.querySelector('.ss-esc').addEventListener('click', close);
    input.addEventListener('input', function () { render(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); if (items[active]) go(items[active]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') { e.preventDefault(); }
    });
    list.addEventListener('mousemove', function (e) {
      var li = e.target.closest('.ss-item');
      if (li) setActive(+li.dataset.i, false);
    });
    list.addEventListener('click', function (e) {
      var li = e.target.closest('.ss-item');
      if (li) { e.preventDefault(); go(items[+li.dataset.i]); }
    });
  }

  function row(e, i, toks) {
    var sub = e.kind === 'text' ? mark(excerpt(e.body, toks), toks)
            : e.kind === 'row' && e.body ? esc(e.ctx) + ' — ' + mark(excerpt(e.body, toks), toks)
            : esc(e.ctx);
    return '<li class="ss-item" role="option" id="ss-opt-' + i + '" data-i="' + i + '" aria-selected="false">' +
      '<a href="' + esc(e.url) + '" tabindex="-1">' +
        '<span class="ss-kind k-' + e.kind + '" title="' + KIND_LABEL[e.kind] + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[e.kind] + '</svg></span>' +
        '<span class="ss-main">' +
          '<span class="ss-title">' + (e.num ? '<span class="ss-num">' + esc(e.num) + '</span>' : '') + mark(e.title, toks) + '</span>' +
          (sub ? '<span class="ss-sub">' + sub + '</span>' : '') +
        '</span>' +
        '<span class="ss-meta">' + (e.ver ? '<span class="ss-ver">' + e.ver + '</span>' : '') + '<span class="ss-page">' + esc(e.page) + '</span></span>' +
        '<svg class="ss-enter" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 10 4 15l5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/></svg>' +
      '</a></li>';
  }

  function render(q) {
    lastQ = q;
    var toks = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!index) {
      status.textContent = 'Loading the docs…';
      list.innerHTML = '';
      build().then(function () { if (lastQ === q) render(q); });
      return;
    }
    if (!toks.length) {
      items = STATIC.concat(SUGGEST);
      status.innerHTML = '<span class="ss-label">Jump to</span>';
    } else {
      items = search(q);
      status.innerHTML = items.length
        ? '<span class="ss-label">' + items.length + (items.length === 40 ? '+' : '') + ' result' + (items.length === 1 ? '' : 's') + '</span>'
        : '';
    }
    if (toks.length && !items.length) {
      list.innerHTML = '<li class="ss-empty">No matches for <b>' + esc(q) + '</b>.<br>Try a field name like <code>linkedin_url</code>, a status code like <code>422</code>, or a filter like <code>industry</code>.</li>';
    } else {
      list.innerHTML = items.map(function (e, i) { return row(e, i, toks); }).join('');
    }
    setActive(0, true);
  }

  function setActive(i, scroll) {
    var nodes = list.querySelectorAll('.ss-item');
    if (!nodes.length) { input.removeAttribute('aria-activedescendant'); return; }
    active = Math.max(0, Math.min(nodes.length - 1, i));
    Array.prototype.forEach.call(nodes, function (n, k) {
      n.classList.toggle('on', k === active);
      n.setAttribute('aria-selected', k === active ? 'true' : 'false');
    });
    input.setAttribute('aria-activedescendant', 'ss-opt-' + active);
    if (scroll) nodes[active].scrollIntoView({ block: 'nearest' });
  }
  function move(d) { setActive(active + d, true); }

  /* ---------------- navigation ---------------- */
  function go(e) {
    var target = new URL(e.url, location.origin);
    var here = location.pathname.replace(/\/$/, '') || '/';
    var there = target.pathname.replace(/\/$/, '') || '/';
    var samePage = here === there || (there === '/' && /\/index\.html$/.test(here));
    var curVer = document.body.dataset.version;
    var wantVer = target.searchParams.get('v');
    var versionOk = !wantVer || !curVer || curVer === 'v' + wantVer;
    var id = target.hash.slice(1);

    try { sessionStorage.setItem('sprouts-flash', id); } catch (err) {}

    if (samePage && versionOk && id && document.getElementById(id)) {
      close();
      /* a page's own sidebar filter may be hiding the target: clear it */
      var side = document.getElementById('search');
      if (side && side.value) { side.value = ''; side.dispatchEvent(new Event('input')); }
      history.pushState(null, '', target.pathname + target.search + target.hash);
      var node = document.getElementById(id);
      node.scrollIntoView({ block: 'start' });
      flash(node);
      return;
    }
    if (samePage && !id) { close(); window.scrollTo({ top: 0 }); return; }
    location.href = target.pathname + target.search + target.hash;
  }

  function flash(node) {
    var t = node.tagName === 'SECTION' ? (node.querySelector('h1, h2, h3') || node) : node;
    t.classList.remove('ss-flash');
    void t.offsetWidth;
    t.classList.add('ss-flash');
    setTimeout(function () { t.classList.remove('ss-flash'); }, 2200);
    try { sessionStorage.removeItem('sprouts-flash'); } catch (err) {}
  }

  /* arriving from a search result on another page: highlight the spot */
  function flashOnArrival() {
    var id;
    try { id = sessionStorage.getItem('sprouts-flash'); } catch (err) { return; }
    if (!id || location.hash.slice(1) !== id) return;
    var node = document.getElementById(id);
    if (node) setTimeout(function () { flash(node); }, 350);
  }

  /* ---------------- open / close ---------------- */
  function open(q) {
    ui();
    opener = document.activeElement;
    el.classList.add('show');
    document.documentElement.classList.add('ss-lock');
    input.value = typeof q === 'string' ? q : (input.value || '');
    render(input.value);
    setTimeout(function () { input.focus(); input.select(); }, 20);
  }
  function close() {
    if (!el) return;
    el.classList.remove('show');
    document.documentElement.classList.remove('ss-lock');
    if (opener && opener.focus) opener.focus();
  }

  window.SproutsSearch = { open: open, close: close, warm: build };
  flashOnArrival();
})();
