/**
 * ONE SALE, START TO END: the engine of the drawing on the OBT landing page (the section #sale of
 * index.template.html). Its data is saleData.ts; its words in the page's language come through `word` (saleWords.ts).
 *
 * EVERY MOMENT IS WORKED OUT FROM THE TIME: `stateAt(step, ms)` says what the drawing shows and `apply` shows it, so
 * play only adds time, a pause adds none, and a drag of the bar sets the time, both ways.
 *
 * THE SCROLL IS A HAND ON THE SAME BAR. Where the whole scene fits on the screen it stays there (`position: sticky`)
 * while the page scrolls past it, and the place of the scroll IS the time: each step has its length of way. The page
 * scrolls as it always does, nothing takes the wheel away. Play then scrolls the page itself, so the place and the time
 * never part; a scroll by hand stops it. A visitor who wants less motion, a low window and a page on paper get the
 * drawing in the page, as it was.
 * No storage, no cookie, no
 * request: the page's promise holds. No inline style attribute either: the page's Content Security Policy allows the
 * one style block only, so every style the engine sets goes through the element's `style` object.
 *
 * `window.__obtSale` is for the tests of the drawing: it shows a moment and says the plan.
 *
 * This file is plain JavaScript in the page's style: it has no types yet, and its checks are the drawing's tests.
 */
// @ts-nocheck
import { ALL, INFO, INTRO, KB, MS, SALE_MODES, SALE_OUTS, UI, heldInside, momentAt, placeOf, stepsOf, wayOfSteps } from './saleData.js';
import { fillWord } from './siteWords.js';

/**
 * Starts the drawing. `word` gives a word of saleData.ts in the page's language. It does nothing on a page that has no
 * such section.
 */
