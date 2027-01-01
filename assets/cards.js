(function () {
  var D = window.HUB_DECKS || [], KEY = 'lh-cards';
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch (e) { return {} } }
  var box = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(box)) } catch (e) { /* storage unavailable */ } }
  function $(id) { return document.getElementById(id) }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
  function mix(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t } return a }
  var every = [].concat.apply([], D.map(function (d) { return d.cards }));
  function weak() { return every.filter(function (c) { return box[c.i] === -1 }) }
  function known(cs) { return cs.filter(function (c) { return box[c.i] > 0 }).length }

  var queue = [], at = 0, flipped = false, name = '', missed = [];
  function pick() {
    $('study').hidden = true; $('pick').hidden = false;
    var w = weak().length;
    $('modes').innerHTML = '<button class="btn" data-mode="mix">20 random cards</button> <button class="btn ghost" data-mode="weak"' + (w ? '' : ' disabled') + '>Cards you missed (' + w + ')</button>';
    var part = null, h = '';
    D.forEach(function (d, i) {
      if (d.part !== part) { if (part !== null) h += '</div>'; part = d.part; h += '<h2>' + esc(part) + '</h2><div class="fdecks">' }
      h += '<button class="fdeck" data-deck="' + i + '">' + esc(d.title) + '<small>' + d.cards.length + ' cards, ' + known(d.cards) + ' known</small></button>';
    });
    $('decks').innerHTML = h + '</div>';
    $('known').textContent = known(every);
  }
  function start(cards, label) {
    queue = cards; at = 0; missed = []; name = label;
    $('pick').hidden = true; $('study').hidden = false; $('fdone').hidden = true; $('fcard').hidden = $('facts').hidden = false;
    $('fname').textContent = name; show(); $('fcard').focus(); scrollTo(0, 0);
  }
  function show() {
    if (at >= queue.length) {
      $('fcard').hidden = $('facts').hidden = true; $('fdone').hidden = false; $('fcount').textContent = '';
      $('fsum').textContent = missed.length ? 'You missed ' + missed.length + ' of ' + queue.length + '.' : 'You knew all ' + queue.length + '.';
      $('fagain2').hidden = !missed.length; return;
    }
    var c = queue[at]; flipped = false;
    $('front').innerHTML = c.q; $('front').hidden = false; $('back').hidden = true;
    $('back').innerHTML = c.a + (c.u ? '<p class="row-meta"><a href="' + esc(c.u) + '">Read the lesson: ' + esc(c.t) + '</a></p>' : '');
    $('fcount').textContent = (at + 1) + ' of ' + queue.length;
  }
  function flip() { if (at < queue.length) { flipped = !flipped; $('front').hidden = flipped; $('back').hidden = !flipped } }
  function mark(ok) {
    if (at >= queue.length) return;
    if (!flipped) { flip(); return }
    var c = queue[at]; box = load(); /* another tab, or a loaded backup, may have changed it */
    box[c.i] = ok ? Math.max(1, (box[c.i] || 0) + 1) : -1; if (!ok) missed.push(c);
    save(); if (window.prepLog) window.prepLog.card(ok); at++; show();
  }
  document.addEventListener('click', function (e) {
    var d = e.target.closest('[data-deck]'), m = e.target.closest('[data-mode]');
    if (d) { location.hash = 'deck-' + D[+d.getAttribute('data-deck')].id }
    else if (m) start(m.getAttribute('data-mode') === 'weak' ? mix(weak()) : mix(every).slice(0, 20), m.getAttribute('data-mode') === 'weak' ? 'Cards you missed' : 'Random mix');
  });
  $('fcard').addEventListener('click', function (e) { if (!e.target.closest('a')) flip() });
  $('fflip').addEventListener('click', flip);
  $('fno').addEventListener('click', function () { mark(false) });
  $('fyes').addEventListener('click', function () { mark(true) });
  $('fback').addEventListener('click', function () { history.replaceState(null, '', location.pathname); pick() });
  $('fagain').addEventListener('click', function () { start(queue, name) });
  $('fagain2').addEventListener('click', function () { start(missed, name) });
  document.addEventListener('keydown', function (e) {
    if ($('study').hidden || e.metaKey || e.ctrlKey || document.querySelector('.sdlg.open')) return;
    if (e.key === ' ') { if (e.target.tagName !== 'BUTTON') { e.preventDefault(); flip() } }
    else if (e.key === '1') mark(false); else if (e.key === '2') mark(true);
  });
  function route() {
    var id = location.hash.replace('#deck-', ''), d = location.hash.indexOf('#deck-') === 0 && D.filter(function (x) { return x.id === id })[0];
    if (d) start(d.cards, d.title); else pick();
  }
  addEventListener('hashchange', route); route();
  addEventListener('pageshow', function (e) { if (e.persisted) { box = load(); if (!$('pick').hidden) pick() } });
})();
