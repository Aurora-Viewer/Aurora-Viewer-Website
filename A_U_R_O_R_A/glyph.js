// The other handwriting. The letters stay real text; the runes are only drawn on top of them.
// Every branch of a stave leaves on one side only, and the branch with the dot on the other, as on the monoliths.
// window.Glyph = { quiet, grow, clear, rune, morph, spread, flick, hush }
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('g-js');

  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
  const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const node = (name, attrs, parent) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.append(n); return n; };
  const px = (n) => n.toFixed(2);

  // ── The twelve runes of the machine, traced from its monoliths (img/g0.webp to g11.webp) ──
  // ring: -1 at the top, 1 at the bottom. h: the branch with its dot [dx, y]. d: branches [dx, y, dy]. dot: the lone dot.
  const RUNES = [
    { ring: 1, h: [31, 35], d: [[-25, 25, 17], [-38, 50, 25]], dot: [30, 112] },
    { ring: -1, h: [-32, 64], d: [[25, 52, 15], [37, 100, 26]] },
    { ring: 1, h: [-27, 64], d: [[25, 52, 15], [37, 105, 21]] },
    { ring: 1, h: [30, 92], d: [[-37, 75, 25], [-25, 98, 20]], dot: [29, 15] },
    { ring: -1, h: [31, 92], d: [[-37, 25, 25], [-26, 50, 17]], dot: [30, 15] },
    { ring: 1, h: [31, 92], d: [[-37, 25, 25], [-25, 75, 17]] },
    { ring: 1, h: [31, 64], d: [[-25, 27, -17], [-25, 75, -15]], dot: [30, 15] },
    { ring: 1, h: [-31, 35], d: [[25, 50, 17], [25, 75, 17], [37, 102, 24]] },
    { ring: -1, h: [31, 92], d: [[-38, 25, 25], [-38, 70, 28], [-25, 98, 18]] },
    { ring: -1, h: [31, 92], d: [[-37, 27, -25], [-37, 50, -23], [-37, 102, -24]] },
    { ring: -1, h: [-31, 92], d: [[37, 75, -23], [37, 100, -22]] },
    { ring: 0, h: [-31, 64], d: [[37, 50, 25], [37, 102, 24], [-34, 37, 0]] },
  ];
  const which = (seed) => Math.abs(Math.trunc(seed || 0)) % 12;
  const line = (g, x0, y0, x1, y1, d) => node('path', { class: 'g-p', pathLength: 1, d: `M${px(x0)} ${px(y0)}L${px(x1)} ${px(y1)}`, style: `--d:${Math.round(d)}ms` }, g);
  const dot = (g, x, y, r, d) => node('circle', { class: 'g-d', cx: px(x), cy: px(y), r: px(r), style: `--d:${Math.round(d)}ms` }, g);
  const ring = (g, x, y, r, d) => node('circle', { class: 'g-p', pathLength: 1, cx: px(x), cy: px(y), r: px(r), style: `--d:${Math.round(d)}ms` }, g);

  /** One of the twelve. Draws itself when it gets the class "on". */
  function rune(seed = 0) {
    const R = RUNES[which(seed)], svg = node('svg', { class: 'g-rune', viewBox: '-48 -10 96 146', 'aria-hidden': 'true', focusable: 'false' });
    line(svg, 0, R.ring < 0 ? 17 : 0, 0, R.ring > 0 ? 109 : 126, 0);
    if (R.ring) ring(svg, 0, R.ring < 0 ? 8 : 118, 9, 130);
    R.d.forEach(([dx, y, dy], i) => line(svg, 0, y, dx, y + dy, 110 + i * 50));
    line(svg, 0, R.h[1], R.h[0], R.h[1], 150);
    dot(svg, R.h[0], R.h[1], 9, 220);
    if (R.dot) dot(svg, R.dot[0], R.dot[1], 7, 260);
    return svg;
  }

  // ── Where the ink of a letter really starts and ends ──
  const inks = new Map();
  let pad;
  function ink(font, ch) {
    const key = `${font}|${ch}`;
    if (inks.has(key)) return inks.get(key);
    if (!pad) { const c = document.createElement('canvas'); c.width = 260; c.height = 220; pad = c.getContext('2d', { willReadFrequently: true }); }
    pad.clearRect(0, 0, 260, 220);
    pad.font = font.replace('SIZE', '100px');
    pad.fillText(ch, 60, 140);
    const { data } = pad.getImageData(0, 0, 260, 220);
    const row = (y) => { const out = []; let from = -1; for (let x = 0; x <= 260; x++) { const o = x < 260 && data[(y * 260 + x) * 4 + 3] > 120; if (o && from < 0) from = x; if (!o && from >= 0) { out.push([(from - 60) / 100, (x - 60) / 100]); from = -1; } } return out; };
    let a = 0, b = 219;
    while (a < 219 && !row(a).length) a++;
    while (b > 0 && !row(b).length) b--;
    const m = pad.measureText(ch), up = m.fontBoundingBoxAscent;
    const found = a >= b ? null : { up: { y: (a + 3 - 140) / 100, runs: row(Math.min(a + 4, b)) }, down: { y: (b - 3 - 140) / 100, runs: row(Math.max(b - 4, a)) }, base: up / (up + m.fontBoundingBoxDescent) };
    inks.set(key, found);
    return found;
  }

  /** Every visible character of an element, with its place on the screen. */
  function letters(el, only) {
    const out = [], range = document.createRange();
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest('svg, .g-layer') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const cs = getComputedStyle(n.parentElement);
      if (cs.display === 'none') continue;
      const font = `${cs.fontStyle} ${cs.fontWeight} SIZE ${cs.fontFamily}`, em = parseFloat(cs.fontSize);
      for (let i = 0; i < n.data.length; i++) {
        const ch = n.data[i];
        if (!/\S/.test(ch) || (only && !only.test(ch))) continue;
        range.setStart(n, i); range.setEnd(n, i + 1);
        const r = range.getClientRects()[0];
        if (r && r.width) out.push({ ch, n, i, r, font, em });
      }
    }
    return out;
  }

  /** The strokes already drawn: a new one never crosses them. */
  class Net {
    constructor() { this.all = []; }
    add(x0, y0, x1, y1, own) { this.all.push([x0, y0, x1, y1, own]); }
    hit(x0, y0, x1, y1, near, own) {
      const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / near));
      for (const [a, b, c, d, o] of this.all) {
        if (o === own) continue;
        if (Math.min(a, c) > Math.max(x0, x1) + near || Math.max(a, c) < Math.min(x0, x1) - near || Math.min(b, d) > Math.max(y0, y1) + near || Math.max(b, d) < Math.min(y0, y1) - near) continue;
        const dx = c - a, dy = d - b, l = dx * dx + dy * dy || 1;
        for (let k = 0; k <= n; k++) {
          const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n, t = Math.min(1, Math.max(0, ((x - a) * dx + (y - b) * dy) / l));
          if (Math.hypot(x - a - t * dx, y - b - t * dy) < near) return true;
        }
      }
      return false;
    }
  }

  /** One stave that leaves (x, y) upwards (-1) or downwards (1), then its branches. Lengths in em. */
  function stave(g, s, em, rnd, t, rich, net) {
    const { x, y, dir, len, own } = s, side = s.side || (rnd() < 0.5 ? -1 : 1), r = 0.065;
    const X = (n) => x + n * em, Y = (n) => y + dir * n * em;
    const looped = len > 0.44 && rnd() < 0.45, top = looped ? len - r * 2 : len;
    line(g, X(0), Y(0), X(0), Y(top), t);
    if (looped) ring(g, X(0), Y(len - r), r * em, t + 170);
    const branch = (at, dx, dy, end) => {                                    // shorter if something is in the way, or not at all
      for (const f of [1, 0.78, 0.6]) {
        const a = [X(0), Y(at), X(dx * f), Y(at + dy * f)];
        if (net.hit(X(dx * f * 0.3), Y(at + dy * f * 0.3), a[2] + (end ? Math.sign(dx) * 0.05 * em : 0), a[3], 0.085 * em, own)) continue;
        net.add(...a, own); line(g, ...a, t + 130 + at * 90); if (end) dot(g, a[2], a[3], 0.06 * em, t + 260 + at * 90);
        return true;
      }
      return false;
    };
    const lean = len < 0.4 || rnd() < 0.74 ? -1 : 1, gap = 0.17 + 0.05 * rnd(), n = len < 0.3 ? 1 : Math.min(4, 1 + Math.floor(rnd() * (0.8 + rich * 0.32) * Math.min(1.8, len + 0.7)));
    const high = lean > 0 ? top - 0.2 : top - (looped ? 0.03 : 0.01), taken = [];
    for (let k = 0; k < n; k++) {
      const at = high - k * gap, l = Math.min(0.17 + 0.09 * rnd(), lean < 0 ? at / 0.72 : 1);
      if (at < 0.05 || l < 0.1) break;
      if (branch(at, side * l, lean * l * 0.68)) taken.push(at);
    }
    if (len > 0.46 && rnd() < 0.8) {
      const at = top * (0.3 + 0.35 * rnd());
      if (taken.every((v) => Math.abs(v - at) > 0.05)) branch(at, -side * (0.18 + 0.07 * rnd()), 0, true);
    }
    if (len > 0.4 && rnd() < 0.25 && !net.hit(X(-side * 0.17), Y(top - 0.03), X(-side * 0.17), Y(top - 0.02), 0.1 * em, own)) dot(g, X(-side * 0.17), Y(top - 0.03), 0.045 * em, t + 360);
  }

  // ── grow: runes on a piece of text ──
  const LEVEL = [null,
    { share: 0, len: [0.26, 0.36], both: 0 },
    { share: 0.13, len: [0.2, 0.46], both: 0 },
    { share: 0.3, len: [0.24, 0.72], both: 0.12 },
    { share: 0.58, len: [0.32, 1.25], both: 0.32 },
    { share: 0.95, len: [0.4, 2.1], both: 0.7 }];
  const PLAIN = /[a-suB-JL-SU0-9\u00c0-\u024f]/;       // not t, v, w, x, y, A, T…: a stave would turn them into another sign
  const grown = new Map();
  const host = (el) => { if (getComputedStyle(el).position === 'static') el.classList.add('g-host'); };

  function draw(el, level, animate, delay) {
    grown.get(el)?.svg?.remove();
    host(el);
    const svg = node('svg', { class: 'g-ink', width: 1, height: 1, 'aria-hidden': 'true', focusable: 'false' }), all = letters(el, PLAIN);
    if (!all.length) return { svg, time: 0 };
    el.append(svg);
    const o = svg.getBoundingClientRect(), L = LEVEL[level], rnd = dice(hash(el.textContent) + level * 977), net = new Net();
    const em = all[0].em, lh = (parseFloat(getComputedStyle(el).lineHeight) || em * 1.6) / em;
    const first = Math.min(...all.map((l) => l.r.top)), last = Math.max(...all.map((l) => l.r.top));
    svg.style.strokeWidth = `${px(em * (level > 3 ? 0.05 : 0.058))}px`;
    const few = level === 1 ? new Set([Math.floor(all.length * (0.35 + rnd() * 0.3)), all.length > 24 ? Math.floor(all.length * (0.72 + rnd() * 0.2)) : -1]) : null;
    let long = false, since = 0, t = 0;
    const staves = [];
    letters(el, /[a-zA-Z0-9]/).forEach((l) => {                              // the tall and the deep parts of the letters are strokes too
      const k = ink(l.font, l.ch);
      if (!k) return;
      const base = l.r.top + l.r.height * k.base - o.top, stem = (runs, a, b) => runs.forEach((q) => { const x = l.r.left - o.left + (q[0] + q[1]) / 2 * l.em; net.add(x, base + a * l.em, x, base + b * l.em, `${l.r.left}|${l.r.top}`); });
      if (k.up.y < -0.6) stem(k.up.runs, k.up.y, -0.5);
      if (k.down.y > 0.1) stem(k.down.runs, 0, k.down.y);
    });
    all.forEach((l, i) => {
      if (few ? !few.has(i) : rnd() > L.share + since * 0.05) { since++; return; }
      since = 0;
      const k = ink(l.font, l.ch);
      if (!k) return;
      const base = l.r.top + l.r.height * k.base - o.top;
      (rnd() < L.both ? [-1, 1] : [rnd() < 0.62 ? -1 : 1]).forEach((dir) => {
        const a = dir < 0 ? k.up : k.down, run = a.runs[Math.floor(rnd() * a.runs.length)];
        if (!run) return;
        const wide = run[1] - run[0], x = l.r.left - o.left + ((run[0] + run[1]) / 2 + (wide > 0.16 ? (rnd() - 0.5) * (wide - 0.12) : 0)) * l.em, y = base + a.y * l.em;
        // Between two lines a stave stays in the white; at the edges of the text it is free.
        const free = dir < 0 ? l.r.top <= first + 2 : l.r.top >= last - 2, white = dir < 0 ? lh + a.y - 0.26 : lh - a.y - 0.78;
        long = !long;                                                       // a long one, a short one: never a comb
        const [m, M] = L.len;
        let len = Math.min(free ? 9 : Math.max(0.12, white), long ? m + (M - m) * (0.45 + 0.55 * rnd()) : m + (M - m) * 0.4 * rnd());
        const own = `${l.r.left}|${l.r.top}`;
        while (len > 0.12 && net.hit(x, y, x, y + dir * len * l.em, 0.13 * l.em, own)) len *= 0.7;
        if (len <= 0.12) return;
        net.add(x, y, x, y + dir * len * l.em, own);
        staves.push({ x, y, dir, len, own, em: l.em, t });
      });
      t += Math.min(70, 1500 / (all.length * Math.max(0.1, L.share)));
    });
    staves.forEach((s) => stave(node('g', {}, svg), s, s.em, rnd, delay + s.t, level, net));
    if (animate) { svg.getBoundingClientRect(); requestAnimationFrame(() => svg.classList.add('on')); } else svg.classList.add('g-still', 'on');
    return { svg, time: animate ? delay + t + 800 : 0 };
  }

  const again = 'ResizeObserver' in window ? new ResizeObserver((all) => all.forEach(({ target }) => {
    const g = grown.get(target), w = Math.round(target.getBoundingClientRect().width);
    if (!g || g.w === w) return;
    g.w = w; g.svg = draw(target, g.level, false, 0).svg;
  })) : null;

  function grow(el, level = 1, { animate = true, delay = 0 } = {}) {
    level = Math.min(5, Math.max(1, Math.round(level)));
    const { svg, time } = draw(el, level, animate && !quiet, delay);
    grown.set(el, { level, svg, w: Math.round(el.getBoundingClientRect().width) });
    again?.observe(el);
    return wait(time);
  }
  function clear(el) {
    grown.get(el)?.svg?.remove();
    grown.delete(el);
    again?.unobserve(el);
  }
  // A font that arrives late moves every letter.
  const fonts = () => { inks.clear(); grown.forEach((g, el) => { g.svg = draw(el, g.level, false, 0).svg; }); };
  document.fonts?.ready.then(fonts);
  document.fonts?.addEventListener?.('loadingdone', fonts);

  // ── Letters made invisible without touching the layout ──
  const canHide = 'highlights' in (window.CSS || {}) && typeof Highlight === 'function';
  const off = canHide ? new Highlight() : null;
  if (canHide) CSS.highlights.set('g-off', off);
  const spot = (l) => { const r = document.createRange(); r.setStart(l.n, l.i); r.setEnd(l.n, l.i + 1); return r; };
  const middle = (r, k, em) => r.top + r.height * (k ? k.base : 0.8) - em * 0.36;

  /** Puts a rune exactly over a letter, inside a layer. */
  function over(layer, l, seed, scale) {
    const o = layer.getBoundingClientRect(), box = document.createElement('span');
    box.className = 'g-r';
    box.style.cssText = `left:${px(l.r.left + l.r.width / 2 - o.left)}px;top:${px(middle(l.r, ink(l.font, l.ch), l.em) - o.top)}px;font-size:${px(l.em * scale)}px`;
    box.append(rune(seed));
    layer.append(box);
    return box;
  }
  const layerIn = (el) => { host(el); const s = document.createElement('span'); s.className = 'g-layer'; s.setAttribute('aria-hidden', 'true'); el.append(s); return s; };

  // ── morph: one text twists into another ──
  async function morph(el, text, { step = 90 } = {}) {
    clear(el);
    if (quiet) { el.textContent = text; return; }
    const label = el.getAttribute('aria-label'), old = el.textContent, css = el.style.cssText;
    const measure = () => { const b = el.getBoundingClientRect(); return { w: b.width, h: b.height, list: letters(el).map((l) => ({ ch: l.ch, em: l.em, k: ink(l.font, l.ch), x: l.r.left - b.left - el.clientLeft, y: l.r.top - b.top - el.clientTop, w: l.r.width, h: l.r.height })) }; };
    const A = measure();
    el.textContent = text;
    const B = measure();
    if (!A.list.length || !B.list.length) return;
    el.setAttribute('aria-label', old);
    el.textContent = '\u200b';                                               // keeps the baseline, so that nothing around moves
    el.classList.add('g-morphing');
    Object.assign(el.style, { width: `${px(A.w)}px`, height: `${px(A.h)}px`, boxSizing: 'border-box' });
    if (getComputedStyle(el).display === 'inline') Object.assign(el.style, { display: 'inline-block', lineHeight: `${px(A.h)}px` });
    const layer = layerIn(el), rnd = dice(hash(old + text)), em = A.list[0].em;
    const letter = (l) => { const s = document.createElement('span'); s.className = 'g-l'; s.textContent = l.ch; s.style.cssText = `left:${px(l.x)}px;top:${px(l.y)}px;width:${px(l.w)}px;height:${px(l.h)}px;line-height:${px(l.h)}px`; layer.append(s); return s; };
    const place = (l) => ({ x: l.x + l.w / 2, y: l.y + l.h * (l.k ? l.k.base : 0.8) - l.em * 0.36 });
    let was = -1;
    // The runes need more room than the letters: they stand wider than the button, one high, one low.
    const room = Math.min(innerWidth - 20, Math.max(A.w * 1.5, A.w + em * 5)), pitch = Math.min(em * 1.3, (room - em) / A.list.length), centre = A.w / 2 - el.clientLeft;
    const stand = (l, i) => { const o = place(l), size = Math.min(2.5, pitch / em * 1.62) * [1, 1.16, 0.92, 1.24][i % 4], p = { x: centre + (i - (A.list.length - 1) / 2) * pitch, y: o.y + (i % 2 ? 0.3 : -0.3) * em * size * 0.55 }, b = document.createElement('span'); let s; do s = Math.floor(rnd() * 12); while (s === was); was = s; b.className = 'g-r'; b.style.cssText = `left:${px(p.x)}px;top:${px(p.y)}px;font-size:${px(em * size)}px`; b.append(rune(s)); layer.append(b); b.animate([{ left: `${px(o.x)}px`, top: `${px(o.y)}px` }, { left: `${px(p.x)}px`, top: `${px(p.y)}px` }], { duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)' }); return { b, p, size, side: Math.sign(RUNES[s].d[0][0]) }; };

    // 1. The letters twist, one by one, and a rune stands where each of them was.
    const spans = A.list.map(letter), runes = [];
    for (let i = 0; i < spans.length; i++) {
      const turn = i % 2 ? -1 : 1;
      spans[i].animate([{ transform: 'none', opacity: 1 }, { transform: `rotate(${turn * 28}deg) skewX(${turn * -24}deg) scale(1.1, 1.35)`, opacity: 1, offset: 0.55 }, { transform: `rotate(${turn * 80}deg) scale(.2, 1.7)`, opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' });
      const s = stand(A.list[i], i);
      runes.push(s);
      setTimeout(() => s.b.firstChild.classList.add('on'), 170);
      await wait(step);
    }
    await wait(420);

    // 2. A silence. Only the staves go on growing, out of the button.
    const g = node('svg', { class: 'g-ink', width: 1, height: 1 }, layer), net = new Net(), more = [];
    g.style.strokeWidth = `${px(em * 0.075)}px`;
    runes.forEach((s, i) => { const h = em * s.size, own = i; net.add(s.p.x, s.p.y - h * 0.43, s.p.x, s.p.y + h * 0.43, own); });
    runes.forEach((s, i) => {
      const dir = i % 2 ? 1 : -1, y = s.p.y + dir * em * s.size * 0.43;
      let len = 0.8 + rnd() * 1.7;
      while (len > 0.2 && net.hit(s.p.x, y, s.p.x, y + dir * len * em, 0.2 * em, i)) len *= 0.7;
      net.add(s.p.x, y, s.p.x, y + dir * len * em, i);
      more.push({ x: s.p.x, y, dir, len, own: i, side: s.side });
    });
    more.forEach((s) => stave(g, s, em, rnd, rnd() * 260, 5, net));
    g.getBoundingClientRect();
    requestAnimationFrame(() => g.classList.add('on'));
    await wait(1150);

    // 3. The runes take their new places. The button follows them.
    g.classList.add('g-gone');
    el.setAttribute('aria-label', text);
    const move = { duration: 460, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }, n = B.list.length, m = runes.length, small = Math.min(1.4, (B.list[n - 1].x + B.list[n - 1].w - B.list[0].x) / n / em * 1.7);
    const size = [el.animate([{ width: `${px(A.w)}px`, height: `${px(A.h)}px` }, { width: `${px(B.w)}px`, height: `${px(B.h)}px` }], move)];
    const next = B.list.map((l, i) => {
      const from = runes[Math.min(m - 1, Math.floor(i * m / n))], p = place(l), b = from.b.isConnected && !from.used ? from.b : from.b.cloneNode(true);
      from.used = true;
      if (!b.isConnected) layer.append(b);
      b.animate([{ left: `${px(from.p.x)}px`, top: `${px(from.p.y)}px`, fontSize: `${px(em * from.size)}px` }, { left: `${px(p.x)}px`, top: `${px(p.y)}px`, fontSize: `${px(em * small)}px` }], move);
      return b;
    });
    runes.forEach((s) => { if (!s.used) s.b.remove(); });
    await wait(640);

    // 4. They turn over, and they are letters.
    const born = B.list.map((l) => { const s = letter(l); s.style.opacity = 0; return s; });
    let end;
    for (let i = 0; i < n; i++) {
      next[i].animate([{ transform: 'translate(-50%,-50%) scaleY(1)' }, { transform: 'translate(-50%,-50%) scaleY(0)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' });
      end = born[i].animate([{ transform: 'scaleY(0)', opacity: 1 }, { transform: 'scaleY(1.22)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 210, delay: 110, easing: 'ease-out', fill: 'forwards' });
      await wait(Math.max(34, step * 0.62));
    }
    await end.finished;
    size.forEach((a) => a.cancel());
    el.classList.remove('g-morphing');
    el.style.cssText = css;
    el.textContent = text;
    if (label === null) el.removeAttribute('aria-label');
  }

  // ── spread: the same hand, over a whole surface ──
  // Staves stand on a grid. Their branches leave on one side; a long one ends where another stave starts.
  // A stave born from a branch goes on in the same direction, with the same side and the same slope: no arrow, no fork, no hook.
  function spread(container, { x, y, count = 90, duration = 6000, seed = 7 } = {}) {
    host(container);
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), kept = document.createElement('canvas'), keep = kept.getContext('2d');
    canvas.className = 'g-spread';
    canvas.setAttribute('aria-hidden', 'true');
    container.append(canvas);
    let W, H, unit, all, last, colour, drawn, resolve, stopped = false, from;
    const done = new Promise((ok) => { resolve = ok; });

    function plan() {
      const box = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), rnd = dice(seed);
      W = box.width || 1; H = box.height || 1;
      from = from || [(x ?? W / 2) / W, (y ?? H / 2) / H];
      [canvas, kept].forEach((c) => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
      [ctx, keep].forEach((c) => { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineCap = 'round'; });
      unit = Math.min(38, Math.max(13, Math.sqrt((W * H) / (count * 15))));
      const ox = from[0] * W, oy = from[1] * H, used = new Set(), at = (i, j) => [ox + i * unit, oy + j * unit], key = (i, j) => `${i},${j}`;
      const inside = (i, j) => { const [a, b] = at(i, j); return a > -unit && a < W + unit && b > -unit && b < H + unit; };
      const empty = (i, j) => inside(i, j) && !used.has(key(i, j));
      const queue = [];
      all = [];
      // A stave from (i, j): how far it can go, its strokes, and the staves that its long branches will feed.
      const build = ({ i, j, dir, t, gen, side }) => {
        const linked = !!side;
        let len = 0;
        const goal = 3 + Math.floor(rnd() * (gen < 3 ? 7 : 5));
        while (len < goal && empty(i, j + dir * (len + 1)) && !used.has(`v${key(i - 1, j + dir * (len + 1))}`) && !used.has(`v${key(i + 1, j + dir * (len + 1))}`)) len++;
        if (len < 2) return false;
        for (let k = linked ? 1 : 0; k <= len; k++) { used.add(key(i, j + dir * k)); used.add(`v${key(i, j + dir * k)}`); }
        side = side || (i && rnd() < 0.8 ? Math.sign(i) : rnd() < 0.5 ? -1 : 1);
        const s = { gen, line: [], dots: [], rings: [], t0: t };
        const c = rnd(), stop = c < 0.42 ? len - 0.44 : len, [px0, py0] = at(i, j);
        const L = (a, b, c2, d, t0, t1) => s.line.push([px0 + a * unit, py0 + b * unit, px0 + c2 * unit, py0 + d * unit, t0, t1]);
        L(0, 0, 0, dir * stop, t, t + len);
        if (c < 0.42) s.rings.push([px0, py0 + dir * (len - 0.22) * unit, t + len]); else if (c < 0.6) s.dots.push([px0, py0 + dir * len * unit, 0.16, t + len]);
        const lean = linked || rnd() < 0.8 ? dir : -dir, heights = [];
        for (let k = len - (lean === dir ? 1 : 0); k >= 1 && heights.length < 4; k -= rnd() < 0.55 ? 1 : 2) {
          const b = j + dir * k;
          let far = 0;
          const want = lean === dir && gen < 8 && rnd() < 0.66 ? 2 + Math.floor(rnd() * 3) : 0;
          while (far < want && empty(i + side * (far + 1), b + lean * (far + 1)) && !used.has(`x${2 * i + side * (2 * far + 1)},${2 * b + lean * (2 * far + 1)}`)) far++;
          if (far >= 2) {
            for (let q = 1; q <= far; q++) { used.add(key(i + side * q, b + lean * q)); used.add(`x${2 * i + side * (2 * q - 1)},${2 * b + lean * (2 * q - 1)}`); }
            L(0, dir * k, side * far, dir * k + lean * far, t + k, t + k + far);
            queue.push({ i: i + side * far, j: b + lean * far, dir: lean, t: t + k + far, gen: gen + 1, side });
            heights.push(k);
          } else if (empty(i + side, b) && empty(i + side, b + lean)) {
            L(0, dir * k, side * 0.72, dir * k + lean * 0.72, t + k, t + k + 1.5);
            used.add(key(i + side, b + lean));
            heights.push(k);
          }
        }
        const k = 1 + Math.floor(rnd() * (len - 1));
        if (len > 2 && !heights.includes(k) && empty(i - side, j + dir * k)) {
          used.add(key(i - side, j + dir * k));
          L(0, dir * k, -side * 0.6, dir * k, t + k, t + k + 1.5);
          s.dots.push([px0 - side * 0.6 * unit, py0 + dir * k * unit, 0.15, t + k + 1.5]);
        }
        if (rnd() < 0.2 && empty(i - side, j + dir * len)) { used.add(key(i - side, j + dir * len)); s.dots.push([px0 - side * 0.7 * unit, py0 + dir * (len - 0.1) * unit, 0.1, t + len + 1]); }
        s.t1 = Math.max(...s.line.map((l) => l[5])) + 3;
        all.push(s);
        return true;
      };
      [[0, 0, -1], [-2, 1, 1], [2, -1, 1], [-4, -2, -1], [4, 0, -1], [-6, 1, 1], [6, 2, 1]].forEach(([i, j, dir], n) => queue.push({ i, j, dir, t: n * 0.8, gen: 0 }));
      const wide = Math.ceil(Math.max(ox, W - ox) / unit), tall = Math.ceil(Math.max(oy, H - oy) / unit), most = count * 3;
      let tries = 0;
      while (all.length < most) {
        queue.sort((a, b) => a.t - b.t);
        const s = queue.shift();
        if (s) { build(s); continue; }
        if (++tries > 900) break;
        // Nothing left to feed: a rune of its own, further out, when the others have come that far.
        const i = Math.round((rnd() * 2 - 1) * wide), j = Math.round((rnd() * 2 - 1) * tall);
        if (empty(i, j) && !used.has(`v${key(i - 1, j)}`) && !used.has(`v${key(i + 1, j)}`)) build({ i, j, dir: rnd() < 0.5 ? -1 : 1, t: Math.hypot(i, j) * 1.15 + 4, gen: 2 + Math.round(4 * Math.min(1, Math.hypot(i, j) / Math.hypot(wide, tall) * 1.5)) });
      }
      last = Math.max(1, ...all.map((s) => s.t1));
      colour = ''; drawn = -1;
    }
    function trace(c, s, now) {
      const part = (t0, t1) => Math.min(1, Math.max(0, (now - t0) / (t1 - t0)));
      c.globalAlpha = Math.max(0.34, 1 - s.gen * 0.12); c.lineWidth = Math.max(1, unit * Math.max(0.05, 0.12 - s.gen * 0.014));
      c.beginPath();
      s.line.forEach(([a, b, d, e, t0, t1]) => { const f = part(t0, t1); if (f > 0) { c.moveTo(a, b); c.lineTo(a + (d - a) * f, b + (e - b) * f); } });
      s.rings.forEach(([a, b, t]) => { const f = part(t, t + 2.5); if (f > 0) { c.moveTo(a + unit * 0.22, b); c.arc(a, b, unit * 0.22, 0, Math.PI * 2 * f); } });
      c.stroke();
      c.beginPath();
      s.dots.forEach(([a, b, r, t]) => { const f = part(t, t + 1.5); if (f > 0) { c.moveTo(a, b); c.arc(a, b, unit * r * f, 0, 7); } });
      c.fill();
      c.globalAlpha = 1;
    }
    function frame(p) {
      const now = last * p ** 1.25, tint = getComputedStyle(canvas).color;
      if (tint !== colour) {                                                  // the scene may change its colour while the runes grow
        keep.save(); keep.setTransform(1, 0, 0, 1, 0, 0); keep.globalCompositeOperation = 'source-in'; keep.fillStyle = tint; keep.fillRect(0, 0, kept.width, kept.height); keep.restore();
        colour = tint; drawn = -1; [ctx, keep].forEach((c) => { c.strokeStyle = tint; c.fillStyle = tint; });
      }
      if (drawn === p) return;
      drawn = p;
      const open = [];
      all.forEach((s) => { if (s.kept) return; if (now >= s.t1) { trace(keep, s, now); s.kept = true; } else if (now > s.t0) open.push(s); });
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(kept, 0, 0); ctx.restore();
      open.forEach((s) => trace(ctx, s, now));
    }
    let p = quiet || !duration ? 1 : 0, before;
    plan(); frame(p);
    if (p === 1) resolve();
    const tick = (time) => {
      if (!canvas.isConnected) { resolve(); return; }
      if (!stopped && p < 1) { p = Math.min(1, p + Math.min(60, time - (before ?? time)) / duration); if (p === 1) resolve(); }
      before = time;
      frame(p);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    if ('ResizeObserver' in window) new ResizeObserver(() => { const b = canvas.getBoundingClientRect(); if (canvas.isConnected && b.width && (Math.abs(b.width - W) > 1 || Math.abs(b.height - H) > 1)) { plan(); frame(p); } }).observe(canvas);
    return { done, el: canvas, stop: (remove) => { stopped = true; if (remove) canvas.remove(); resolve(); } };
  }

  // ── On the page ──
  /** Calls once the element has stayed in front of the reader for a while. */
  function reached(el, ms, then) {
    if (!('IntersectionObserver' in window)) { then(); return; }
    let timer;
    const eye = new IntersectionObserver((all) => all.forEach((e) => {
      clearTimeout(timer);
      if (e.isIntersecting) timer = setTimeout(() => { eye.disconnect(); then(); }, ms);
    }), { rootMargin: '0px 0px -14% 0px', threshold: 0.35 });
    eye.observe(el);
  }

  document.querySelectorAll('.hers').forEach((el) => reached(el, 1200, async () => {
    el.classList.add('g-seen');
    if (!quiet) await wait(1300);
    grow(el, Number(el.dataset.l) || 1);
  }));

  // A sentence that is written again while it is being read.
  async function rewrite(el, was, now) {
    if (quiet || !canHide) { el.classList.add('g-after'); return; }
    const layer = layerIn(el), a = letters(was), step = Math.min(70, 1900 / a.length), first = [];
    for (let i = 0; i < a.length; i++) {
      const box = over(layer, a[i], hash(a[i].ch) + i * 5, 0.92), r = spot(a[i]);
      box.firstChild.classList.add('on');
      off.add(r);
      first.push({ box, r });
      await wait(step);
    }
    await wait(520);
    el.classList.add('g-after');
    first.forEach((f) => off.delete(f.r));
    const b = letters(now), hid = b.map((l) => { const r = spot(l); off.add(r); return r; }), old = first.map((f) => f.box), o = layer.getBoundingClientRect();
    const next = b.map((l, i) => {
      const box = i < old.length ? old[i] : over(layer, l, hash(l.ch) + i * 5, 0.92);
      box.style.transition = 'left .38s cubic-bezier(.7,0,.2,1), top .38s cubic-bezier(.7,0,.2,1)';
      box.style.left = `${px(l.r.left + l.r.width / 2 - o.left)}px`;
      box.style.top = `${px(middle(l.r, ink(l.font, l.ch), l.em) - o.top)}px`;
      requestAnimationFrame(() => box.firstChild.classList.add('on'));
      return box;
    });
    layer.classList.add('g-new');
    old.slice(b.length).forEach((box) => box.firstChild.classList.remove('on'));
    await wait(560);
    for (let i = 0; i < b.length; i++) { off.delete(hid[i]); next[i].classList.add('g-turn'); await wait(Math.min(45, 1300 / b.length)); }
    await wait(300);
    layer.remove();
  }
  document.querySelectorAll('.edit').forEach((el) => {
    const was = el.querySelector('del'), now = el.querySelector('ins');
    if (!was || !now) return;
    const box = getComputedStyle(el).display === 'inline' ? el.parentElement : el, prop = getComputedStyle(box).display === 'table-cell' ? 'height' : 'minHeight';
    let w = 0;
    const reserve = () => {                                                  // the taller of the two texts, so that nothing below moves
      const width = Math.round(box.getBoundingClientRect().width), after = el.classList.contains('g-after');
      if (!width || width === w) return;
      w = width; box.style[prop] = '';
      const heights = [false, true].map((v) => { el.classList.toggle('g-after', v); return box.getBoundingClientRect().height; });
      el.classList.toggle('g-after', after);
      box.style[prop] = `${Math.ceil(Math.max(...heights))}px`;
    };
    reserve();
    if ('ResizeObserver' in window) new ResizeObserver(reserve).observe(box);
    document.fonts?.ready.then(() => { w = 0; reserve(); });
    reached(el, 2500, () => rewrite(el, was, now));
  });

  // What the reader finds on the way back.
  const corrections = document.getElementById('corrections');
  if (corrections && 'IntersectionObserver' in window) {
    const eye = new IntersectionObserver((all) => {
      if (!all.some((e) => e.isIntersecting)) return;
      eye.disconnect();
      document.querySelectorAll('[data-later]').forEach((el) => { el.textContent = el.dataset.later; });
    });
    eye.observe(corrections);
  }

  // From time to time, one letter. Then it is normal again.
  let hushed = false, read = 0, next = 38 + Math.random() * 8, late = false, busy = false;
  const between = () => (late ? 10 + Math.random() * 15 : 25 + Math.random() * 35);
  const NO = 'a, button, nav, .toc, dialog, .hers, .edit, .finale, .status, .signal, .screen, .paper, figure, summary, [inert], [aria-hidden="true"]';
  function flick() {
    if (!canHide || busy || quiet) return false;
    const h = innerHeight, near = [...document.querySelectorAll('main p, main li, main td, main dd')].filter((p) => {
      const r = p.getBoundingClientRect();
      return r.top < h * 0.66 && r.bottom > h * 0.3 && r.width && p.textContent.trim().length > 30 && !p.closest(NO) && !p.querySelector('p');
    });
    if (!near.length) return false;
    const p = near[Math.floor(Math.random() * near.length)];
    const pool = letters(p, /[abdeghknopqsuvxyzR-Z]/).filter((l) => l.r.top > h * 0.28 && l.r.bottom < h * 0.68 && !l.n.parentElement.closest('a, .r, .hers, .edit'));
    if (pool.length < 12) return false;
    const k = Math.floor(Math.random() * pool.length), pick = [pool[k]];
    if (Math.random() < 0.4) pick.push(pool[(k + 3 + Math.floor(Math.random() * 5)) % pool.length]);
    busy = true;
    const layer = document.createElement('div');
    layer.className = 'g-layer g-flick';
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
    const spots = pick.map((l) => {
      const box = over(layer, l, Math.floor(Math.random() * 12), 0.98), r = spot(l);
      box.style.color = getComputedStyle(l.n.parentElement).color;
      box.firstChild.classList.add('on');
      off.add(r);
      return r;
    });
    setTimeout(() => { layer.remove(); spots.forEach((r) => off.delete(r)); busy = false; }, 130 + Math.random() * 90);
    return true;
  }
  if (!quiet && canHide) {
    const night = document.getElementById('night');
    setInterval(() => {
      if (document.hidden || hushed || document.querySelector('dialog[open]')) return;
      const dark = !!night && night.getBoundingClientRect().top < innerHeight / 2;
      if (dark !== late) { late = dark; if (dark) next = Math.min(next, read + 6 + Math.random() * 10); }
      read += 0.5;
      if (read >= next) next = read + (flick() ? between() : 3);
    }, 500);
  }

  window.Glyph = { quiet, grow, clear, rune, morph, spread, flick, hush: (yes = true) => { hushed = !!yes; } };
})();
