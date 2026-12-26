/* ============================================================
   FREY // CYBERSEC — interactive layer
   ============================================================ */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = doc.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      doc.body.appendChild(ta);
      ta.select();
      try {
        doc.execCommand('copy') ? resolve() : reject(new Error('copy failed'));
      } catch (err) {
        reject(err);
      } finally {
        ta.remove();
      }
    });
  }

  /* ----------------------------------------------------------
     1. Accent cycling
     ---------------------------------------------------------- */
  var ACCENTS = ['cyan', 'magenta', 'acid'];
  function getAccent() {
    var a = root.getAttribute('data-accent');
    return ACCENTS.indexOf(a) === -1 ? 'cyan' : a;
  }
  var accentBtn = $('#accent-cycle');
  if (accentBtn) {
    accentBtn.addEventListener('click', function () {
      var next = ACCENTS[(ACCENTS.indexOf(getAccent()) + 1) % ACCENTS.length];
      root.setAttribute('data-accent', next);
      try { localStorage.setItem('frey-accent', next); } catch (e) {}
      accentBtn.setAttribute('title', 'Accent // ' + next.toUpperCase() + ' — click to cycle');
    });
  }

  /* ----------------------------------------------------------
     2. Header state + mobile nav
     ---------------------------------------------------------- */
  var header = $('#site-header');
  var navToggle = $('#nav-toggle');
  if (header && navToggle) {
    navToggle.addEventListener('click', function () {
      var open = header.classList.toggle('nav-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('.nav__link', header).forEach(function (link) {
      link.addEventListener('click', function () {
        header.classList.remove('nav-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
    doc.addEventListener('click', function (e) {
      if (!header.classList.contains('nav-open')) return;
      if (!header.contains(e.target)) {
        header.classList.remove('nav-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900 && header.classList.contains('nav-open')) {
        header.classList.remove('nav-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) {
        header.classList.remove('nav-open');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.focus();
      }
    });
  }

  /* ----------------------------------------------------------
     3. Scroll effects: header, reading progress, TOC spy
     ---------------------------------------------------------- */
  var readingBar = $('#read-progress-bar');
  var content = $('#post-content');
  var tocProgress = $('#toc-progress');
  var tocLinks = [];
  var tocTargets = [];
  var activeTocLi = null;
  var ticking = false;

  function onScrollFrame() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-scrolled', y > 12);

    if (!content) return;
    var rect = content.getBoundingClientRect();
    var contentTop = rect.top + y;
    var start = contentTop - window.innerHeight * 0.35;
    var end = contentTop + content.offsetHeight - window.innerHeight * 0.55;
    var pct = end > start ? clamp((y - start) / (end - start), 0, 1) : 0;
    if (readingBar) readingBar.style.width = (pct * 100).toFixed(2) + '%';
    if (tocProgress) tocProgress.style.width = (pct * 100).toFixed(2) + '%';

    if (tocTargets.length) {
      var probe = (header ? header.offsetHeight : 72) + 110;
      var current = null;
      for (var i = 0; i < tocTargets.length; i++) {
        if (tocTargets[i].getBoundingClientRect().top <= probe) current = tocTargets[i].id;
      }
      var active = null;
      for (var j = 0; j < tocLinks.length; j++) {
        if (tocLinks[j].getAttribute('data-target') === current) active = tocLinks[j];
      }
      if (!active && tocLinks.length && y < contentTop) active = tocLinks[0];
      if (active !== activeTocLi) {
        if (activeTocLi) activeTocLi.classList.remove('is-active');
        if (active) active.classList.add('is-active');
        activeTocLi = active;
      }
    }
  }
  function requestScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScrollFrame);
    }
  }
  window.addEventListener('scroll', requestScroll, { passive: true });
  window.addEventListener('resize', requestScroll);

  /* ----------------------------------------------------------
     4. TOC builder (posts)
     ---------------------------------------------------------- */
  (function buildToc() {
    var list = $('#toc-list');
    var toc = $('#toc');
    if (!content || !list) return;
    var headings = $$('h1, h2, h3', content).filter(function (h) {
      return !h.closest('.post-footer, .footnotes');
    });
    if (!headings.length) {
      if (toc) toc.classList.add('is-empty');
      return;
    }
    var lastLabel = '';
    headings.forEach(function (h, i) {
      if (!h.id) h.id = 'section-' + (i + 1);
      var label = h.textContent.replace(/^\s*[\/>]\s*/, '').trim();
      if (label === lastLabel) return;
      lastLabel = label;
      var li = doc.createElement('li');
      li.className = 'toc__item toc__item--' + h.tagName.toLowerCase();
      li.setAttribute('data-target', h.id);
      var a = doc.createElement('a');
      a.href = '#' + h.id;
      a.textContent = label;
      a.setAttribute('data-target', h.id);
      li.appendChild(a);
      list.appendChild(li);
      tocLinks.push(li);
      tocTargets.push(h);
    });
    requestScroll();
    setTimeout(requestScroll, 120);
    window.addEventListener('load', requestScroll);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(requestScroll).catch(function () {});
  })();

  /* ----------------------------------------------------------
     5. Reveal on scroll
     ---------------------------------------------------------- */
  (function initReveal() {
    var items = $$('.reveal');
    if (!items.length) return;
    function show(el) {
      el.classList.add('is-visible');
      setTimeout(function () { el.classList.remove('reveal'); }, 760);
    }
    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); el.classList.remove('reveal'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          show(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
    items.forEach(function (el) { io.observe(el); });
    // Safety net: never leave content hidden if the observer misses it
    setTimeout(function () {
      items.forEach(function (el) {
        if (el.classList.contains('reveal')) {
          el.classList.add('is-visible');
          el.classList.remove('reveal');
        }
      });
    }, 3000);
  })();

  /* ----------------------------------------------------------
     7. Typewriter tagline
     ---------------------------------------------------------- */
  (function initTypewriter() {
    var el = $('#typewriter');
    if (!el || reduceMotion) return;
    var words;
    try { words = JSON.parse(el.getAttribute('data-words') || '[]'); } catch (e) { words = []; }
    if (!words.length) return;
    var wi = 0, ci = 0, deleting = false;
    var full = words[0];
    el.textContent = '';
    function tick() {
      var word = words[wi];
      if (!deleting) {
        ci++;
        el.textContent = word.slice(0, ci);
        if (ci >= word.length) { deleting = true; return setTimeout(tick, 2400); }
        return setTimeout(tick, 34 + Math.random() * 42);
      }
      ci--;
      el.textContent = word.slice(0, ci);
      if (ci <= 0) {
        deleting = false;
        wi = (wi + 1) % words.length;
        return setTimeout(tick, 420);
      }
      return setTimeout(tick, 16);
    }
    setTimeout(tick, 700);
  })();

  /* ----------------------------------------------------------
     8. Copy code buttons + copy link
     ---------------------------------------------------------- */
  if (content) {
    $$('.highlighter-rouge', content).forEach(function (wrap) {
      var codeEl = $('pre code', wrap) || $('pre', wrap);
      if (!codeEl) return;
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'code-copy';
      btn.setAttribute('aria-label', 'Copy code');
      btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-copy"></use></svg><span>copy</span>';
      btn.addEventListener('click', function () {
        copyText(codeEl.innerText || codeEl.textContent || '').then(function () {
          btn.classList.add('is-copied');
          btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg><span>copied</span>';
          setTimeout(function () {
            btn.classList.remove('is-copied');
            btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-copy"></use></svg><span>copy</span>';
          }, 1700);
        }).catch(function () {
          btn.querySelector('span').textContent = 'failed';
        });
      });
      wrap.appendChild(btn);
    });

    $$('a[href^="http"]', content).forEach(function (a) {
      try {
        var url = new URL(a.href, window.location.href);
        if (url.origin !== window.location.origin) {
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
        }
      } catch (e) {}
    });
  }

  var copyLink = $('#copy-link');
  if (copyLink) {
    copyLink.addEventListener('click', function () {
      var url = copyLink.getAttribute('data-url') || window.location.href;
      var label = $('.share-btn__text', copyLink);
      copyText(url).then(function () {
        copyLink.classList.add('is-copied');
        if (label) label.textContent = 'COPIED!';
        setTimeout(function () {
          copyLink.classList.remove('is-copied');
          if (label) label.textContent = 'COPY LINK';
        }, 1800);
      }).catch(function () {});
    });
  }

  /* ----------------------------------------------------------
     9. Search modal
     ---------------------------------------------------------- */
  (function initSearch() {
    var modal = $('#search-modal');
    var input = $('#search-input');
    var resultsEl = $('#search-results');
    var statusEl = $('#search-status');
    if (!modal || !input || !resultsEl || !statusEl) return;

    var meta = $('meta[name="search-index"]');
    var indexUrl = meta ? meta.getAttribute('content') : '/search.json';
    var index = null;
    var indexPromise = null;
    var loading = false;
    var loadFailed = false;
    var selected = -1;
    var currentResults = [];
    var lastFocus = null;

    function esc(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function mark(text, terms) {
      var out = esc(text);
      terms.forEach(function (t) {
        var safe = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (!safe) return;
        try { out = out.replace(new RegExp('(' + esc(safe) + ')', 'ig'), '<mark>$1</mark>'); } catch (e) {}
      });
      return out;
    }

    function loadIndex() {
      if (index) return Promise.resolve(index);
      if (indexPromise) return indexPromise;
      loading = true;
      loadFailed = false;
      statusEl.textContent = 'INDEXING TRANSMISSIONS…';
      indexPromise = fetch(indexUrl).then(function (r) {
        if (!r.ok) throw new Error('bad status');
        return r.json();
      }).then(function (data) {
        index = Array.isArray(data) ? data : [];
        loading = false;
        statusEl.textContent = 'INDEX READY // ' + index.length + ' ENTRIES';
        return index;
      }).catch(function () {
        loading = false;
        loadFailed = true;
        indexPromise = null;
        statusEl.textContent = 'INDEX UNAVAILABLE // CHECK CONNECTION';
        return null;
      });
      return indexPromise;
    }

    function scorePost(post, terms) {
      var title = (post.title || '').toLowerCase();
      var cats = (post.categories || []).join(' ').toLowerCase();
      var tags = (post.tags || []).join(' ').toLowerCase();
      var excerpt = (post.excerpt || '').toLowerCase();
      var body = (post.body || '').toLowerCase();
      var score = 0;
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i];
        var hit = false;
        if (title.indexOf(t) !== -1) { score += 120; hit = true; }
        if (tags.indexOf(t) !== -1) { score += 35; hit = true; }
        if (cats.indexOf(t) !== -1) { score += 25; hit = true; }
        if (excerpt.indexOf(t) !== -1) { score += 14; hit = true; }
        if (body.indexOf(t) !== -1) { score += 2; hit = true; }
        if (!hit) return 0;
      }
      return score;
    }

    function render() {
      var q = input.value.trim();
      var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      resultsEl.innerHTML = '';
      selected = -1;

      if (!terms.length) {
        currentResults = [];
        statusEl.textContent = index ? 'AWAITING QUERY // ' + index.length + ' ENTRIES INDEXED' : 'INDEXING TRANSMISSIONS…';
        resultsEl.innerHTML = '<li class="search-empty">Type a keyword, CVE, tag or tool name…</li>';
        return;
      }
      if (!index) {
        if (loadFailed) {
          currentResults = [];
          resultsEl.innerHTML = '<li class="search-empty">Index failed to load. Reload the page to retry.</li>';
          return;
        }
        resultsEl.innerHTML = '<li class="search-empty">Loading index…</li>';
        loadIndex().then(function (data) { if (data) render(); });
        return;
      }

      var matches = index.map(function (post) {
        return { post: post, score: scorePost(post, terms) };
      }).filter(function (m) { return m.score > 0; })
        .sort(function (a, b) { return b.score - a.score; })
        .slice(0, 8);

      currentResults = matches;
      if (!matches.length) {
        statusEl.textContent = 'NO MATCHES // ' + index.length + ' ENTRIES SEARCHED';
        resultsEl.innerHTML = '<li class="search-empty">No transmissions matched “' + esc(q) + '”. Try a broader term.</li>';
        return;
      }
      statusEl.textContent = matches.length + ' MATCH' + (matches.length === 1 ? '' : 'ES') + ' // ' + index.length + ' ENTRIES SEARCHED';
      resultsEl.innerHTML = matches.map(function (m, i) {
        var p = m.post;
        var cat = (p.categories && p.categories.length) ? p.categories[0] : 'log';
        return '<li class="search-result" role="option" data-href="' + esc(p.url) + '">' +
          '<a href="' + esc(p.url) + '">' +
            '<span class="search-result__idx">' + String(i + 1).padStart(2, '0') + '</span>' +
            '<span class="search-result__title">' + mark(p.title || '', terms) + '</span>' +
            '<span class="search-result__meta">' + esc(p.date || '') + ' // ' + esc(cat) + '</span>' +
          '</a></li>';
      }).join('');
    }

    function updateSelected(next) {
      var items = $$('.search-result', resultsEl);
      if (!items.length) return;
      selected = (next + items.length) % items.length;
      items.forEach(function (li, i) {
        li.classList.toggle('is-selected', i === selected);
        li.setAttribute('aria-selected', i === selected ? 'true' : 'false');
      });
      items[selected].scrollIntoView({ block: 'nearest' });
    }

    function openSearch() {
      lastFocus = doc.activeElement;
      modal.hidden = false;
      doc.body.style.overflow = 'hidden';
      requestAnimationFrame(function () { input.focus(); input.select(); });
      loadIndex().then(function (data) {
        if (data) render();
        else if (input.value.trim()) statusEl.textContent = 'INDEX UNAVAILABLE // CHECK CONNECTION';
      });
      render();
    }
    function closeSearch() {
      modal.hidden = true;
      doc.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    var openBtn = $('#search-open');
    if (openBtn) {
      openBtn.addEventListener('click', openSearch);
      openBtn.addEventListener('pointerenter', function () { if (!index) loadIndex(); }, { once: true });
    }
    $$('[data-search-close]', modal).forEach(function (el) {
      el.addEventListener('click', closeSearch);
    });

    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); updateSelected(selected + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); updateSelected(selected - 1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var items = $$('.search-result', resultsEl);
        var target = items[selected >= 0 ? selected : 0];
        if (target) window.location.href = target.getAttribute('data-href');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeSearch();
      }
    });

    resultsEl.addEventListener('mousemove', function (e) {
      var li = e.target.closest ? e.target.closest('.search-result') : null;
      if (!li) return;
      var items = $$('.search-result', resultsEl);
      var i = items.indexOf(li);
      if (i !== -1 && i !== selected) updateSelected(i);
    });

    doc.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;

      if (!modal.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeSearch(); }
        return;
      }
      if (typing) return;
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        openSearch();
      } else if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        openSearch();
      }
    });

    // Prefetch index during idle time for instant first search
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(function () { loadIndex(); }, { timeout: 3500 });
    } else {
      setTimeout(loadIndex, 2200);
    }
  })();

  /* ----------------------------------------------------------
     10. Boot overlay (first visit per session)
     ---------------------------------------------------------- */
  (function initBoot() {
    var boot = $('#boot');
    if (!boot) return;
    var log = $('#boot-log');
    var meter = $('#boot-meter');
    var done = false;
    var seen = false;
    try { seen = sessionStorage.getItem('frey-booted') === '1'; } catch (e) {}
    if (reduceMotion || seen) return;

    var lines = [
      '<span class="b-accent">FREY//SEC</span> <span class="b-dim">secure boot // ascii-pixel v3</span>',
      '<span class="b-acid">[ OK ]</span> mounting /dev/notes',
      '<span class="b-acid">[ OK ]</span> loading shell + vim + tmux',
      '<span class="b-acid">[ OK ]</span> decrypting transmissions index',
      '<span class="b-acid">[ OK ]</span> uplink to github pages <span class="b-acid">ONLINE</span>',
      '<span class="b-accent">&gt;</span> welcome back, operator.'
    ];
    var timers = [];
    var timer = null;

    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      timers.forEach(clearTimeout);
      try { sessionStorage.setItem('frey-booted', '1'); } catch (e) {}
      doc.body.style.overflow = '';
      if (log) log.innerHTML = lines.join('<br>');
      if (meter) meter.style.width = '100%';
      boot.classList.add('is-done');
      setTimeout(function () {
        boot.hidden = true;
        boot.classList.remove('is-done');
        doc.removeEventListener('keydown', onKey);
      }, 560);
    }
    function onKey() { finish(); }

    boot.hidden = false;
    doc.body.style.overflow = 'hidden';
    doc.addEventListener('keydown', onKey);
    boot.addEventListener('click', finish);
    doc.addEventListener('click', function (e) { if (!done && boot.contains(e.target)) finish(); }, { once: true });

    var i = 0;
    function step() {
      if (done) return;
      if (i >= lines.length) {
        timer = setTimeout(finish, 420);
        return;
      }
      if (log) {
        log.innerHTML += (i ? '<br>' : '') + lines[i];
        log.scrollTop = log.scrollHeight;
      }
      if (meter) meter.style.width = Math.round(((i + 1) / lines.length) * 100) + '%';
      i++;
      timer = setTimeout(step, 210 + (i === lines.length ? 120 : 0));
    }
    step();
    // Safety auto-finish
    timers.push(setTimeout(finish, 4200));
  })();

})();