export function startSaleFlow(word, back) {
  if (!document.getElementById('flow')) return;
  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  /* The reader's wish for less motion; it can change while the page is open (below). */
  var wish = window.matchMedia('(prefers-reduced-motion: reduce)'), reduced = wish.matches;

  /*
   * THE THREE SITUATIONS: the two agents agree on a price (`nego`), the buying agent orders at a fixed price (`fixed`),
   * or no agent is there (`plain`). A step with no `mode` is in all three; a step of mode `agent` is in the two with
   * agents. With agents, the seller's software holds its agent's mandate in every step after "Mandate".
   */
  var mode = SALE_MODES[0], out = SALE_OUTS[0], agentMode = true, STEPS = [];
  function pickSteps() {
    /* Which steps a flow has is one rule, in saleData.ts. */
    STEPS = stepsOf(mode, out);
    var given = false; STEPS.forEach(function (st) { st.sm = agentMode && given; if (st.nav === 'Mandate') given = true; });
  }
  function rowsOf(sc) { return sc.rows.filter(function (row) { return !row[3] || agentMode; }); }
  /* Without agents no box shows a mandate or the buyer's own key. */
  var AGENT_ONLY = { mandate: 1, smandate: 1, bkey: 1 };
  function shownItems(items) { return (items || []).filter(function (it) { return agentMode || !AGENT_ONLY[it[2]]; }); }
  /* With an agent, the buyer holds its own Business Key in every step, and the seller's software its mandate after the Mandate step. */
  function heldOf(sm, map) { var m = {}; Object.keys(map || {}).forEach(function (k) { m[k] = map[k]; }); if (map && map.buyer) m.buyer = [KB].concat(map.buyer); if (sm && map && map.software) m.software = [MS].concat(map.software); return m; }
  /* The rows of each box's list in one step: what it holds at the start, then each thing an act brings, once, in the order of the acts. */
  function rowsOfStep(st, sm) {
    var out = {};
    var add = function (map) { Object.keys(map).forEach(function (k) { out[k] = out[k] || []; shownItems(map[k]).forEach(function (it) { if (!out[k].some(function (r) { return r[0] === it[0]; })) out[k].push([it[0], it[2] || '']); }); }); };
    add({ buyer: [KB] }); if (sm) add({ software: [MS] });
    add(heldOf(sm, st.start)); st.acts.forEach(function (a) { if (a.arrive) add(heldOf(sm, a.arrive)); });
    return out;
  }
  pickSteps();

  /* The dotted lines that are always there: who talks to whom. */
  var BASE = [['seller', 'software'], ['software', 'registers'], ['buyer', 'agent'], ['agent', 'lists'], ['software', 'agent']];
  /*
   * ONE SPEED CURVE FOR EVERY LINE. A document speeds up for RAMP ms, then moves at one steady speed (SPEED, in px per
   * second on a stage of 820 px), then slows down for RAMP ms. A long line takes more time; it is never faster.
   * A document is on its line for MIN_MOVE ms at the least, so that a reader can see what it is: on a short line the
   * steady speed is lower, with the same rise and fall.
   */
  var SPEED = 230, RAMP = 280, MIN_MOVE = 1900, OVER = 44, START = 600, GAP = 450, READ = 2400, ROW = 520, NS = 'http://www.w3.org/2000/svg';
  var pin = document.getElementById('pin'), flow = document.getElementById('flow'), stage = flow.querySelector('.stage'), wires = flow.querySelector('.wires'), mover = document.getElementById('mover'), screen = document.getElementById('screen');
  var caption = document.getElementById('caption'), nav = document.getElementById('stepnav'), play = document.getElementById('play'), dialog = document.getElementById('info');
  var nodes = {}, trays = {}, parts = {};
  Array.prototype.forEach.call(flow.querySelectorAll('[data-node]'), function (n) { var k = n.getAttribute('data-node'); nodes[k] = n; trays[k] = n.querySelector('.tray'); });
  var partNode = {};
  Array.prototype.forEach.call(flow.querySelectorAll('[data-part]'), function (n) { var k = n.getAttribute('data-part'); parts[k] = n; partNode[k] = n.closest('[data-node]').getAttribute('data-node'); });
  /*
   * EVERY MOMENT IS WORKED OUT FROM THE TIME. `cur` is the step and the ms into it. `stateAt` says what the drawing
   * shows at that moment (what each box holds, which part is lit, where the document is, how far each arrow is drawn),
   * and `apply` shows it. So play only adds time, a pause adds none, and a drag of the bar sets the time, both ways.
   */
  var speed = SPEED / 1000, plans = [], cur = { i: 0, t: 0 }, shown = -1, last = null;
  var playing = !reduced, visible = false, started = false;
  /* The scene that stays: `way` is the length of its scroll, `pos` the place shown. */
  var barHigh = 0, pinned = false, land = false, way = wayOfSteps(STEPS), pos = 0, stop = 0;
  var trayKey = {}, arrowEls = [], moverAct = -1, screenAct = -1, fills = [];

  /* One row of a box's list: its sign (wait: not yet, busy: at work, ok: done, bad) and its name. */
  function pillOf(row) { var q = el('span', 'pill ' + row[1]); q.appendChild(el('span', 'tick')); q.appendChild(el('span', 'lb', word(row[0]))); if (row[2]) q.setAttribute('data-info', row[2]); return q; }
  /* A box's list. With `animate`, a row that just got its tick or its cross shows it with a small pop. */
  function setTray(name, items, animate) {
    var t = trays[name], had = {}; if (!t) return;
    Array.prototype.forEach.call(t.children, function (c) { had[c.textContent + '|' + c.className.replace(' in', '')] = true; });
    t.textContent = '';
    items.forEach(function (it) { var q = pillOf(it); if (animate && (it[1] === 'ok' || it[1] === 'bad') && !had[q.textContent + '|' + q.className]) q.className += ' in'; t.appendChild(q); });
  }
  /* A document, drawn: a sheet of paper, a key card, a short note, or money. */
  function docOf(d) {
    var n = el('div', 'doc ' + d.kind + (d.bad ? ' bad' : '')); n.appendChild(el('b', '', word(d.title)));
    if (d.sub) n.appendChild(el('span', '', word(d.sub)));
    if (d.kind === 'paper') { n.appendChild(el('i')); n.appendChild(el('i')); }
    if (d.seal) n.appendChild(el('em', '', word(d.seal)));
    return n;
  }
  function rects() {
    var sr = stage.getBoundingClientRect(), r = {};
    Object.keys(nodes).forEach(function (k) { var b = nodes[k].getBoundingClientRect(); r[k] = { cx: (b.left + b.right) / 2 - sr.left, cy: (b.top + b.bottom) / 2 - sr.top, hw: b.width / 2, hh: b.height / 2 }; });
    wires.setAttribute('viewBox', '0 0 ' + sr.width + ' ' + sr.height);
    return r;
  }
  /* The line between two boxes: from the edge of the first to the edge of the second, on the line of their centres. */
  function span(a, b) {
    var dx = b.cx - a.cx, dy = b.cy - a.cy, len = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / len, uy = dy / len;
    var out = function (n) { return Math.min(ux ? n.hw / Math.abs(ux) : Infinity, uy ? n.hh / Math.abs(uy) : Infinity) + 3; };
    return { x0: a.cx + ux * out(a), y0: a.cy + uy * out(a), x1: b.cx - ux * out(b), y1: b.cy - uy * out(b), ux: ux, uy: uy };
  }
  /*
   * The way between two boxes. In the wide scene (`land`) the boxes stand round one table: the two softwares talk along
   * one line near their tops, above the public sources, and the lists reach the seller's software over the registers.
   */
  function wayOf(r, a, b) {
    var pair = a + '>' + b, S = r.software, A = r.agent, high = Math.max(S.cy - S.hh, A.cy - A.hh) + 26;
    var straight = function (x0, y0, x1, y1) { var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1; return { x0: x0, y0: y0, x1: x1, y1: y1, ux: dx / len, uy: dy / len }; };
    if (land && pair === 'software>agent') return straight(S.cx + S.hw + 3, high, A.cx - A.hw - 3, high);
    if (land && pair === 'agent>software') return straight(A.cx - A.hw - 3, high, S.cx + S.hw + 3, high);
    var top = r.lists.cy - r.lists.hh - 3, low = Math.min(top - 14, high + 44);
    if (land && pair === 'lists>software') return straight(r.lists.cx, top, S.cx + S.hw + 3, low);
    if (land && pair === 'software>lists') return straight(S.cx + S.hw + 3, low, r.lists.cx, top);
    return span(r[a], r[b]);
  }
  function line(cls, d) { var q = document.createElementNS(NS, 'path'); q.setAttribute('class', cls); q.setAttribute('d', d); q.setAttribute('fill', 'none'); wires.appendChild(q); return q; }
  /* The arrow of one act, from the sender to the receiver: its line and its head. `apply` draws it as far as the time says. */
  function arrow(v) {
    var bx = v.x1 - v.ux * 10, by = v.y1 - v.uy * 10;
    var q = line('act', 'M' + v.x0 + ' ' + v.y0 + 'L' + bx + ' ' + by); q.setAttribute('pathLength', '1');
    var h = document.createElementNS(NS, 'polygon'); h.setAttribute('class', 'head');
    h.setAttribute('points', v.x1 + ',' + v.y1 + ' ' + (bx - v.uy * 5.5) + ',' + (by + v.ux * 5.5) + ' ' + (bx + v.uy * 5.5) + ',' + (by - v.ux * 5.5));
    wires.appendChild(h);
    return { line: q, head: h };
  }
  /* How far a document is after `t` ms on a way of `len` px, and how long the way takes. `v` is px per ms. */
  function travelOf(len, v) {
    var a = v / RAMP, ramps = v * RAMP;
    if (len >= ramps) {
      var T = len / v + RAMP;
      return { T: T, at: function (t) { return t <= 0 ? 0 : t >= T ? len : t < RAMP ? a * t * t / 2 : t > T - RAMP ? len - a * (T - t) * (T - t) / 2 : ramps / 2 + v * (t - RAMP); } };
    }
    /* A way too short to reach the steady speed: the same rise and fall, cut at the middle. */
    var half = Math.sqrt(len / a);
    return { T: 2 * half, at: function (t) { return t <= 0 ? 0 : t >= 2 * half ? len : t < half ? a * t * t / 2 : len - a * (2 * half - t) * (2 * half - t) / 2; } };
  }
  function screenTime(sc) { return 350 + rowsOf(sc).length * ROW + 300 + 1500; }
  function resultAt(sc) { return 350 + rowsOf(sc).length * ROW + 300; }
  /* A step's plan: when each act starts and ends, and each document's way (from just inside the sender's box to just inside the receiver's). */
  function planStep(st, r) {
    var t = START;
    var acts = st.acts.map(function (a) {
      var pa = { a: a, t0: t };
      if (a.leg) {
        var ab = a.leg.split('>'), v = wayOf(r, ab[0], ab[1]);
        mover.textContent = ''; mover.appendChild(docOf(a.doc));
        pa.v = v; pa.to = ab[1];
        pa.inside = Math.abs(v.ux) * mover.offsetWidth / 2 + Math.abs(v.uy) * mover.offsetHeight / 2 + 8;
        pa.lane = Math.sqrt((v.x1 - v.x0) * (v.x1 - v.x0) + (v.y1 - v.y0) * (v.y1 - v.y0));
        pa.way = travelOf(pa.lane + 2 * pa.inside, Math.min(speed, (pa.lane + 2 * pa.inside) / (MIN_MOVE - RAMP)));
        pa.t1 = t + pa.way.T; t = pa.t1 + GAP;
      } else if (a.screen) { pa.t1 = t + screenTime(a.screen); t = pa.t1 + 250; }
      else { pa.t1 = t; pa.tw = t + 0.6 * (a.wait || 1400); t += a.wait || 1400; }
      return pa;
    });
    mover.textContent = '';
    return { acts: acts, total: t + READ, r: r, rows: rowsOfStep(st, st.sm) };
  }
  /* A dot on the bar for each document that moves and for each work panel: a click shows that moment, stopped, and says what it is. */
  var dots = [];
  function buildDots() {
    /* A dot that has the keys keeps them when the dots are made again (a new size of the window). */
    var held = dots.map(function (d) { return d.el; }).indexOf(document.activeElement);
    dots = [];
    plans.forEach(function (P, i) {
      var strip = nav.children[i].querySelector('.dots'); strip.textContent = '';
      P.acts.forEach(function (pa) {
        if (!pa.a.leg && !pa.a.screen) return;
        /* A document: the middle of its line. A work panel: the moment its result shows. */
        var md = pa.a.leg ? (pa.a.swap ? pa.a.swap.doc : pa.a.doc) : null;
        var name = md ? word(md.title) + (pa.a.swap ? ': ' + word(md.sub) : '') : word(pa.a.screen.title) + ': ' + word(pa.a.screen.result), info = md ? md.info : pa.a.screen.info;
        var t = pa.a.leg ? (pa.t0 + pa.t1) / 2 : pa.t0 + resultAt(pa.a.screen) + 500, b = el('button', 'dot'); b.type = 'button';
        b.setAttribute('aria-label', fillWord(word(UI.show), { name: name })); b.title = name;
        b.style.left = (100 * t / P.total) + '%';
        b.addEventListener('click', function () { setPlaying(false); go(i, t, false); openInfo(info); });
        strip.appendChild(b); dots.push({ el: b, i: i, t: t });
      });
    });
    if (held >= 0 && dots[held]) dots[held].el.focus({ preventScroll: true });
  }
  /* Room for the longest list of each box in this situation, in every outcome: so no box changes its size. */
  function sizeTrays() {
    var max = {}, given = false;
    ALL.forEach(function (st) {
      if (!((!st.mode || st.mode === mode || (st.mode === 'agent' && agentMode)) && st.not !== mode)) return;
      var rows = rowsOfStep(st, agentMode && given); if (st.nav === 'Mandate') given = true;
      Object.keys(rows).forEach(function (k) { max[k] = Math.max(max[k] || 0, rows[k].length); });
    });
    Object.keys(trays).forEach(function (k) { if (trays[k]) trays[k].style.setProperty('--rows', String(max[k] || 0)); });
  }
  /* The height of the screen that is always there: on a phone the browser's own bars come and go, and this one stays the same. */
  var ruler = el('i'); ruler.style.position = 'absolute'; ruler.style.top = '0'; ruler.style.height = '100vh'; ruler.style.height = '100svh';
  function screenHeight() { document.body.appendChild(ruler); var h = ruler.offsetHeight; ruler.remove(); return h || window.innerHeight; }
  /* Whether the scene can stay on the screen, and where. Wide: all of it, under the page's bar. Narrow: from its words on, its head scrolls off first. */
  function place() {
    var bar = document.querySelector('.top'), barH = bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0, room = screenHeight() - barH;
    barHigh = barH; pin.style.height = ''; pin.classList.remove('on'); pin.style.setProperty('--bar', barH + 'px');
    land = !reduced && window.innerWidth >= 1000; pin.classList.toggle('land', land); sizeWords();
    if (land) {
      stage.style.setProperty('--zone', Math.max(nodes.registers.offsetHeight, nodes.lists.offsetHeight) + 28 + 'px');
      pinned = nodes.software.getBoundingClientRect().bottom <= stage.getBoundingClientRect().bottom + 1; stop = barH;
      if (!pinned) { land = false; pin.classList.remove('land'); sizeWords(); }
    }
    if (!land) { var head = caption.offsetTop - flow.offsetTop - 12; stop = barH - head; pinned = !reduced && flow.offsetHeight - head <= room; }
    way = wayOfSteps(STEPS);
    if (pinned) { pin.classList.add('on'); pin.style.setProperty('--stop', stop + 'px'); pin.style.height = (flow.offsetHeight + way.length) + 'px'; }
  }
  /* The page's scroll where the scene starts to stay. */
  function startY() { return pin.getBoundingClientRect().top + window.scrollY - stop; }
  function totals() { return plans.map(function (P) { return P.total; }); }
  /* The place of the page on the way, held inside it. */
  function pageAt() { return Math.max(0, Math.min(way.length - 0.5, window.scrollY - startY())); }
  /* Show a moment that the reader chose. Where the scene stays, the page goes to the place of that moment. */
  var put = 0; /* where play or a choice put the page: any other place is the reader's own */
  function go(i, t, animate) {
    seek(i, t, animate);
    if (pinned) { pos = placeOf(way, totals(), READ, cur.i, cur.t); window.scrollTo({ top: startY() + pos, behavior: 'instant' }); put = window.scrollY; }
  }
  /*
   * A new length of the scene never moves the reader. Below the scene, what they read stays where it is; above it or in
   * it, the page keeps its place.
   */
  function layout() {
    var root = document.documentElement, y = window.scrollY, foot = pin.getBoundingClientRect().bottom, below = foot <= window.innerHeight / 2;
    root.style.overflowAnchor = 'none';
    measure();
    var to = below ? window.scrollY + pin.getBoundingClientRect().bottom - foot : y;
    if (Math.abs(window.scrollY - to) > 0.5) window.scrollTo({ top: to, behavior: 'instant' });
    root.style.overflowAnchor = '';
  }
  /* The page at the top of the scene. */
  function atTop() { window.scrollTo({ top: pin.getBoundingClientRect().top + window.scrollY - barHigh, behavior: 'instant' }); }
  function measure() {
    sizeTrays(); place();
    var r = rects();
    /* A smaller stage has shorter lines: the speed follows the stage, so a phone shows the same pace. */
    speed = Math.max(140, SPEED * Math.min(1.5, stage.clientWidth / 820)) / 1000;
    stage.classList.toggle('narrow', stage.clientWidth < 560);
    plans = STEPS.map(function (st) { return planStep(st, r); });
    shown = -1; buildDots();
  }
  /* What the drawing shows at `t` ms into step `i`. */
  function stateAt(i, t) {
    var st = STEPS[i], S = { trays: {}, parts: {}, arrows: {}, mover: null, screen: null, got: null, seen: {}, work: {}, busy: {} };
    var put = function (to, map) { Object.keys(map || {}).forEach(function (k) { to[k] = map[k]; }); };
    /* With an agent, the buyer holds its own Business Key in every step: the mandate names it. */
    var held = function (map) { return heldOf(st.sm, map); };
    /* `take`: a box now holds these things (its rows get a tick or a cross). `soon`: they are on their way (a turning ring). */
    var take = function (map) { var m = held(map); put(S.trays, m); Object.keys(m).forEach(function (k) { S.seen[k] = S.seen[k] || {}; m[k].forEach(function (it) { S.seen[k][it[0]] = it[1] === 'bad' ? 'bad' : 'ok'; }); }); };
    var soon = function (map) { var m = held(map); Object.keys(m).forEach(function (k) { m[k].forEach(function (it) { if (!(S.seen[k] && S.seen[k][it[0]])) { S.work[k] = S.work[k] || {}; S.work[k][it[0]] = true; } }); }); };
    take({ buyer: [] }); if (st.sm) take({ software: [] }); take(st.start);
    plans[i].acts.forEach(function (pa, k) {
      var a = pa.a; if (t < pa.t0) return;
      if (a.leg) {
        if (a.early) put(S.parts, a.parts);
        var d = pa.way.at(t - pa.t0), drawn = pa.lane - 10;
        S.arrows[k] = { prog: Math.max(0, Math.min(1, (d - pa.inside) / drawn)), head: d - pa.inside >= drawn };
        if (t < pa.t1) { S.mover = { k: k, sw: !!a.swap && d >= (pa.lane + 2 * pa.inside) * a.swap.at, x: pa.v.x0 - pa.v.ux * pa.inside + pa.v.ux * d, y: pa.v.y0 - pa.v.uy * pa.inside + pa.v.uy * d, o: Math.max(0, Math.min(1, d / pa.inside, (pa.lane + 2 * pa.inside - d) / pa.inside)) }; a.leg.split('>').forEach(function (n) { S.busy[n] = true; }); soon(a.arrive); return; }
        put(S.parts, a.parts); take(a.arrive); if (t < pa.t1 + 800) S.got = pa.to;
      } else if (a.screen) {
        put(S.parts, a.parts);
        var u = t - pa.t0, n = rowsOf(a.screen).length;
        if (t < pa.t1) S.screen = { k: k, rows: Math.max(0, Math.min(n, Math.floor((u - 350) / ROW) + 1)), res: u >= resultAt(a.screen) };
        if (u >= resultAt(a.screen)) { take(a.arrive); if (u < resultAt(a.screen) + 800) S.got = a.at; } else { S.busy[a.at] = true; soon(a.arrive); }
      } else { put(S.parts, a.parts); if (t < pa.tw) { if (a.at) S.busy[a.at] = true; soon(a.arrive); } else take(a.arrive); }
    });
    return S;
  }
  /* A box at work: its reading, one line at a time, then its result. It stands beside its own box, partly over it. */
  function buildScreen(pa, r) {
    var sc = pa.a.screen, node = r[pa.a.at];
    screen.textContent = ''; screen.setAttribute('data-info', sc.info);
    screen.appendChild(el('b', '', word(sc.title)));
    rowsOf(sc).forEach(function (row) { var d = el('div', 'srow'); d.appendChild(el('span', 'k', word(row[0]))); d.appendChild(el('span', 'v', word(row[1]))); if (row[2]) d.appendChild(el('small', '', word(row[2]))); screen.appendChild(d); });
    screen.appendChild(el('div', 'res' + (sc.bad ? ' bad' : ''), word(sc.result)));
    screen.hidden = false; screen.className = 'screen';
    /*
     * Beside its own box, on the side of the other box, and partly over it; a little higher than the box's middle.
     * The pointer shows the box it comes from. On a narrow stage there is no room beside: the panel hangs under its box.
     */
    var sw = stage.clientWidth, w = screen.offsetWidth, h = screen.offsetHeight, wide = sw >= 560, left = node.cx > sw / 2, x, y;
    if (wide) { x = left ? node.cx - node.hw + OVER - w : node.cx + node.hw - OVER; y = Math.max(0, Math.min(stage.clientHeight - h, node.cy - h / 2 - 26)); screen.style.setProperty('--at', Math.round(node.cy - y) + 'px'); }
    else { x = left ? sw - w : 0; y = Math.min(node.cy + node.hh - 14, stage.clientHeight - h); screen.style.setProperty('--at', Math.round(node.cx - x) + 'px'); }
    screen.className = 'screen' + (wide ? (left ? ' to-left' : '') : ' to-under');
    screen.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  }
  /* The words of a step: its title, what happens, the part of the spec, and its file. */
  function say(st) {
    caption.querySelector('h3').textContent = word(st.title);
    caption.querySelector('p').textContent = word(st.text) + (agentMode && st.plus ? ' ' + word(st.plus) : '');
    var tag = caption.querySelector('.state'); tag.textContent = word(st.state[0]); tag.className = 'state' + (st.state[1] ? ' v0' : '');
    /* A step whose own file the examples page holds links to its section there; any other step shows no link. */
    var file = caption.querySelector('.stepfile');
    if (file) { if (st.file && mode !== 'use') { file.hidden = false; file.textContent = word(UI.file); file.setAttribute('href', '/spec/examples#' + st.file); } else { file.hidden = true; file.textContent = ''; file.removeAttribute('href'); } }
  }
  /* Room for the longest words of this flow, so nothing moves when a step changes, in any language. */
  function sizeWords() {
    caption.style.setProperty('--say', '0px'); var most = 0;
    STEPS.forEach(function (st) { say(st); most = Math.max(most, caption.offsetHeight); });
    caption.style.setProperty('--say', most + 'px');
  }
  function stepChanged(i, animate) {
    var st = STEPS[i], P = plans[i];
    shown = i; trayKey = {}; moverAct = -1; screenAct = -1;
    Array.prototype.forEach.call(nav.children, function (li, k) { li.className = k < i ? 'done' : k === i ? 'now' : ''; });
    say(st);
    caption.classList.remove('swap'); if (animate) { void caption.offsetWidth; caption.classList.add('swap'); }
    var role = {};
    st.acts.forEach(function (a) { if (a.leg) { var ab = a.leg.split('>'); role[ab[0]] = role[ab[0]] || 'from'; role[ab[1]] = role[ab[1]] || 'to'; } else role[a.at] = role[a.at] || 'to'; });
    (st.also || []).forEach(function (n) { role[n] = role[n] || 'to'; });
    Object.keys(nodes).forEach(function (k) { nodes[k].className = 'node ' + (role[k] || 'quiet'); });
    wires.textContent = '';
    BASE.forEach(function (ab) { var v = wayOf(P.r, ab[0], ab[1]); line('base', 'M' + v.x0 + ' ' + v.y0 + 'L' + v.x1 + ' ' + v.y1); });
    arrowEls = P.acts.map(function (pa) { return pa.a.leg ? arrow(pa.v) : null; });
  }
  function apply(i, t, animate) {
    var P = plans[i], S = stateAt(i, t);
    Object.keys(trays).forEach(function (k) {
      if (!trays[k]) return;
      var items = (P.rows[k] || []).map(function (r) { var tone = S.seen[k] && S.seen[k][r[0]]; return [r[0], tone || (S.work[k] && S.work[k][r[0]] ? 'busy' : 'wait'), r[1]]; }), key = JSON.stringify(items);
      if (key !== trayKey[k]) { trayKey[k] = key; setTray(k, items, animate); }
    });
    /* A part turns only while its box is at work; after, it keeps a tick for the rest of the step. */
    Object.keys(parts).forEach(function (k) { var v = S.parts[k], c = 'part' + (v === 'bad' ? ' bad' : v === 'lit' ? (S.busy[partNode[k]] ? ' lit' : ' did') : ''); if (parts[k].className !== c) parts[k].className = c; });
    arrowEls.forEach(function (w, k) {
      if (!w) return; var q = S.arrows[k], hc = 'head' + (q && q.head ? ' on' : '');
      w.line.style.strokeDashoffset = String(1 - (q ? q.prog : 0));
      if (w.head.getAttribute('class') !== hc) w.head.setAttribute('class', hc);
    });
    if (S.mover) {
      /* A document that is changed on its way (`swap`) shows its changed form from that point of the line. */
      var mk = S.mover.k + (S.mover.sw ? 's' : '');
      if (moverAct !== mk) { moverAct = mk; var act = P.acts[S.mover.k].a, doc = S.mover.sw ? act.swap.doc : act.doc; mover.textContent = ''; mover.appendChild(docOf(doc)); mover.setAttribute('data-info', doc.info || ''); mover.style.transform = 'translate(' + stage.clientWidth / 2 + 'px,' + S.mover.y + 'px) translate(-50%,-50%)'; }
      /* The document stays inside the stage: near an edge it slides along it (saleData.ts, heldInside). A new one was put in the middle above, so its width is read there. */
      mover.style.transform = 'translate(' + heldInside(S.mover.x, mover.offsetWidth, stage.clientWidth) + 'px,' + S.mover.y + 'px) translate(-50%,-50%)';
      mover.style.opacity = land || stage.classList.contains('narrow') ? String(S.mover.o) : '';
      if (mover.className !== 'mover show') mover.className = 'mover show';
    } else if (mover.className !== 'mover') { mover.className = 'mover'; mover.style.opacity = ''; }
    if (S.screen) {
      if (screenAct !== S.screen.k) { screenAct = S.screen.k; buildScreen(P.acts[screenAct], P.r); }
      var rows = screen.querySelectorAll('.srow');
      Array.prototype.forEach.call(rows, function (d, n) { var c = 'srow' + (n < S.screen.rows ? ' in' : ''); if (d.className !== c) d.className = c; });
      var res = screen.querySelector('.res'), rc = 'res' + (P.acts[screenAct].a.screen.bad ? ' bad' : '') + (S.screen.res ? ' in' : ''); if (res.className !== rc) res.className = rc;
      screen.hidden = false; screen.classList.add('on');
    } else if (!screen.hidden) { screen.classList.remove('on'); screen.hidden = true; screen.textContent = ''; screenAct = -1; }
    Object.keys(nodes).forEach(function (k) { nodes[k].classList.toggle('got', S.got === k); });
    dots.forEach(function (d) { var c = 'dot' + (d.i < i || (d.i === i && t >= d.t) ? ' on' : ''); if (d.el.className !== c) d.el.className = c; });
    fills.forEach(function (f, k) { f.style.width = (k < i ? 100 : k > i ? 0 : Math.max(0, Math.min(100, 100 * t / P.total))) + '%'; });
  }
  /* Show the moment `t` ms into step `i`. `animate`: the time moved by itself (play), so a new thing may pop in. */
  function seek(i, t, animate) {
    cur = { i: i, t: Math.max(0, Math.min(t, plans[i].total)) };
    if (shown !== i) stepChanged(i, animate);
    apply(i, cur.t, animate);
  }
  /* The loop runs only while the scene is near the screen. */
  var near = true, running = false, here = false;
  function wake() { if (near && !running) { running = true; last = null; requestAnimationFrame(tick); } }
  function tick(now) {
    if (!near) { running = false; return; }
    requestAnimationFrame(tick);
    var dt = last === null ? 0 : now - last; last = now;
    if (!started || dialog.open) return;
    if (pinned && resize === null) { var from = startY(); here = window.scrollY >= from - 2 && window.scrollY <= from + way.length + 2; }
    /* A key, a link or the scroll bar moved the page while it plays: the reader has it now. */
    if (pinned && playing && Math.abs(window.scrollY - put) > 1.5) setPlaying(false);
    if (pinned && !playing) {
      /* The place of the page is the time. It is followed fast, not at once: a wheel moves in jumps. */
      var goal = pageAt();
      if (goal === pos) return;
      pos = Math.abs(goal - pos) < 0.6 || Math.abs(goal - pos) > 2.5 * window.innerHeight ? goal : pos + (goal - pos) * Math.min(1, dt / 55);
      var m = momentAt(way, totals(), READ, pos); seek(m.i, m.t, true); return;
    }
    if (!playing || !visible) return;
    var i = cur.i, t = cur.t + Math.min(dt, 64);
    if (t >= plans[i].total) { if (pinned && i === STEPS.length - 1) { setPlaying(false); return; } i = (i + 1) % STEPS.length; t = 0; }
    if (pinned) go(i, t, true); else seek(i, t, true);
  }
  /* The end of a step, with all of it shown: where a reader who wants no motion lands. */
  function endOf(i) { return plans[i].total - READ; }
  function buildNav() {
    nav.textContent = ''; fills = [];
    STEPS.forEach(function (st, i) {
      var li = el('li'), strip = el('span', 'dots'), track = el('span', 'track'), fill = el('i'), b = el('button', '', word(st.nav)); b.type = 'button';
      track.appendChild(fill); fills.push(fill);
      b.setAttribute('aria-label', fillWord(word(UI.step), { n: String(i + 1), title: word(st.title) }));
      b.addEventListener('click', function () { if (reduced) { seek(i, endOf(i), false); return; } setPlaying(true); go(i, 0, true); });
      li.appendChild(strip); li.appendChild(track); li.appendChild(b); nav.appendChild(li);
    });
  }
  function setPlaying(on) { playing = on && !reduced; put = window.scrollY; play.setAttribute('aria-pressed', playing ? 'true' : 'false'); }
  play.addEventListener('click', function () { if (!playing && pinned && cur.i === STEPS.length - 1 && cur.t >= plans[cur.i].total - 50) go(0, 0, true); setPlaying(!playing); });
  /* A hand on the page takes over from play. */
  function letGo() { if (pinned && playing) setPlaying(false); }
  ['wheel', 'touchmove'].forEach(function (ev) { window.addEventListener(ev, letGo, { passive: true }); });
  /* So does a link, a key that scrolls, and the focus when it leaves the scene: play would hold the page back. */
  var SCROLL_KEYS = { ArrowDown: 1, ArrowUp: 1, PageDown: 1, PageUp: 1, Home: 1, End: 1, ' ': 1 };
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href]')) letGo(); }, true);
  document.addEventListener('keydown', function (e) { if (SCROLL_KEYS[e.key] && !(e.key === ' ' && e.target.closest && e.target.closest('button,[role="button"]'))) letGo(); }, true);
  document.addEventListener('focusin', function (e) { if (!flow.contains(e.target)) letGo(); });
  /* "Skip" jumps at once: a soft scroll that starts while the page still moves to the link itself was dropped by the browser. */
  flow.querySelector('.skip').addEventListener('click', function () { document.getElementById('fits').scrollIntoView({ behavior: 'instant' }); });
  if (reduced) play.hidden = true;
  /* `back` puts a reader who comes back where they were (readerPlace.ts): the scene then starts at that moment. */
  function start() { started = true; layout(); if (back) back(); if (pinned) { setPlaying(false); pos = pageAt(); var m = momentAt(way, totals(), READ, pos); seek(m.i, m.t, false); } else seek(0, reduced ? endOf(0) : 0, !reduced); }
  buildNav();
  /* At once, so that the page has its length before a link goes to a place below; and again when the letters are there. */
  start();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(); seek(cur.i, cur.t, false); });
  /* Start when the stage is in view; the time stands still while it is not. */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { var e = es[es.length - 1]; near = e.isIntersecting; visible = e.intersectionRatio >= 0.3; wake(); }, { threshold: [0, 0.3] }).observe(flow);
  } else visible = true;
  wake();
  /* A new size: a reader who is in the scene stays at the same moment of it. `here` stands still while the size changes. */
  var resize = null, size = window.innerWidth + 'x' + screenHeight();
  window.addEventListener('resize', function () {
    clearTimeout(resize);
    resize = setTimeout(function () {
      resize = null;
      var next = window.innerWidth + 'x' + screenHeight(); if (next === size) return; size = next;
      again();
    }, 200);
  });
  /*
   * The scene laid out again at the same moment, with the reader still at it. A reader is at it when the page is on its
   * way, or, where it did not stay, when the drawing is in view: it then stays at the step they see.
   */
  function again() {
    var i = cur.i, t = reduced ? endOf(cur.i) : cur.t, was = pinned, inside = was ? here : visible;
    layout(); if (was && !pinned) setPlaying(false);
    if (inside && pinned) go(i, t, false); else { seek(i, t, false); if (was && inside) atTop(); }
  }
  /* "Less motion" turned on or off during the visit: the drawing stands in the page, or the scene stays again. */
  if (wish.addEventListener) wish.addEventListener('change', function () { reduced = wish.matches; setPlaying(false); play.hidden = reduced; again(); });

  /* THE BAR CAN BE DRAGGED: the drawing follows the pointer, both ways, and stays at the moment where it is let go. */
  var drag = null, swallow = false;
  function seekAtX(x) {
    var lis = nav.children, k = 0, f = 0;
    for (var n = 0; n < lis.length; n++) { var b = lis[n].getBoundingClientRect(); if (n === 0 || x >= b.left) { k = n; f = (x - b.left) / b.width; } }
    go(k, Math.max(0, Math.min(0.9999, f)) * plans[k].total, false);
  }
  nav.addEventListener('pointerdown', function (e) { if (started) drag = { x: e.clientX, id: e.pointerId, on: false }; });
  window.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on && Math.abs(e.clientX - drag.x) > 4) { drag.on = true; setPlaying(false); try { nav.setPointerCapture(drag.id); } catch (err) { /* the pointer is gone */ } }
    if (drag.on) { e.preventDefault(); seekAtX(e.clientX); }
  });
  var endDrag = function (e) { if (!drag || e.pointerId !== drag.id) return; if (drag.on) { swallow = true; setTimeout(function () { swallow = false; }, 0); } drag = null; };
  window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);
  nav.addEventListener('click', function (e) { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);
  /* The same with the keys: left and right move the moment by a short time. */
  nav.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); setPlaying(false);
    var t = cur.t + (e.key === 'ArrowRight' ? 300 : -300), i = cur.i;
    if (t < 0 && i > 0) { i -= 1; t = plans[i].total - 1; } else if (t >= plans[i].total && i < STEPS.length - 1) { i += 1; t = 0; }
    go(i, t, false);
  });
  /* For a test of the drawing: show a moment, and say the plan (the times and the lengths of the ways). */
  window.__obtSale = {
    seek: function (i, t) { setPlaying(false); go(i, t, false); }, cur: function () { return { i: cur.i, t: Math.round(cur.t), playing: playing, mode: mode, out: out }; },
    plans: function () { return plans.map(function (P, i) { return { nav: STEPS[i].nav, total: Math.round(P.total), acts: P.acts.map(function (pa) { return { leg: pa.a.leg || null, screen: !!pa.a.screen, at: pa.a.at || null, doc: pa.a.doc ? pa.a.doc.title + ' ' + (pa.a.doc.sub || '') : '', swap: pa.a.swap ? pa.a.swap.doc.title + ' ' + pa.a.swap.doc.sub : '', bad: !!(pa.a.screen && pa.a.screen.bad), money: !!(pa.a.doc && pa.a.doc.kind === 'money'), rows: pa.a.screen ? rowsOf(pa.a.screen).map(function (r) { return r[0] + ' ' + r[1]; }).concat(pa.a.screen.result).join(' | ') : '', t0: Math.round(pa.t0), t1: Math.round(pa.t1), px: pa.way ? Math.round(pa.lane + 2 * pa.inside) : 0 }; }) }; }); },
    speed: function () { return Math.round(speed * 1000); }, ramp: RAMP, minMove: MIN_MOVE,
    missing: function () {
      var used = {}; var use = function (k) { if (k) used[k] = true; };
      ALL.forEach(function (st) {
        var trays = function (m) { Object.keys(m || {}).forEach(function (n) { m[n].forEach(function (it) { use(it[2]); }); }); };
        trays(st.start); st.acts.forEach(function (a) { if (a.doc) use(a.doc.info); if (a.swap) use(a.swap.doc.info); if (a.screen) use(a.screen.info); trays(a.arrive); });
      });
      [KB, MS].forEach(function (it) { use(it[2]); });
      Array.prototype.forEach.call(flow.querySelectorAll('[data-info]'), function (n) { use(n.getAttribute('data-info')); });
      return { missing: Object.keys(used).filter(function (k) { return !INFO[k]; }), unused: Object.keys(INFO).filter(function (k) { return !used[k]; }) };
    }
  };

  /* What a box or a document is: a click opens it. The drawing stops while it is open, and goes on after if it played. */
  var resumeAfter = false;
  function openInfo(key) {
    var d = INFO[key]; if (!d) return;
    if (playing) { resumeAfter = true; setPlaying(false); }
    var box = dialog.querySelector('.in'); box.textContent = '';
    var h = el('h3', '', word(d.title)); h.id = 'info-title'; box.appendChild(h);
    if (d.state) box.appendChild(el('span', 'state' + (d.state[1] ? ' v0' : ''), word(d.state[0])));
    box.appendChild(el('p', '', word(d.what)));
    box.appendChild(el('div', 'ex', word(UI.example)));
    var dl = el('dl'); d.ex.forEach(function (row) { var w = el('div'); w.appendChild(el('dt', '', word(row[0]))); w.appendChild(el('dd', '', word(row[1]))); dl.appendChild(w); }); box.appendChild(dl);
    dialog.showModal();
  }
  /* Not when the reader scrolled the page under it: play would pull the page back. */
  dialog.addEventListener('close', function () { var on = resumeAfter && (!pinned || Math.abs(window.scrollY - put) <= 1.5); resumeAfter = false; if (on) setPlaying(true); });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  dialog.querySelector('.x').addEventListener('click', function () { dialog.close(); });
  stage.addEventListener('click', function (e) { var t = e.target.closest ? e.target.closest('[data-info]') : null; if (t && stage.contains(t)) openInfo(t.getAttribute('data-info')); });
  /* The switch of the situations. */
  var modes = flow.querySelectorAll('[data-mode]'), intro = document.getElementById('sale-intro');
  /* What happens: all goes well, the invoice is cancelled before it is paid, or an attacker changes it. Pay per use shows the first only. */
  var outs = flow.querySelectorAll('[data-out]'), outRow = flow.querySelector('.outs');
  function showOut() {
    outRow.classList.toggle('off', mode === 'use');
    Array.prototype.forEach.call(outs, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-out') === out ? 'true' : 'false'); b.disabled = mode === 'use'; });
  }
  /* A new flow, from its step `i`. When it is too tall to stay where the last one stayed, the page goes to its top: the reader never lands below it. */
  function choose(i) {
    var was = pinned; layout(); setPlaying(true); go(i, reduced ? endOf(i) : 0, !reduced);
    if (was && !pinned) atTop();
  }
  function setOut(next) {
    out = next; pickSteps(); buildNav(); showOut();
    /* The drawing goes to the first step that this outcome changes. */
    var first = 0; STEPS.forEach(function (st, n) { if (!first && st.out === next && next !== 'ok') first = n; });
    choose(first);
  }
  Array.prototype.forEach.call(outs, function (b) { b.addEventListener('click', function () { setOut(b.getAttribute('data-out')); }); });
  function setMode(next) {
    var agent = next !== 'plain';
    mode = next; agentMode = agent; if (next === 'use') out = 'ok'; pickSteps(); buildNav(); showOut();
    parts.aiagent.hidden = !agent; parts.sagent.hidden = !agent; stage.classList.toggle('a2a', agent);
    Array.prototype.forEach.call(flow.querySelectorAll('.plus'), function (q) { q.hidden = !agent; });
    intro.textContent = word(INTRO[next]);
    Array.prototype.forEach.call(modes, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === next ? 'true' : 'false'); });
    choose(0);
  }
  Array.prototype.forEach.call(modes, function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });
  stage.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.target.closest('.node')) { e.preventDefault(); openInfo(e.target.getAttribute('data-info')); } });
}
