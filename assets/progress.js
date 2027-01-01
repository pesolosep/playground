/* The week strip on the Overview, and progress.html: calendar, day list, totals and backup.
   Reads the study log written by app.js (window.prepLog). */
(function () {
  var P = window.prepLog, H = window.HUB || { trees: {} };
  if (!P) return;
  var WEEKS = 16, MAX = 1.5e6, KEEP = 3;
  var HIDE = { 'lh-before-load': 1, 'lh-before-undo': 1, 'lh-backup-at': 1, 'lh-device': 1 };
  function $(id) { return document.getElementById(id) }
  function pad(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]) }
  function monday(d) { return pad(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -((d.getDay() + 6) % 7)) }
  function long(d) { return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) }
  function plural(n, w) { return n.toLocaleString('en-US') + ' ' + w + (n === 1 ? '' : 's') }
  function kind(id) {
    if (/^lh-check:(roadmap|course|guides)::/.test(id)) return 'lesson';
    if (/^lh-check:(dsa|companies|builds|leetcode)::/.test(id)) return 'problem';
    if (/^lh-check:whitebox::/.test(id)) return 'list';
    if (/^lh-check:agents::lec/.test(id)) return 'video';
    return 'step';
  }

  /* one day: {n: things finished, by: {lesson: 2, ...}, known, missed, cards, level} */
  function sum(e) {
    var r = { n: 0, by: { lesson: 0, problem: 0, list: 0, video: 0, step: 0 }, known: 0, missed: 0 };
    if (e) {
      for (var k in e.d || {}) { r.n++; r.by[kind(k)]++ }
      for (var c in e.c || {}) { r.known += e.c[c][0]; r.missed += e.c[c][1] }
    }
    r.cards = r.known + r.missed;
    var a = r.n + Math.ceil(r.cards / 20);
    r.level = a === 0 ? 0 : a < 3 ? 1 : a < 6 ? 2 : a < 10 ? 3 : 4;
    return r;
  }
  function add(a, b) { a.n += b.n; a.cards += b.cards; for (var k in b.by) a.by[k] += b.by[k]; if (b.level) a.days++; return a }
  function span(log, from, days) {
    var t = { n: 0, cards: 0, days: 0, by: { lesson: 0, problem: 0, list: 0, video: 0, step: 0 } };
    for (var i = 0; i < days; i++) add(t, sum(log[P.today(pad(from, i))]));
    return t;
  }
  function words(r) {
    var out = ['lesson', 'problem', 'list', 'video', 'step'].filter(function (k) { return r.by[k] }).map(function (k) { return plural(r.by[k], k) });
    if (r.cards) out.push(plural(r.cards, 'flashcard'));
    return out.length ? out.join(', ') : 'nothing yet';
  }
  var log = P.store(P.LOG), now = new Date(), t0 = P.today(now);

  /* ---- Overview: this week */
  var strip = $('week');
  if (strip) {
    var m0 = monday(now), w = span(log, m0, 7), h = '';
    for (var i = 0; i < 7; i++) {
      var d = pad(m0, i), key = P.today(d), s = sum(log[key]);
      h += '<span class="wd' + (key === t0 ? ' now' : '') + (key > t0 ? ' later' : '') + '"><i class="lv' + s.level + '">' + (s.n || (s.cards ? '<em></em>' : '')) + '</i>' +
        d.toLocaleDateString('en-GB', { weekday: 'short' }) + '</span>';
    }
    strip.querySelector('.wds').innerHTML = h;
    strip.querySelector('.wsum').textContent = words(w).replace(/^./, function (c) { return c.toUpperCase() });
  }
  if (!$('cal')) return;

  /* ---- calendar */
  var start = pad(monday(now), -7 * (WEEKS - 1)), pickd = t0;
  function drawCal() {
    var h = '<span></span>', lastMonth = -1;
    for (var w = 0; w < WEEKS; w++) {
      var first = pad(start, 7 * w), mo = first.getMonth(), show = mo !== lastMonth && w < WEEKS - 1;
      h += '<span class="mo">' + (show ? first.toLocaleDateString('en-GB', { month: 'short' }) : '') + '</span>'; if (show) lastMonth = mo;
    }
    for (var r = 0; r < 7; r++) {
      h += '<span class="dw">' + (r % 2 ? '' : pad(start, r).toLocaleDateString('en-GB', { weekday: 'short' })) + '</span>';
      for (w = 0; w < WEEKS; w++) {
        var d = pad(start, 7 * w + r), key = P.today(d);
        if (key > t0) { h += '<span></span>'; continue }
        var s = sum(log[key]), text = long(d) + ': ' + words(s);
        h += '<button type="button" class="lv' + s.level + (key === t0 ? ' now' : '') + '" data-day="' + key + '" title="' + P.esc(text) + '" aria-label="' + P.esc(text) +
          '" aria-pressed="' + (key === pickd) + '" tabindex="' + (key === pickd ? 0 : -1) + '"></button>';
      }
    }
    $('cal').innerHTML = h;
  }
  function drawDay() {
    var d = parse(pickd), e = log[pickd] || {}, s = sum(e);
    $('dayname').textContent = (pickd === t0 ? 'Today, ' : '') + long(d);
    var rows = Object.keys(e.d || {}).map(function (id) {
      var v = e.d[id], page = P.inside(v[1]);
      return '<li class="row"><span class="row-t">' + (page ? '<a href="' + P.esc(page) + '">' + P.esc(v[0]) + '</a>' : P.esc(v[0])) + '</span><span class="end"><span class="chip">' + kind(id) + '</span></span></li>';
    });
    if (s.cards) rows.push('<li class="row"><span class="row-t"><a href="cards.html">' + plural(s.cards, 'flashcard') + '</a></span><span class="end"><span class="row-meta">' + s.known + ' known, ' + s.missed + ' missed</span></span></li>');
    $('daylist').innerHTML = rows.length ? rows.join('') : '<li class="empty">' + (pickd === t0 ? 'Nothing finished yet today. Tick a lesson or go through some flashcards, and it shows up here.' : 'Nothing was ticked on this day.') + '</li>';
    $('prevday').disabled = pickd <= P.today(start); $('nextday').disabled = pickd >= t0;
  }
  function choose(key, focus) {
    if (key > t0 || key < P.today(start)) return;
    pickd = key; drawCal(); drawDay();
    if (focus) $('cal').querySelector('[data-day="' + key + '"]').focus();
  }
  $('cal').addEventListener('click', function (e) { var b = e.target.closest('[data-day]'); if (b) choose(b.getAttribute('data-day'), true) });
  $('cal').addEventListener('keydown', function (e) {
    var step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
    if (step) { e.preventDefault(); choose(P.today(pad(parse(pickd), step)), true) }
  });
  $('prevday').addEventListener('click', function () { choose(P.today(pad(parse(pickd), -1))) });
  $('nextday').addEventListener('click', function () { choose(P.today(pad(parse(pickd), 1))) });

  /* ---- this week, last 30 days, and totals per part */
  function drawTotals() {
    var week = span(log, monday(now), 7), month = span(log, pad(now, -29), 30), so = (now.getDay() + 6) % 7 + 1;
    [['t-lessons', week.by.lesson, 'lesson'], ['t-problems', week.by.problem, 'problem'], ['t-cards', week.cards, 'flashcard']].forEach(function (x) {
      $(x[0]).textContent = x[1]; $(x[0]).nextElementSibling.textContent = x[2] + (x[1] === 1 ? '' : 's');
    });
    $('t-days').textContent = week.days; $('t-of').textContent = so;
    $('m-sum').textContent = 'Last 30 days: ' + words(month) + (month.days ? ', on ' + plural(month.days, 'day') : '') + '.';
    var recent = {}, from = P.today(monday(now));
    for (var day in log) if (day >= from) for (var id in log[day].d || {}) [id].concat(log[day].d[id].slice(2)).forEach(function (o) { recent[o] = 1 });
    Array.prototype.forEach.call(document.querySelectorAll('[data-part]'), function (el) {
      var p = el.getAttribute('data-part').split('|'), total = +p[2], st = P.store(p[0]), n = 0, k;
      if (p[0] === 'lh-cards') { for (k in st) if (st[k] > 0) n++ }
      else if (H.trees[p[1]]) H.trees[p[1]].groups.forEach(function (g) { g.items.forEach(function (i) { if (st[i[0]]) n++ }) });
      else for (k in st) if (k.indexOf(p[1]) === 0) n++;
      var fresh = Object.keys(recent).filter(function (o) { return o.indexOf(p[0] + '::' + (H.trees[p[1]] ? '' : p[1])) === 0 }).length;
      n = Math.min(n, total);
      el.querySelector('[data-n]').textContent = n.toLocaleString('en-US') + ' of ' + total.toLocaleString('en-US');
      el.querySelector('[data-new]').textContent = fresh ? '+' + fresh + ' this week' : '';
      el.querySelector('i').style.width = (total ? 100 * n / total : 0) + '%';
    });
    var dated = {}, old = 0;
    for (day in log) for (id in log[day].d || {}) [id].concat(log[day].d[id].slice(2)).forEach(function (o) { dated[o] = 1 });
    ours().forEach(function (key) { if (key.indexOf('lh-check:') === 0) for (var k in P.store(key)) if (!dated[key + '::' + k]) old++ });
    $('undated').hidden = !old;
    $('undated').textContent = plural(old, 'older tick') + ' from before the calendar existed ' + (old === 1 ? 'counts' : 'count') + ' in the totals, without a date.';
  }

  /* ---- backup */
  function ours() {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^lh-[a-z]+(:[a-z-]+)?$/.test(k) && !HIDE[k]) out.push(k) }
    return out.sort();
  }
  function snapshot() {
    var data = {}; ours().forEach(function (k) { data[k] = P.store(k) });
    return { app: 'faishal-prep', version: 1, saved: new Date().toISOString(), data: data };
  }
  function fileName(ext) { return 'study-progress-' + P.today() + ext }
  function markSaved() { try { localStorage.setItem('lh-backup-at', new Date().toISOString()) } catch (e) { /* storage unavailable */ } lastSaved() }
  function lastSaved() {
    var at = null; try { at = localStorage.getItem('lh-backup-at') } catch (e) { /* storage unavailable */ }
    $('lastsaved').textContent = at && !isNaN(new Date(at)) ? 'Last backup from this browser: ' + new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : 'You have not saved a backup from this browser yet.';
  }
  $('save').addEventListener('click', function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot())], { type: 'application/json' }));
    a.download = fileName('.json'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href) }, 4000);
    markSaved(); say('Backup saved to your downloads as ' + a.download + '.');
  });
  /* browsers share .txt files but often refuse .json ones */
  function shareFile() { return new File([JSON.stringify(snapshot())], fileName('.txt'), { type: 'text/plain' }) }
  try { if (navigator.canShare && navigator.canShare({ files: [shareFile()] })) $('share').hidden = false } catch (e) { /* sharing unavailable */ }
  $('share').addEventListener('click', function () {
    navigator.share({ files: [shareFile()], title: 'Study progress' }).then(function () { markSaved(); say('Sent. Open Progress on the other device and choose “Load a backup”.') }, function (e) { if (e.name !== 'AbortError') say('This browser could not send the file. Use “Save a backup” instead.') });
  });

  /* Only known shapes get in: a backup is a file, and files can be edited or mixed up. */
  function clean(raw) {
    if (!raw || raw.app !== 'faishal-prep' || raw.version !== 1 || typeof raw.data !== 'object' || !raw.data) return null;
    var out = {}, last = P.today(pad(new Date(), 1));
    function day(s) { return /^\d{4}-\d\d-\d\d$/.test(s) && s >= '2025-01-01' && s <= last && P.today(parse(s)) === s }
    function each(o, f) { if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach(function (k) { if (k.length < 300 && k !== '__proto__') f(k, o[k]) }) }
    each(raw.data, function (key, v) {
      if (!/^lh-[a-z]+(:[a-z-]+)?$/.test(key) || HIDE[key]) return;
      var o = {};
      if (key.indexOf('lh-check:') === 0) each(v, function (k, x) { if (x) o[k] = 1 });
      else if (key === 'lh-cards') each(v, function (k, x) { if (Number.isInteger(x) && x >= -1 && x < 1e5) o[k] = x });
      else if (key === P.LOG) each(v, function (k, e) {
        if (!day(k) || !e) return;
        var r = {}; each(e.d, function (id, x) { if (Array.isArray(x) && x.length > 1 && x.every(function (y) { return typeof y === 'string' && y.length < 300 })) (r.d || (r.d = {}))[id] = x });
        each(e.c, function (dev, x) { if (Array.isArray(x) && x.length === 2 && x.every(function (y) { return Number.isInteger(y) && y >= 0 && y < 1e5 })) (r.c || (r.c = {}))[dev] = x });
        if (r.d || r.c) o[k] = r;
      }); else return;
      out[key] = o;
    });
    return Object.keys(out).length ? out : null;
  }
  function ticks(data) { var n = 0; for (var k in data) if (k.indexOf('lh-check:') === 0) n += Object.keys(data[k]).length; return n }
  function fresh(data) { var n = 0; for (var k in data) if (k.indexOf('lh-check:') === 0) { var s = P.store(k); for (var i in data[k]) if (!s[i]) n++ } return n }
  /* merge and restore say whether everything fitted */
  function merge(data) {
    var ok = true;
    for (var key in data) {
      var s = P.store(key), v = data[key], k;
      if (key === P.LOG) {
        for (k in v) {
          var a = s[k] || (s[k] = {}), b = v[k], x;
          for (x in b.d || {}) (a.d || (a.d = {}))[x] = (a.d || {})[x] || b.d[x];
          for (x in b.c || {}) { a.c = a.c || {}; var c = a.c[x] || [0, 0]; a.c[x] = [Math.max(c[0], b.c[x][0]), Math.max(c[1], b.c[x][1])] }
        }
        var seen = {}; /* the same lesson ticked on two devices keeps its first day */
        Object.keys(s).sort().forEach(function (d) { for (var x in s[d].d || {}) { if (seen[x]) delete s[d].d[x]; seen[x] = 1 } });
      } else for (k in v) if (!(k in s)) s[k] = v[k];
      ok = P.save(key, s) && ok;
    }
    return ok;
  }
  function wipe() { ours().forEach(function (k) { localStorage.removeItem(k) }) }
  function restore(data) { var ok = true; wipe(); for (var k in data) ok = P.save(k, data[k]) && ok; return ok }
  function say(t) { $('msg').textContent = t }
  var pending = null;
  $('load').addEventListener('click', function () { $('file').value = ''; $('file').click() });
  $('file').addEventListener('change', function () {
    var f = $('file').files[0]; if (!f) return;
    $('confirm').hidden = true; pending = null; $('file').value = ''; /* so the same file can be chosen again */
    if (f.size > MAX) return say('That file is too big to be a study backup.');
    var rd = new FileReader();
    rd.onerror = function () { say('The file could not be read. Try again.') };
    rd.onload = function () {
      var raw = null; try { raw = JSON.parse(rd.result) } catch (e) { /* handled below */ }
      var data = clean(raw); if (!data) return say('That is not a study backup. Choose a file named study-progress, saved from this page.');
      pending = data; say('');
      var when = new Date(raw.saved), n = fresh(data);
      $('found').textContent = 'This backup' + (isNaN(when) ? '' : ' from ' + when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })) + ' has ' + plural(ticks(data), 'tick') + '. ' + (n ? n.toLocaleString('en-US') + ' of them ' + (n === 1 ? 'is' : 'are') + ' new here.' : 'You already have all of them here.');
      $('confirm').hidden = false; $('doadd').focus();
    };
    rd.readAsText(f);
  });
  /* Up to KEEP earlier copies, newest last. Undo and redo both keep a copy of what they replace. */
  function copies() { var c = P.store('lh-before-load'); return Array.isArray(c) ? c : [] }
  function keep(list) { return list.length ? P.save('lh-before-load', list.slice(-KEEP)) : (localStorage.removeItem('lh-before-load'), true) }
  function put(data) { if (data) return restore(data); wipe(); return true }
  function apply(f, text) {
    if (!pending) return;
    var was = copies(), now = snapshot();
    if (!keep(was.concat(now))) return say('There is no room to keep a copy of your current progress, so nothing was changed.');
    if (!f(pending)) { put(clean(now)); keep(was); redraw(); return say('This backup does not fit in the browser’s storage, so nothing was changed.') }
    localStorage.removeItem('lh-before-undo'); pending = null; $('confirm').hidden = true; redraw(); say(text);
  }
  $('doadd').addEventListener('click', function () { apply(merge, 'Added. Your progress here now includes the backup.') });
  $('doreplace').addEventListener('click', function () { apply(restore, 'Replaced. This browser now has exactly what was in the backup.') });
  $('docancel').addEventListener('click', function () { pending = null; $('confirm').hidden = true; say('Nothing was changed.') });
  $('undo').addEventListener('click', function () {
    var was = copies(), raw = was.pop();
    if (!raw || raw.app !== 'faishal-prep') return say('The earlier copy could not be read, so nothing was changed.');
    if (!P.save('lh-before-undo', snapshot())) return say('There is no room to keep a copy of your current progress, so nothing was changed.');
    put(clean(raw)); keep(was); redraw(); say('Undone. Your progress is back to how it was before that load. “Redo” brings back the load and anything you ticked after it.');
  });
  $('redo').addEventListener('click', function () {
    var raw = P.store('lh-before-undo'); if (raw.app !== 'faishal-prep') return say('The copy could not be read, so nothing was changed.');
    if (!keep(copies().concat(snapshot()))) return say('There is no room to keep a copy of your current progress, so nothing was changed.');
    put(clean(raw)); localStorage.removeItem('lh-before-undo'); redraw(); say('Done. The load is back, with anything you ticked after it.');
  });
  function redraw() {
    log = P.store(P.LOG); drawCal(); drawDay(); drawTotals(); lastSaved();
    $('undo').hidden = !copies().length; $('redo').hidden = !P.store('lh-before-undo').app; if (window.prepRefresh) window.prepRefresh();
  }
  redraw();
})();
