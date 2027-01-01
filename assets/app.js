(function () {
  var H = window.HUB || { trees: {}, index: [] };
  var body = document.body, up = body.getAttribute('data-up') || '';
  var here = body.getAttribute('data-here') || '';
  function store(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') } catch (e) { return {} } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch (e) { return false /* storage full or unavailable */ } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)) }

  /* The study log: what was finished on which day. lh-log =
     {"2026-12-28": {d: {"<store>::<key>": [label, page, other ids of the same page...]}, c: {"<device>": [known, missed]}}}
     Ticks themselves stay in lh-check:*, so everything still works if the log is empty. */
  var LOG = 'lh-log';
  function today(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function device() {
    var id = null; try { id = localStorage.getItem('lh-device') } catch (e) { return 'x' }
    if (!id) { id = Math.random().toString(36).slice(2, 8); try { localStorage.setItem('lh-device', id) } catch (e) { /* storage unavailable */ } }
    return id;
  }
  /* a page inside this app, or '' */
  function inside(href) { return /^[a-z0-9][a-z0-9\/_-]*\.html(#[\w-]+)?$/i.test(href || '') ? href : '' }
  function logDone(ids, label, page) {
    var log = store(LOG), t = today();
    for (var day in log) for (var k in log[day].d || {}) if (ids.indexOf(k) > -1 || log[day].d[k].slice(2).some(function (o) { return ids.indexOf(o) > -1 })) return;
    var e = log[t] || (log[t] = {}); (e.d || (e.d = {}))[ids[0]] = [label, page].concat(ids.slice(1)); save(LOG, log);
  }
  function logUndone() {
    var log = store(LOG), read = {};
    function ticked(id) { var p = id.split('::'), s = read[p[0]] || (read[p[0]] = store(p[0])); return !!s[p.slice(1).join('::')] }
    for (var day in log) {
      var d = log[day].d || {};
      for (var k in d) if (![k].concat(d[k].slice(2)).some(ticked)) delete d[k];
      if (!Object.keys(d).length) delete log[day].d;
      if (!log[day].d && !log[day].c) delete log[day];
    }
    save(LOG, log);
  }
  function logCard(ok) {
    var log = store(LOG), t = today(), e = log[t] || (log[t] = {}), c = e.c || (e.c = {}), me = device(), n = c[me] || (c[me] = [0, 0]);
    n[ok ? 0 : 1]++; save(LOG, log);
  }
  window.prepLog = { store: store, save: save, today: today, inside: inside, card: logCard, esc: esc, LOG: LOG };

  /* one topic was saved under a longer key before 2026-12-25 */
  (function () {
    var s = store('lh-check:roadmap'), to = 'ml:model-routing-and-cascades', moved = false;
    for (var k in s) if (k.indexOf(to + '-') === 0) { s[to] = 1; delete s[k]; moved = true }
    if (moved) save('lh-check:roadmap', s);
  })();

  /* theme */
  var tt = document.querySelector('.theme-toggle');
  function themeLabel() {
    var dark = (document.documentElement.getAttribute('data-theme') || 'dark') === 'dark';
    if (tt) tt.lastChild.textContent = dark ? ' Light mode' : ' Dark mode';
  }
  if (tt) {
    themeLabel();
    tt.addEventListener('click', function () {
      var next = (document.documentElement.getAttribute('data-theme') || 'dark') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('prep-theme', next) } catch (e) { /* storage unavailable */ }
      themeLabel();
    });
  }

  /* sidebar tree */
  var slot = document.getElementById('tree'), order = ['core', 'course', 'practice', 'whitebox'];
  function done(tree, key) { return !!store(tree.store)[key] }
  function counts(tree) {
    var st = store(tree.store), t = 0, d = 0;
    tree.groups.forEach(function (g) { g.items.forEach(function (i) { t++; if (st[i[0]]) d++ }) });
    return [d, t];
  }
  function drawTree(name) {
    var tree = H.trees[name];
    if (!slot || !tree) return;
    var part = null, h = '<div class="treetabs" role="group" aria-label="Contents">' + order.filter(function (n) { return H.trees[n] }).map(function (n) {
      return '<button type="button" data-tree="' + n + '" aria-pressed="' + (n === name) + '">' + esc(H.trees[n].tab) + '</button>'
    }).join('') + '</div>' +
      '<div class="sb-progress"><span class="ring" data-overall="' + name + '"><i></i></span><span class="t"><b>' + esc(tree.title) +
      '</b><span data-overall-t="' + name + '"></span></span></div>';
    tree.groups.forEach(function (g) {
      if (g.part && g.part !== part) { part = g.part; h += '<p class="navlab">' + esc(part) + '</p>' }
      var open = g.items.some(function (i) { return i[2] === here });
      h += '<details class="cg"' + (open ? ' open' : '') + '><summary><span class="n">' + g.n + '</span>' + esc(g.label) +
        '<span class="cnt" data-g="' + esc(g.id) + '"></span></summary><div class="cg-bar" data-gbar="' + esc(g.id) + '"><i></i></div>' +
        g.items.map(function (i) {
          return '<a class="tp' + (i[2] === here ? ' on" aria-current="page' : '') + '" href="' + up + esc(i[2]) + '"><span class="st" data-tst="' +
            esc(i[0]) + '"></span>' + esc(i[1]) + '</a>'
        }).join('') + '</details>';
    });
    slot.innerHTML = h;
    all('[data-tree]', slot).forEach(function (b) { b.addEventListener('click', function () { drawTree(b.getAttribute('data-tree')); refresh() }) });
    var on = slot.querySelector('.tp.on'), rail = slot.closest('.rail');
    if (on && rail) rail.scrollTop = Math.max(0, on.offsetTop - rail.clientHeight / 2);
  }
  drawTree(body.getAttribute('data-tree') || 'core');

  /* progress shown anywhere on the page */
  function refresh() {
    Object.keys(H.trees).forEach(function (name) {
      var tree = H.trees[name], st = store(tree.store), c = counts(tree), next = null;
      tree.groups.forEach(function (g) {
        var d = 0;
        g.items.forEach(function (i) {
          if (st[i[0]]) d++; else if (!next) next = [i, g];
          all('[data-tst="' + i[0] + '"]').forEach(function (el) { el.classList.toggle('done', !!st[i[0]]) });
        });
        all('[data-g="' + g.id + '"]').forEach(function (el) {
          el.textContent = d + '/' + g.items.length; el.classList.toggle('full', d === g.items.length)
        });
        all('[data-gbar="' + g.id + '"]').forEach(function (el) { el.style.setProperty('--p', 100 * d / g.items.length) });
      });
      var pct = c[1] ? Math.round(100 * c[0] / c[1]) : 0;
      all('[data-overall="' + name + '"]').forEach(function (el) {
        el.style.setProperty('--p', pct); var i = el.querySelector('i'); if (i && el.classList.contains('ring')) i.textContent = pct + '%'
      });
      all('[data-overall-t="' + name + '"]').forEach(function (el) { el.textContent = c[0] + ' of ' + c[1] + ' ' + tree.unit });
      all('[data-overall-n="' + name + '"]').forEach(function (el) { el.textContent = c[0] });
      all('[data-continue="' + name + '"]').forEach(function (a) {
        var t = a.querySelector('[data-ct]'), g = a.querySelector('[data-cg]');
        if (next) { a.href = up + next[0][2]; if (t) t.textContent = next[0][1]; if (g) g.textContent = next[1].label }
        else if (t) t.textContent = 'All done. Time for mocks.';
      });
    });
    all('.check-progress[data-scope]').forEach(function (el) {
      var sc = document.getElementById(el.getAttribute('data-scope')); if (!sc) return;
      var b = sc.querySelectorAll('input.check').length, d = sc.querySelectorAll('input.check:checked').length;
      el.textContent = d + '/' + b; el.style.setProperty('--p', b ? 100 * d / b : 0); el.classList.toggle('all-done', b > 0 && d === b);
    });
    all('[data-count]').forEach(function (el) {
      var p = el.getAttribute('data-count').split('|'), n = 0, s = store(p[0]);
      for (var k in s) if (!p[1] || k.indexOf(p[1]) === 0) n++;
      el.textContent = n;
    });
  }

  /* checkboxes. data-links lists other places the same page is tracked: "store::key" separated by spaces. */
  all('input.check[data-key]').forEach(function (box) {
    var sk = box.getAttribute('data-store') || body.getAttribute('data-store'), key = box.getAttribute('data-key');
    if (!sk) return;
    var row = box.closest('.row');
    function paint() { if (row) row.classList.toggle('done', box.checked) }
    function about() { /* what to call this tick in the log, and the page to link it to */
      var a = row && (row.querySelector('.row-t a') || row.querySelector('a[href]')), h1 = document.querySelector('.lesson-hero h1'), href = a && a.getAttribute('href');
      var page = here || location.pathname.split('/').pop() || 'app.html';
      var label = row ? (box.getAttribute('aria-label') || '').replace(/^[a-z]+: /i, '') : h1 && h1.textContent;
      if ((!label || label === key) && a) label = a.textContent;
      return [(label || key).trim().slice(0, 160), inside(href) || page];
    }
    box.checked = !!store(sk)[key]; paint();
    box.addEventListener('change', function () {
      var targets = [[sk, key]].concat((box.getAttribute('data-links') || '').split(' ').filter(Boolean).map(function (l) { return l.split('::') }));
      targets.forEach(function (t) { var s = store(t[0]); if (box.checked) s[t[1]] = 1; else delete s[t[1]]; save(t[0], s) });
      all('input.check[data-key="' + key + '"]').forEach(function (o) {
        if (o !== box) { o.checked = box.checked; var r = o.closest('.row'); if (r) r.classList.toggle('done', o.checked) }
      });
      var ids = targets.map(function (t) { return t[0] + '::' + t[1] });
      if (box.checked) { var what = about(); logDone(ids, what[0], what[1]) } else logUndone();
      paint(); refresh();
    });
  });
  refresh(); window.prepRefresh = refresh;

  /* filter boxes */
  all('input.filter[data-filter]').forEach(function (inp) {
    inp.addEventListener('input', function () {
      var q = inp.value.trim().toLowerCase();
      all(inp.getAttribute('data-filter')).forEach(function (el) { el.style.display = !q || el.textContent.toLowerCase().indexOf(q) > -1 ? '' : 'none' });
      all('details.chap').forEach(function (d) { if (q) d.open = true });
    });
  });

  /* step-through figures: without JavaScript every step is visible */
  all('.stepper').forEach(function (fig) {
    var steps = JSON.parse(fig.getAttribute('data-steps')), i = 0;
    var text = fig.querySelector('.bar p'), n = fig.querySelector('.ctl span'), back = fig.querySelector('.back'), fwd = fig.querySelector('.fwd');
    var every = fig.querySelector('.every'), reads = fig.querySelector('.reads'), vals = reads && JSON.parse(reads.getAttribute('data-reads'));
    fig.classList.add('js');
    if (every) every.addEventListener('click', function () {
      var on = fig.classList.toggle('whole');
      every.textContent = on ? 'Step through' : 'Show all'; every.setAttribute('aria-pressed', on);
    });
    function show() {
      fig.classList.remove('whole'); if (every) every.textContent = 'Show all';
      if (vals) all('b', reads).forEach(function (el, k) {
        var v = vals[i][k] || '\u2013';
        el.classList.toggle('new', i > 0 && v !== (vals[i - 1][k] || '\u2013')); el.textContent = v;
      });
      text.textContent = steps[i]; n.textContent = (i + 1) + '/' + steps.length;
      fig.classList.toggle('end', i === steps.length - 1);
      back.disabled = i === 0; fwd.disabled = i === steps.length - 1;
      all('[data-step]', fig).forEach(function (el) {
        var s = +el.getAttribute('data-step'); el.classList.toggle('later', s > i); el.classList.toggle('past', s < i)
      });
      var box = fig.querySelector('.scroll'), now = fig.querySelector('[data-step="' + i + '"]');
      if (box && now && box.scrollWidth > box.clientWidth + 2) {
        var a = now.getBoundingClientRect(), b = box.getBoundingClientRect();
        if (a.right > b.right - 12) box.scrollLeft += a.right - b.right + 40;
        else if (a.left < b.left + 12) box.scrollLeft -= b.left - a.left + 40;
      }
    }
    back.addEventListener('click', function () { if (i) { i--; show() } });
    fwd.addEventListener('click', function () { if (i < steps.length - 1) { i++; show() } });
    show();
  });

  /* scenario tabs and sliders swap whole figures */
  all('.scen').forEach(function (fig) {
    var panes = all('.scen-pane', fig), labels = JSON.parse(fig.getAttribute('data-labels'));
    var tabs = all('.scentabs button', fig), range = fig.querySelector('input[type=range]'), out = fig.querySelector('output');
    fig.classList.add('js');
    function pick(k) {
      panes.forEach(function (p, i) { p.hidden = i !== k });
      tabs.forEach(function (t, i) { t.setAttribute('aria-pressed', i === k) });
      if (out) out.textContent = labels[k];
      if (range) range.setAttribute('aria-valuetext', labels[k]);
    }
    tabs.forEach(function (t, i) { t.addEventListener('click', function () { pick(i) }) });
    if (range) range.addEventListener('input', function () { pick(+range.value) });
    pick(+fig.getAttribute('data-start'));
  });

  /* charts: a crosshair reads every line at the pointer or the arrow keys */
  all('[data-plot]').forEach(function (fig) {
    var d = JSON.parse(fig.getAttribute('data-plot')), svg = fig.querySelector('svg'), NS = 'http://www.w3.org/2000/svg';
    var xs = []; d.s.forEach(function (s) { s.p.forEach(function (p) { if (xs.indexOf(p[0]) < 0) xs.push(p[0]) }) });
    xs.sort(function (a, b) { return a - b });
    var f = d.log ? Math.log10 : Number, at = -1;
    function px(x) { return d.l + (f(x) - f(d.min)) / (f(d.max) - f(d.min)) * d.w }
    function num(v) { return Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : String(+v.toPrecision(3)) }
    function read(s, x) {
      for (var i = 0; i < s.p.length; i++) if (s.p[i][0] === x) return s.p[i][1];
      for (i = 1; i < s.p.length; i++) if (s.p[i - 1][0] < x && x < s.p[i][0]) {
        var a = s.p[i - 1], b = s.p[i]; return a[1] + (b[1] - a[1]) * (f(x) - f(a[0])) / (f(b[0]) - f(a[0]));
      }
      return null;
    }
    var line = document.createElementNS(NS, 'line'); line.setAttribute('class', 'pcross');
    line.setAttribute('y1', d.t); line.setAttribute('y2', d.t + d.h); line.style.display = 'none'; svg.appendChild(line);
    var tip = document.createElement('div'); tip.className = 'ptip'; tip.hidden = true; tip.setAttribute('aria-live', 'polite'); fig.appendChild(tip);
    svg.setAttribute('tabindex', '0');
    function show(i) {
      at = Math.max(0, Math.min(xs.length - 1, i)); var x = xs[at], X = px(x);
      line.setAttribute('x1', X); line.setAttribute('x2', X); line.style.display = '';
      tip.innerHTML = '<b>' + esc(d.x) + ' ' + num(x) + '</b>' + d.s.map(function (s) {
        var v = read(s, x); return v === null ? '' : '<span><i class="s' + s.k + '"></i>' + esc(s.n) + ' <em>' + num(v) + '</em></span>'
      }).join('');
      tip.hidden = false;
      var r = svg.getBoundingClientRect(), g = fig.getBoundingClientRect(), k = r.width / svg.viewBox.baseVal.width;
      var left = r.left - g.left + X * k + 12; if (left + tip.offsetWidth > g.width - 8) left -= tip.offsetWidth + 24;
      tip.style.left = Math.max(4, left) + 'px'; tip.style.top = (r.top - g.top + d.t * k) + 'px';
    }
    function hide() { line.style.display = 'none'; tip.hidden = true }
    svg.addEventListener('pointermove', function (e) {
      var r = svg.getBoundingClientRect(), X = (e.clientX - r.left) / r.width * svg.viewBox.baseVal.width;
      if (X < d.l - 8 || X > d.l + d.w + 8) return hide();
      var best = 0; xs.forEach(function (x, i) { if (Math.abs(px(x) - X) < Math.abs(px(xs[best]) - X)) best = i }); show(best);
    });
    svg.addEventListener('pointerleave', hide); svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1) } else if (e.key === 'ArrowLeft') { e.preventDefault(); show(at < 0 ? 0 : at - 1) }
    });
  });

  /* diagrams open full size */
  all('figure.diagram').forEach(function (fig) {
    var svg = fig.querySelector('svg'), box = fig.querySelector('.scroll');
    if (!svg || !box || !window.HTMLDialogElement) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'zoom'; b.setAttribute('aria-label', 'Open diagram full screen');
    b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>';
    fig.appendChild(b);
    function show() {
      var d = document.createElement('dialog'), v = svg.viewBox.baseVal;
      d.className = 'lightbox';
      d.innerHTML = '<div class="in"><div></div></div><form method="dialog"><button class="btn small">Close</button></form>';
      var room = Math.min(innerWidth * 0.96 - 60, (innerHeight * 0.94 - 90) * v.width / v.height);
      d.querySelector('.in>div').style.width = Math.max(Math.min(room, v.width * 1.6), v.width * 0.9) + 'px';
      // Moved, not copied: the drawing's own styles are tied to its id.
      var home = document.createComment(''); svg.replaceWith(home); d.querySelector('.in>div').appendChild(svg);
      document.body.appendChild(d); d.showModal();
      d.addEventListener('click', function (e) { if (e.target === d) d.close() });
      d.addEventListener('close', function () { home.replaceWith(svg); d.remove(); b.focus() });
    }
    b.addEventListener('click', show); box.addEventListener('click', show);
  });

  /* copy buttons */
  all('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      function said(t) { b.textContent = t; setTimeout(function () { b.textContent = 'Copy' }, 1600) }
      function select() {
        var r = document.createRange(); r.selectNodeContents(b.previousElementSibling);
        var s = getSelection(); s.removeAllRanges(); s.addRange(r);
        var ok = false; try { ok = document.execCommand('copy') } catch (e) { /* not allowed here */ }
        said(ok ? 'Copied' : 'Press \u2318C');
      }
      if (navigator.clipboard) navigator.clipboard.writeText(b.getAttribute('data-copy')).then(function () { said('Copied') }, select);
      else select();
    });
  });

  /* spoken-answer timer */
  all('.say').forEach(function (say) {
    var btn = say.querySelector('.say-start'), out = say.querySelector('.say-time'), total = +say.getAttribute('data-seconds'), left, t;
    if (!btn) return;
    var first = btn.textContent;
    function paint() { out.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') }
    btn.addEventListener('click', function () {
      if (t) { clearInterval(t); t = null; btn.textContent = first; left = total; paint(); return }
      left = total; paint(); btn.textContent = 'Stop';
      t = setInterval(function () {
        left--; paint();
        if (left <= 0) { clearInterval(t); t = null; btn.textContent = first; var d = say.querySelector('details'); if (d) d.open = true }
      }, 1000);
    });
  });

  /* contents rail follows the scroll position */
  var toc = all('.toc a[href^="#"]');
  if (toc.length && 'IntersectionObserver' in window) {
    var targets = toc.map(function (a) { return document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))) });
    var spy = function () {
      var cur = 0; targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top < 140) cur = i });
      toc.forEach(function (a, i) { a.classList.toggle('on', i === cur) });
    };
    var tick = false;
    addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; spy() }) } }, { passive: true });
    spy();
  }

  /* a link to #chapter opens that chapter */
  function openHash() {
    var el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el && el.tagName === 'DETAILS') { el.open = true; el.scrollIntoView() }
  }
  addEventListener('hashchange', openHash); openHash();

  /* search */
  var dlg = document.querySelector('.sdlg');
  if (!dlg) return;
  var inp = dlg.querySelector('input'), res = dlg.querySelector('.sres'), sel = 0, hits = [], last = null;
  function open() { last = document.activeElement; dlg.classList.add('open'); inp.value = ''; render(''); inp.focus() }
  function close() { dlg.classList.remove('open'); if (last) last.focus() }
  function render(q) {
    q = q.trim().toLowerCase(); sel = 0;
    var words = q.split(/\s+/).filter(Boolean), scored = [];
    if (!words.length) hits = H.index.slice(0, 8);
    else {
      H.index.forEach(function (e, i) {
        var l = e[1].toLowerCase();
        for (var w = 0; w < words.length; w++) if (l.indexOf(words[w]) < 0) return;
        scored.push([(l === q ? 0 : l.indexOf(q) === 0 ? 1 : l.indexOf(q) > -1 ? 2 : 3) * 1e6 + (e[3] || 0) * 1e5 + i, e]);
      });
      hits = scored.sort(function (a, b) { return a[0] - b[0] }).slice(0, 14).map(function (s) { return s[1] });
    }
    res.innerHTML = hits.length ? hits.map(function (h, i) {
      return '<li' + (i === sel ? ' class="sel"' : '') + '><a href="' + up + esc(h[2]) + '"><span class="k">' + esc(h[0]) + '</span><span>' + esc(h[1]) + '</span></a></li>'
    }).join('') : '<li class="empty">Nothing matches. Try one word, such as a topic or a problem name.</li>';
  }
  function move() { all('li', res).forEach(function (li, i) { li.classList.toggle('sel', i === sel); if (i === sel) li.scrollIntoView({ block: 'nearest' }) }) }
  inp.addEventListener('input', function () { render(inp.value) });
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, hits.length - 1); move() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); move() }
    else if (e.key === 'Enter' && hits[sel]) location.href = up + hits[sel][2];
    else if (e.key === 'Escape') close();
  });
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('a')) close() });
  all('.searchbtn').forEach(function (b) { b.addEventListener('click', open) });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); open() }
    else if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); open() }
  });
})();
