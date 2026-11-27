/* Sprouts API Docs — theme toggle and small reading aids.
   The initial theme is set by an inline snippet in <head> (no flash);
   this file wires the controls once the page has loaded. */
(function () {
  'use strict';
  var KEY = 'sprouts-theme';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function setTheme(t) {
    root.setAttribute('data-theme', t);
    var b = document.querySelector('.theme-toggle');
    if (b) {
      b.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      b.setAttribute('title', t === 'dark' ? 'Light theme' : 'Dark theme');
    }
  }
  if (mq && mq.addEventListener) {
    mq.addEventListener('change', function (e) {
      var s = stored();
      if (s !== 'light' && s !== 'dark') setTheme(e.matches ? 'dark' : 'light');
    });
  }

  var ICON = {
    moon: '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
    sun: '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>'
  };
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  /* ---------- toast ---------- */
  var toastEl, toastT;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast'; toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 1600);
  }
  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, done);
    } else { done(); }
  }

  /* ---------- nav tools: search hint + theme toggle ---------- */
  function buildNavTools() {
    var nav = document.querySelector('.nav');
    if (!nav || nav.querySelector('.nav-tools')) return;
    var tools = document.createElement('div');
    tools.className = 'nav-tools';

    var search = document.getElementById('search');
    if (search) {
      var hint = document.createElement('button');
      hint.type = 'button'; hint.className = 'kbd-hint';
      hint.setAttribute('aria-label', 'Search this page');
      hint.innerHTML = ICON.search + 'Search <kbd>' + (isMac ? '⌘' : 'Ctrl') + '</kbd><kbd>K</kbd>';
      hint.addEventListener('click', focusSearch);
      tools.appendChild(hint);
    }

    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'theme-toggle';
    btn.innerHTML = ICON.moon + ICON.sun;
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      store(next); setTheme(next);
    });
    tools.appendChild(btn);
    nav.appendChild(tools);
    setTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  }

  function focusSearch() {
    var s = document.getElementById('search');
    if (!s) return;
    if (window.innerWidth <= 1024) document.body.classList.add('nav-open');
    setTimeout(function () { s.focus(); s.select(); }, window.innerWidth <= 1024 ? 260 : 0);
  }
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
      if (document.getElementById('search')) { e.preventDefault(); focusSearch(); }
    }
  });

  /* ---------- reading progress + back to top ---------- */
  function buildScrollAids() {
    var bar = document.createElement('div');
    bar.className = 'read-progress'; bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);

    var fab = document.createElement('button');
    fab.type = 'button'; fab.className = 'fab-top';
    fab.setAttribute('aria-label', 'Back to top');
    fab.innerHTML = ICON.up;
    fab.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.body.appendChild(fab);

    var ticking = false;
    function update() {
      ticking = false;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
      bar.style.transform = 'scaleX(' + p + ')';
      fab.classList.toggle('show', window.scrollY > 700);
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- copy-link anchors on headings ---------- */
  function buildAnchors() {
    var heads = document.querySelectorAll('main h2[id], main h3[id], .filter[id] .filter-head h3');
    Array.prototype.forEach.call(heads, function (h) {
      var id = h.id || (h.closest('.filter') || {}).id;
      if (!id || h.querySelector('.h-anchor')) return;
      var a = document.createElement('a');
      a.className = 'h-anchor'; a.href = '#' + id;
      a.setAttribute('aria-label', 'Copy link to this section');
      a.innerHTML = ICON.link;
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var url = location.href.split('#')[0] + '#' + id;
        history.replaceState(null, '', '#' + id);
        copyText(url, function () { toast('Link copied'); });
      });
      h.appendChild(a);
    });
  }

  /* ---------- syntax highlighting for JSON / cURL blocks ---------- */
  var TOKEN, TOKEN_SRC = [
    '((?:^|(?<=\\s))\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)',        // 1 comment
    '("(?:[^"\\\\\\n]|\\\\.)*"(?=\\s*:))',                          // 2 key
    '("(?:[^"\\\\\\n]|\\\\.)*")',                                   // 3 string
    '(https?:\\/\\/[^\\s\'"\\\\]+)',                                // 4 url
    '(\\bcurl\\b)',                                                 // 5 command
    '((?<=\\s)--?[A-Za-z][\\w-]*)',                                 // 6 flag
    '(\\b(?:true|false|null)\\b)',                                  // 7 literal
    '(-?\\b\\d+(?:\\.\\d+)?\\b)',                                   // 8 number
    '([{}\\[\\],])'                                                 // 9 punctuation
  ].join('|');
  var CLS = [null, 'c-cmt', 'c-key', 'c-str', 'c-url', 'c-cmd', 'c-flag', 'c-bool', 'c-num', 'c-punct'];
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function highlight(pre) {
    if (pre.children.length || pre.dataset.hl) return;
    var src = pre.textContent, out = '', last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(src))) {
      if (m[0] === '') { TOKEN.lastIndex++; continue; }
      out += esc(src.slice(last, m.index));
      for (var i = 1; i < CLS.length; i++) {
        if (m[i] !== undefined) { out += '<span class="' + CLS[i] + '">' + esc(m[i]) + '</span>'; break; }
      }
      last = TOKEN.lastIndex;
    }
    out += esc(src.slice(last));
    pre.innerHTML = out;
    pre.dataset.hl = '1';
  }
  function highlightAll() {
    try { TOKEN = new RegExp(TOKEN_SRC, 'g'); Array.prototype.forEach.call(document.querySelectorAll('.code-wrap pre'), highlight); }
    catch (e) { /* older engines without lookbehind: leave code plain */ }
  }

  function init() {
    buildNavTools();
    buildScrollAids();
    buildAnchors();
    highlightAll();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
