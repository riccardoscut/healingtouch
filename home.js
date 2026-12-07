/* Signature Healing Touch · home behaviour (2026 redesign).
   Reads window.HOME (strings for the current language, injected by tools/build-home.py)
   and window.testimonials (from contents.js). No framework, no build step at runtime. */
(function () {
  'use strict';
  var H = window.HOME || {};
  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static\b/.test(location.search); /* ?static: QA only */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var css = function (v) { return getComputedStyle(root).getPropertyValue(v).trim(); };

  /* ---------- tracking helper (Meta Pixel helper defined in <head>) ---------- */
  function track(ev, params, type) { if (typeof window.trackPixel === 'function') window.trackPixel(ev, params || {}, type || 'track'); }
  /* GoatCounter: cookieless, aggregated click counts for every visitor (no consent needed) */
  function gc(name, title) { try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'click-' + name, title: title, event: true }); } catch (e) {} }

  /* ---------- hero: situations in random order (one on each visit; the logo shows another one) ---------- */
  /* slides come from home-content.json: the page's own language plus the extra languages in slide_langs (lang attribute set);
     the first one is always in the page's language, other languages join after the first logo click;
     each slide books its own treatment (hero button and mobile bar follow it) */
  var h1 = $('#h'), SL = H.slides || [], hi = 0, slBox = $('#slides'), bag = [];
  /* the heavy word takes its own line only when it starts a new sentence */
  function slideHTML(x) { return '<em>' + esc(x[0]) + '</em> <strong' + (/[.?!]\s*$/.test(x[0]) ? '' : ' class="in"') + '>' + esc(x[1]) + '</strong>' + (x[2] ? ' <em>' + esc(x[2]) + '</em>' : ''); }
  /* very short situations (e.g. "Walk more, pay less.") are set larger on desktop */
  function isShort(t) { return t.join(' ').trim().length <= 24; }
  function setHeadline(i, dir) {
    if (!h1 || !SL.length) return;
    hi = (i + SL.length) % SL.length; var x = SL[hi];
    h1.innerHTML = slideHTML(x.t);
    h1.classList.toggle('short', isShort(x.t));
    if (x.l) h1.setAttribute('lang', x.l); else h1.removeAttribute('lang');
    $$('[data-for]').forEach(function (b) { b.hidden = b.getAttribute('data-for') !== x.b; });
    $$('[data-pact]').forEach(function (p) { var on = p.getAttribute('data-pact') === x.b; p.classList.toggle('on', on); p.setAttribute('aria-hidden', on ? 'false' : 'true'); var a = p.querySelector('a'); if (a) { if (on) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1'); } });
    if (dir && !reduce) { h1.classList.remove('sl-in'); void h1.offsetWidth; h1.classList.add('sl-in'); }
  }
  /* shuffled bag: every situation comes up once, in random order, before any repeats */
  function nextRandom() {
    if (SL.length < 2) return hi;
    if (!bag.length) { for (var q = 0; q < SL.length; q++) if (q !== hi) bag.push(q); for (var r = bag.length - 1; r > 0; r--) { var k = Math.floor(Math.random() * (r + 1)), t = bag[r]; bag[r] = bag[k]; bag[k] = t; } }
    return bag.pop();
  }
  var own = []; SL.forEach(function (x, q) { if (!x.l) own.push(q); });
  if (own.length) setHeadline(own[Math.floor(Math.random() * own.length)]);
  if (slBox && SL.length > 1) {
    /* invisible copies of every slide share the grid cell, so the hero keeps the tallest slide's height and nothing jumps */
    SL.forEach(function (x) { var g = document.createElement('p'); g.className = 'sl-size' + (isShort(x.t) ? ' short' : ''); g.setAttribute('aria-hidden', 'true'); g.innerHTML = slideHTML(x.t); slBox.appendChild(g); });
  }

  /* ---------- theme: the logo disc rotates and toggles light/dark ---------- */
  /* the padlock decides what the logo does: unlocked = switch theme and show the next headline; locked = keep theme, show next headline */
  var tbtn = $('#themeToggle'), lbtn = $('#lockToggle'), locked = false;
  try { locked = localStorage.getItem('theme-lock') === '1'; } catch (e) {}
  function tlabel() { if (tbtn) tbtn.setAttribute('aria-label', locked ? H.logo_next : (root.dataset.theme === 'dark' ? H.theme_to_light : H.theme_to_dark)); }
  function llabel() { if (!lbtn) return; lbtn.setAttribute('aria-pressed', locked); var t = locked ? H.lock_closed : H.lock_open; lbtn.setAttribute('aria-label', t); lbtn.title = t; tlabel(); }
  llabel();
  if (lbtn) lbtn.addEventListener('click', function () { locked = !locked; try { localStorage.setItem('theme-lock', locked ? '1' : '0'); } catch (e) {} llabel(); });
  if (tbtn) tbtn.addEventListener('click', function () {
    tbtn.classList.toggle('spin');
    setHeadline(nextRandom(), 1);
    if (locked) return;
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('preferred-theme', root.dataset.theme); } catch (e) {}
    tlabel(); drawLattice();
  });

  /* ---------- mobile booking bar: appears while the visitor scrolls or touches the page, hides again when idle ---------- */
  var bar = $('.bar'), barT = 0;
  if (bar) {
    var wake = function () { bar.classList.remove('idle'); clearTimeout(barT); barT = setTimeout(function () { if (!bar.contains(document.activeElement)) bar.classList.add('idle'); }, 2000); };
    bar.classList.add('idle');
    addEventListener('scroll', wake, { passive: true });
    addEventListener('touchstart', wake, { passive: true });
    addEventListener('pointerdown', wake, { passive: true });
    bar.addEventListener('focusin', wake);
  }

  /* ---------- language links remember the choice ---------- */
  $$('[data-lang]').forEach(function (a) { a.addEventListener('click', function () { try { localStorage.setItem('preferred-language', a.dataset.lang); } catch (e) {} }); });

  /* ---------- hero lattice: a family of close sine curves on one canvas ---------- */
  var cv = $('#heroLattice'), ctx = cv && cv.getContext('2d'), W = 0, Hh = 0, t = 0, run = false, last = 0;
  function size() { if (!cv) return; var fn = $('#journey .anchor'); if (innerWidth < 820 && fn) { var hb = cv.parentNode.getBoundingClientRect(), fb = fn.getBoundingClientRect(); cv.style.height = Math.round(fb.top - hb.top + 40) + 'px'; } else cv.style.height = ''; var dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; Hh = cv.clientHeight; cv.width = W * dpr; cv.height = Hh * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function hex(h) { h = h.replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function mix(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
  function bz(p0, p1, p2, p3, q) { var m = 1 - q; return [m * m * m * p0[0] + 3 * m * m * q * p1[0] + 3 * m * q * q * p2[0] + q * q * q * p3[0], m * m * m * p0[1] + 3 * m * m * q * p1[1] + 3 * m * q * q * p2[1] + q * q * q * p3[1]]; }
  function drawLattice() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, Hh);
    var dark = root.dataset.theme === 'dark', cols = ['--c1', '--c2', '--c3'].map(function (v) { return hex(css(v)); });
    var mob = W < 820, N = mob ? 26 : 38, S = mob ? 120 : 160;
    var lg = tbtn.getBoundingClientRect(), cr = cv.getBoundingClientRect();
    var P0 = mob ? [lg.left - cr.left + 4, lg.bottom - cr.top + 4] : [lg.left + lg.width / 2 - cr.left, lg.bottom - cr.top + 6];
    var P1 = mob ? [6, P0[1] + 40] : [W * .62, P0[1] + 10], P2 = mob ? [6, Hh * .7] : [W * .8, Hh * .6], P3 = mob ? [6, Hh] : [W * .72, Hh];
    var wn = mob ? $('#journey .anchor') : $('.who .node'); if (wn) { var nb = wn.getBoundingClientRect(); P3 = [nb.left + nb.width / 2 - cr.left, nb.top + nb.height / 2 - cr.top]; if (mob) { P1 = [W * .1, P0[1] + Hh * .3]; P2 = [W * .95, P3[1] - Hh * .3]; } } /* desktop: the lattice flows into the portrait's light point; mobile: on to the first hook's point */
    var spread = mob ? W * .22 : Hh * .26, amp = mob ? 8 : Hh * .08, base = [], k;
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over'; ctx.lineWidth = 1;
    for (k = 0; k <= S; k++) base.push(bz(P0, P1, P2, P3, k / S));
    for (var i = 0; i < N; i++) {
      var u = i / (N - 1), c = u < .5 ? mix(cols[0], cols[1], u * 2) : mix(cols[1], cols[2], (u - .5) * 2);
      ctx.strokeStyle = 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (dark ? .55 : .7) + ')';
      ctx.beginPath();
      for (k = 0; k <= S; k++) {
        var q = k / S, a2 = base[Math.max(0, k - 1)], b2 = base[Math.min(S, k + 1)], dx = b2[0] - a2[0], dy = b2[1] - a2[1], m = Math.hypot(dx, dy) || 1;
        var env = Math.pow(Math.sin(Math.PI * q), q < .5 ? 1.8 : .9);
        var off = (u - .5) * spread * env + Math.sin(q * 5.2 * Math.PI / 1.6 + t + u * 2.4) * amp * env + Math.sin(q * 14 - t * .6 + u * 5) * amp * .2 * env;
        var px = base[k][0] - dy / m * off, py = base[k][1] + dx / m * off;
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
  }
  function loop(ts) { if (!run) return; if (ts - last > 33) { t += .012; drawLattice(); last = ts; } requestAnimationFrame(loop); }
  if (cv) {
    size(); drawLattice();
    if (!reduce && 'IntersectionObserver' in window) new IntersectionObserver(function (e) { run = e[0].isIntersecting && !document.hidden; if (run) requestAnimationFrame(loop); }).observe(cv);
  }

  /* ---------- treatment marks: one continuous stroke from top (200,40) to bottom (200,360) ---------- */
  function spiral() { var d = 'M200 40 L200 122', n = 200; for (var k = 0; k <= n; k++) { var q = k / n, th = -Math.PI / 2 + q * 6.6 * Math.PI, r = 84 * (1 - q) + 6; d += ' L' + (200 + r * Math.cos(th) * .86).toFixed(1) + ' ' + (206 + r * Math.sin(th)).toFixed(1); } return d + ' C206 260 200 300 200 360'; }
  var MARKS = {
    detox: 'M200 40 L200 96 C200 96 278 192 278 242 A78 78 0 0 1 122 242 C122 206 144 170 168 138 C138 196 146 262 176 246 C200 232 224 264 250 250 C266 290 208 306 200 330 L200 360',
    athlete: 'M200 40 C200 96 290 120 268 170 A80 80 0 1 0 268 250 L237 268 L268 250 L268 286 L268 250 C252 300 208 322 200 360',
    balance: 'M200 40 L200 120 A80 80 0 0 1 200 280 A80 80 0 0 1 200 120 A40 40 0 0 1 200 200 A40 40 0 0 0 200 280 L200 360',
    signature: spiral(),
    headfirst: 'M200 40 L200 128 C217 128 231 143 231 162 C231 180 216 190 200 200 C176 215 153 228 153 246 C153 271 174 292 200 292 C226 292 247 271 247 246 C247 228 224 215 200 200 C184 190 169 180 169 162 C169 143 183 128 200 128 M171.3 282.3 A60 11 0 0 0 140 292 A60 11 0 0 0 260 292 A60 11 0 0 0 228.7 282.3 M200 303 L200 360',  /* vertical infinity standing on an oval plate seen in perspective: the back of the plate hides behind the 8, then the thread leaves from the front edge */
    purebody: 'M200 40 L200 92 A20 20 0 1 1 199.9 92 L200 150 C230 150 254 214 254 300 L146 300 C146 214 170 150 200 150 L200 360',
    ritual: 'M200 40 L200 140 C168 182 168 238 200 276 C166 268 134 238 124 196 C160 204 188 236 200 276 C234 268 266 238 276 196 C240 204 212 236 200 276 C232 238 232 182 200 140 L200 276 L128 284 L272 284 C292 318 220 330 200 360'
  };
  $$('[data-symbol]').forEach(function (el, idx) {
    var d = MARKS[el.dataset.symbol]; if (!d) return; var id = 'gold' + idx;
    /* a mark may have several pieces (M ... M ...): each piece is drawn in turn, so together they still read as one stroke */
    var parts = d.split(/(?=M)/).map(function (x) { return x.trim(); }).filter(Boolean), NS = 'http://www.w3.org/2000/svg';
    var lens = parts.map(function (x) { var t = document.createElementNS(NS, 'path'); t.setAttribute('d', x); return t.getTotalLength ? t.getTotalLength() || 1 : 1; });
    var tot = lens.reduce(function (a, b) { return a + b; }, 0), acc = 0, body = '';
    parts.forEach(function (x, i) {
      var st = parts.length > 1 ? ' style="--a:' + (acc / tot).toFixed(4) + ';--w:' + (lens[i] / tot).toFixed(4) + '"' : '', cls = parts.length > 1 ? 'draw seg' : 'draw'; acc += lens[i];
      body += '<path class="ghost-path" d="' + x + '" fill="none" stroke="var(--line)" stroke-width="1"/>' +
        '<path class="' + cls + '"' + st + ' d="' + x + '" pathLength="1" fill="none" stroke="url(#' + id + ')" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path class="' + cls + '"' + st + ' d="' + x + '" pathLength="1" fill="none" stroke="var(--core)" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>';
    });
    el.innerHTML = '<svg viewBox="0 0 400 400" aria-hidden="true" focusable="false"><defs><linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="360"><stop offset="0" stop-color="var(--c1)"/><stop offset=".3" stop-color="var(--gold-a)"/><stop offset=".7" stop-color="var(--gold-b)"/><stop offset="1" stop-color="var(--c3)"/></linearGradient></defs>' + body + '</svg>';
  });

  /* ---------- the thread: braided strands through every anchor, revealed by a curtain ---------- */
  var sec = $('#journey'), svg = $('#spine'), base = $('#spineBase'), grp = $('#strands'), cur = $('#curtain'), SH = 0, rt;
  var marks = $$('.sym-node .sym');
  function build() {
    if (!sec) return;
    if (cv && innerWidth < 820) { size(); drawLattice(); }
    var r = sec.getBoundingClientRect(), Wd = r.width, mob = Wd < 820, pts = [[mob ? 14 : Wd * .72, 0]], inside = [];
    if (mob) pts = []; var wa = !mob && $('.who .anchor'); if (wa) { var wb = wa.getBoundingClientRect(); pts[0] = [wb.left - r.left, wb.top - r.top]; } /* home: start at the portrait's light point */
    var endPt = null;
    $$('.anchor', sec).forEach(function (a) {
      var b = a.getBoundingClientRect(), y = b.top - r.top, x = b.left - r.left, top = a.classList.contains('a-top'), bot = a.classList.contains('a-bot');
      pts.push([x, y, a.hasAttribute('data-quiet'), a.hasAttribute('data-end')]);
      if (top) inside.push(y);
    });
    pts.sort(function (a, b) { return a[1] - b[1]; });
    $$('[data-gutter]', sec).forEach(function (g) { var y = g.getBoundingClientRect().top - r.top; for (var q = 1; q < pts.length; q++) if (Math.abs(pts[q][1] - y) < 1) pts[q][0] = pts[q - 1][0]; });
    SH = r.height;
    svg.setAttribute('viewBox', '0 0 ' + Wd + ' ' + r.height); svg.style.height = r.height + 'px';
    var d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var k = 1; k < pts.length; k++) { var p = pts[k - 1], n = pts[k], my = (n[1] - p[1]) * .42; d += ' C ' + p[0] + ' ' + (p[1] + my) + ', ' + n[0] + ' ' + (n[1] - my) + ', ' + n[0] + ' ' + n[1]; }
    base.setAttribute('d', d);
    var L = base.getTotalLength(), S = mob ? 9 : 18, cols = ['--c1', '--c2', '--c3', '--c5', '--c4'], out = '';
    var ys = pts.map(function (p) { return p[1]; });
    var spreadMax = mob ? Wd * .36 : Wd * .26, wob = mob ? 14 : 24, smp = [], l, i;
    var gutterScale = mob ? .9 : Math.min(.22, 70 / spreadMax);
    for (l = 0; l <= L; l += 12) smp.push(base.getPointAtLength(l));
    var nrm = smp.map(function (pt, i) {
      var a = smp[Math.max(0, i - 10)], b = smp[Math.min(smp.length - 1, i + 10)], dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1, k = 0;
      while (k < ys.length - 2 && pt.y > ys[k + 1]) k++;
      var f = Math.min(1, Math.max(0, (pt.y - ys[k]) / ((ys[k + 1] - ys[k]) || 1)));
      var inS = inside.some(function (y0) { return pt.y >= y0 - 1 && pt.y <= y0 + (mob ? 101 : 209); });
      var quiet = pts[k + 1] && pts[k + 1][2], last = pts[k + 1] && pts[k + 1][3], sh = Math.pow(Math.sin(Math.PI * f), 2.2);
      if (last) return [-dy / m, dx / m, f, sh];
      if (quiet) return [1, 0, f, (inS || pt.y <= ys[0]) ? 0 : sh * gutterScale];
      return [-dy / m, dx / m, f, (inS || pt.y <= ys[0]) ? 0 : sh];
    });
    var lim = nrm.map(function (n, i) { var p = nrm[Math.max(0, i - 3)], q = nrm[Math.min(nrm.length - 1, i + 3)]; var dt = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1]))) || 1e-4; return .85 * 72 / dt; });
    for (i = 1; i < lim.length; i++) lim[i] = Math.min(lim[i], lim[i - 1] + 6);
    for (i = lim.length - 2; i >= 0; i--) lim[i] = Math.min(lim[i], lim[i + 1] + 6);
    for (var j = 0; j < S; j++) {
      var pd = '', u = j / (S - 1);
      for (i = 0; i < smp.length; i++) {
        var pt = smp[i], nn = nrm[i], off = nn[3] * ((u - .5) * spreadMax + wob * Math.sin(nn[2] * Math.PI * 2 + u * 3.1));
        off = Math.max(-lim[i], Math.min(lim[i], off));
        pd += (i ? ' L' : 'M') + (pt.x + nn[0] * off).toFixed(1) + ' ' + (pt.y + nn[1] * off).toFixed(1);
      }
      out += '<path class="strand" d="' + pd + '" stroke="var(' + cols[j % cols.length] + ')"/>';
    }
    grp.innerHTML = out; tick();
  }
  function tick() {
    var line = innerHeight * .75;
    marks.forEach(function (m) { var b = m.getBoundingClientRect(); if (!reduce && (b.bottom < -200 || b.top > innerHeight + 200)) return; var q = reduce ? 1 : Math.min(1, Math.max(0, (line - b.top) / (b.height * 1.1))); m.style.setProperty('--p', q.toFixed(3)); });
    if (!cur) return;
    if (reduce) { cur.style.transform = 'translateY(' + (SH + 200) + 'px)'; return; }
    var r = sec.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * .75 - r.top) / r.height));
    cur.style.transform = 'translateY(' + (p * (SH + 200)) + 'px)';
    /* the texts beside situations and treatments are written in by the same light: revealed top to bottom at the curtain's edge */
    var edge = r.top + p * (SH + 200) - 40;
    for (var i = 0; i < reveal.length; i++) {
      var el = reveal[i], b = el.getBoundingClientRect(), q = b.height ? Math.min(1, Math.max(0, (edge - b.top) / b.height)) : 1;
      if (el._r !== q) { el._r = q; el.style.setProperty('--r', q.toFixed(3)); el.classList.toggle('lit', q >= 1); }
    }
  }
  var reveal = (reduce || !sec) ? [] : $$('.stop .txt > :not(.node), .bridge', sec);
  if (reveal.length) sec.classList.add('reveal-on');
  if (sec) {
    var raf = 0;
    addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; tick(); }); }, { passive: true });
    addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { size(); drawLattice(); build(); }, 150); });
    addEventListener('load', build); build();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
    var lastH = 0;
    if ('ResizeObserver' in window) new ResizeObserver(function () { var h = sec.offsetHeight; if (Math.abs(h - lastH) > 2) { lastH = h; clearTimeout(rt); rt = setTimeout(build, 120); } }).observe(sec);
  }

  /* ---------- packs on touch screens: no hover, so the box lights up while it crosses the middle of the screen ---------- */
  if ('IntersectionObserver' in window && matchMedia('(hover: none)').matches) {
    var po = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('glow', e.isIntersecting); }); }, { rootMargin: '-40% 0px -40% 0px' });
    $$('.pack, .review').forEach(function (el) { po.observe(el); });
  }

  /* ---------- booking: Cal.com popup for every treatment (namespaces read from the buttons); packs use Stripe links ---------- */
  var CAL = [];
  $$('[data-cal-namespace]').forEach(function (b) { if (CAL.indexOf(b.dataset.calNamespace) < 0) CAL.push(b.dataset.calNamespace); });
  /* one Lead per session, shared with thank-you.html so a redirect never counts the same booking twice */
  function bookingDone(id) {
    var fired = null; try { fired = sessionStorage.getItem('leadEventFired'); } catch (e) {}
    gc('booking-confirmed', 'Booking confirmed (Cal.com)');
    if (fired) return;
    track('Lead', { content_name: 'Cal.com Booking Confirmed', content_category: id, value: 1.0, currency: 'EUR' });
    if (window.fbq) { try { sessionStorage.setItem('leadEventFired', 'true'); } catch (e) {} }
  }
  function initCal() {
    if (!window.Cal) return false;
    CAL.forEach(function (id) {
      try {
        window.Cal('init', id, { origin: 'https://cal.com' });
        window.Cal.ns[id]('ui', { cssVarsPerTheme: { light: { 'cal-brand': '#755A92' }, dark: { 'cal-brand': '#E4E4BC' } }, hideEventTypeDetails: false, layout: 'month_view' });
        /* booking confirmed inside the popup → Meta Lead (only with cookie consent) + cookieless GoatCounter count */
        window.Cal.ns[id]('on', { action: 'bookingSuccessfulV2', callback: function () { bookingDone(id); } });
      } catch (e) {}
    });
    return true;
  }
  if (!initCal()) addEventListener('load', initCal, { once: true });
  $$('[data-book]').forEach(function (b) {
    b.addEventListener('click', function () {
      track('InitiateCheckout', { content_name: b.dataset.service || '', content_category: 'Booking Intent' });
      track('booking_button_clicked', { content_name: b.dataset.service || '', content_category: 'Service Interest' }, 'trackCustom');
    });
  });
  /* ---------- WhatsApp: pre-filled message that says where the visitor came from ("ref") ----------
     ref = utm_campaign[-utm_content] from the ad link (kept for the whole visit in sessionStorage),
     otherwise "meta" (fbclid), "ig" / "fb" / "google" (referrer) or "web". Riccardo reads it in the chat. */
  var REF = (function () {
    var q = new URLSearchParams(location.search), c = q.get('utm_campaign'), t = q.get('utm_content'), r = '';
    if (c) r = c + (t ? '-' + t : ''); else if (q.get('fbclid')) r = 'meta';
    try { if (r) sessionStorage.setItem('sht-ref', r); else r = sessionStorage.getItem('sht-ref') || ''; } catch (e) {}
    if (!r) { var d = document.referrer; r = /instagram\./.test(d) ? 'ig' : /facebook\.|\/\/fb\./.test(d) ? 'fb' : /google\./.test(d) ? 'google' : 'web'; }
    return r.replace(/[^\w-]/g, '').slice(0, 40) || 'web';
  })();
  /* short code Riccardo reads at the end of the message: #1S = campaign C001 + StepUp, #W = website, #I/#F/#G = Instagram/Facebook/Google, #M = Meta ad without tags */
  var CODE = (function () {
    var m = { web: 'W', ig: 'I', fb: 'F', google: 'G', meta: 'M', 'C003-caminamas': '3M' }; if (m[REF]) return m[REF];
    var x = /^C0*(\d+)(?:-([a-z]))?/i.exec(REF); return x ? x[1] + (x[2] || '').toUpperCase() : 'W';
  })();
  function waHref(a) {
    var es = (root.lang || 'en').slice(0, 2) === 'es';
    var b = a.closest('.actions'), bk = b && b.querySelector('[data-book]'), svc = bk ? bk.dataset.service : '';
    var msg = es ? '¡Hola Riccardo! 😊 ' + (svc ? 'Me apetece probar el ' + svc + '. ¿Qué días tienes libres?' : 'He visto tu web y me gustaría saber un poco más. ¿Me cuentas?')
                 : 'Hi Riccardo! 😊 ' + (svc ? "I'd love to try the " + svc + '. Which days are you free?' : "I saw your website and I'd love to know a bit more. Can you tell me?");
    return 'https://wa.me/34652952566?text=' + encodeURIComponent(msg + '\n#' + CODE);
  }
  $$('a[href*="wa.me"]').forEach(function (a) { a.href = waHref(a); });
  /* links added or changed later (hero, mobile bar) get the message at click time */
  document.addEventListener('click', function (ev) { var a = ev.target.closest && ev.target.closest('a[href*="wa.me"]'); if (a) a.href = waHref(a); }, true);
  $$('a[href*="wa.me"]').forEach(function (a) { a.addEventListener('click', function () { track('Contact', { contact_method: 'WhatsApp', content_name: REF }); track('whatsapp_click', { ref: REF }, 'trackCustom'); gc('whatsapp', 'WhatsApp'); gc('whatsapp-' + REF, 'WhatsApp · ' + REF); }); });
  $$('a[href*="instagram.com"]').forEach(function (a) { a.addEventListener('click', function () { track('Contact', { contact_method: 'Instagram' }); track('instagram_click', {}, 'trackCustom'); gc('instagram', 'Instagram'); }); });
  $$('a[href^="mailto:"]').forEach(function (a) { a.addEventListener('click', function () { track('Contact', { contact_method: 'Email' }); track('email_click', {}, 'trackCustom'); gc('email', 'Email'); }); });
  $$('[data-cal-link]').forEach(function (a) { a.addEventListener('click', function () { track('Schedule', { scheduling_provider: 'Cal.com' }); track('cal_opened', {}, 'trackCustom'); gc('booking', 'Booking (Cal.com)'); }); });

  /* ---------- reviews (real testimonials from contents.js) ---------- */
  var mo = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function card(r) {
    var n = r.rating || 5, stars = ''; for (var z = 0; z < n; z++) stars += '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 .8l1.6 3.4 3.7.4-2.8 2.5.8 3.7L6 9 2.7 10.8l.8-3.7L.7 4.6l3.7-.4z" fill="currentColor"/></svg>';
    /* every review: its memorable phrase in quotes (copied word for word from the review, `quote` in contents.js), then the full text */
    return '<figure class="review">' + (r.quote ? '<p class="pull" aria-hidden="true">\u201C' + esc(r.quote) + '\u201D</p>' : '') + '<blockquote>' + esc(r.text).replace(/\n+/g, '<br>') + '</blockquote>' +
      '<figcaption><span class="stars" aria-label="' + (r.rating || 5) + '/5">' + stars + '</span> · ' + esc(r.name) + ' · ' + esc(r.type) + ' · ' + esc((H.months && mo[r.month]) ? H.months[mo[r.month] - 1] : r.month) + ' ' + esc(r.year) + '</figcaption></figure>';
  }
  var T = (window.testimonials || []).slice();
  T.sort(function (a, b) { return (b.year * 12 + (mo[b.month] || 0)) - (a.year * 12 + (mo[a.month] || 0)); });
  var feat = T.filter(function (r) { return r.highlighted; }), rest = T.filter(function (r) { return !r.highlighted; });
  var first = feat.concat(rest).slice(0, 3), more = feat.concat(rest).slice(3);
  var rv = $('#reviewsTop'), rm = $('#reviewsMore'), sc = $('#reviewScore');
  if (rv) rv.innerHTML = first.map(card).join('');
  if (rm) rm.innerHTML = more.map(card).join('');
  if (sc && T.length) { var avg = Math.round(T.reduce(function (s, r) { return s + (r.rating || 0); }, 0) / T.length * 10) / 10; sc.textContent = avg.toFixed(1); var rc = document.getElementById('reviewCount'); if (rc) rc.textContent = T.length; $$('[data-score]').forEach(function (e) { e.textContent = avg.toFixed(1) + '/5'; }); }
  var tog = $('#reviewsToggle');
  if (tog && rm) tog.addEventListener('click', function () { var o = rm.classList.toggle('open'); tog.textContent = o ? H.reviews_less : H.reviews_all; tog.setAttribute('aria-expanded', o); build(); });

  /* ---------- about gallery + lightbox ---------- */
  var G = ['g76.webp', 'g74.webp', 'g79.webp', 'g78.webp', 'g46.webp', 'g25.webp'], gi = 0;
  var lb = $('#lightbox'), li = $('#lbImg'), lc = $('#lbCap'), ln = $('#lbCount');
  function showG(k) { gi = (k + G.length) % G.length; li.src = '/assets/home/' + G[gi]; li.alt = H.gallery[gi]; lc.textContent = H.gallery[gi]; ln.textContent = (gi + 1) + ' / ' + G.length; }
  if (lb && lb.showModal) {
    $('#deck').addEventListener('click', function () { showG(0); lb.showModal(); });
    $('#lbPrev').addEventListener('click', function () { showG(gi - 1); });
    $('#lbNext').addEventListener('click', function () { showG(gi + 1); });
    $('#lbClose').addEventListener('click', function () { lb.close(); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') showG(gi + 1); if (e.key === 'ArrowLeft') showG(gi - 1); });
    /* touch screens: tap the photo for the next one, or swipe left/right */
    li.addEventListener('click', function () { showG(gi + 1); });
    var sx = null, sy = 0;
    li.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    li.addEventListener('touchend', function (e) { if (sx === null) return; var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { e.preventDefault(); showG(gi + (dx < 0 ? 1 : -1)); } });
  }

  /* ---------- review form (EmailJS, same service/template as before) ---------- */
  var fd = $('#reviewDialog'), form = $('#reviewForm'), msg = $('#formMsg');
  $$('[data-open-review]').forEach(function (b) { b.addEventListener('click', function () { if (fd && fd.showModal) fd.showModal(); }); });
  $$('[data-close-review]').forEach(function (b) { b.addEventListener('click', function () { fd.close(); }); });
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = form.elements, btn = form.querySelector('[type=submit]');
    var data = { experience: f.experience.value.trim(), rating: f.rating.value, massageType: (form.querySelector('input[name=massageType]:checked') || {}).value || '', name: f.name.value.trim(), email: f.email.value.trim(), date: f.month.value && f.year.value ? f.month.value + '/' + f.year.value : '' };
    if (!data.experience || !data.rating || !data.massageType || !data.name || !data.email || !data.date) { msg.textContent = H.form.missing; msg.className = 'form-msg err'; return; }
    btn.disabled = true; btn.textContent = H.form.sending;
    var done = function (ok) { msg.textContent = ok ? H.form.ok : H.form.err; msg.className = 'form-msg' + (ok ? '' : ' err'); btn.disabled = false; btn.textContent = H.form.submit; if (ok) { track('testimonial_submitted', { content_name: 'Testimonial Form', content_category: 'Lead Generation' }, 'trackCustom'); form.reset(); setTimeout(function () { fd.close(); msg.textContent = ''; }, 2200); } };
    if (!window.emailjs) { done(false); return; }
    window.emailjs.send('service_dwed3y6', 'template_9gsve0p', data).then(function () { done(true); }, function (err) { done(!!(err && (err.status === 200 || (err.text && err.text.indexOf('OK') > -1)))); });
  });

  /* ---------- footer year ---------- */
  $$('[data-year]').forEach(function (e) { e.textContent = new Date().getFullYear(); });
})();
