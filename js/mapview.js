// Draws the map (SVG), handles pan / zoom / tap. Knows nothing about questions.
import cfg from './config.js';
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};

export function createMap(svg, wrap, onPick) {
  let mode = null, P = null, vb = [0, 0, 100, 100], geo = null, overlays = { lines: [], points: [] };
  let groups = {}, targets = new Map(), shapeLabels = [], pointEls = [], fullNames = false, selected = null;

  const X = lon => (lon - P.lon0) * P.xs, Y = lat => (P.lat0 - lat) * P.ys;
  const pt = c => X(c[0]).toFixed(1) + ',' + Y(c[1]).toFixed(1);
  const ring = a => 'M' + a.map(pt).join('L');
  function pathOf(g, close) {
    const z = close ? 'Z' : '';
    switch (g.type) {
      case 'Polygon': return g.coordinates.map(r => ring(r) + z).join('');
      case 'MultiPolygon': return g.coordinates.map(p => p.map(r => ring(r) + z).join('')).join('');
      case 'LineString': return ring(g.coordinates);
      case 'MultiLineString': return g.coordinates.map(ring).join('');
      default: return '';
    }
  }
  function centroid(g) {   // centre of the biggest part (so islands / exclaves don't pull the label away)
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    let best = null, ba = -1;
    for (const p of polys) {
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const c of p[0]) { a0 = Math.min(a0, c[0]); a1 = Math.max(a1, c[0]); b0 = Math.min(b0, c[1]); b1 = Math.max(b1, c[1]); }
      const ar = (a1 - a0) * (b1 - b0);
      if (ar > ba) { ba = ar; best = [(a0 + a1) / 2, (b0 + b1) / 2]; }
    }
    return best;
  }
  const add = (name, e) => { if (!targets.has(name)) targets.set(name, []); targets.get(name).push(e); };

  function build() {
    svg.innerHTML = ''; targets = new Map(); shapeLabels = []; pointEls = []; groups = {};
    svg.setAttribute('class', mode);
    const g = id => (groups[id] = el('g', { 'data-layer': id }, svg));
    // order = drawing order (bottom to top)
    if (mode === 'india') {
      const nb = g('neighbours');
      for (const f of geo.neighbours.features) {
        el('path', { class: 'nb', d: pathOf(f.geometry, true) }, nb);
        if (cfg.countryLabels.includes(f.properties.name)) {
          const c = centroid(f.geometry), t = el('text', { class: 'lbl country', x: X(c[0]), y: Y(c[1]) }, nb);
          t.textContent = f.properties.name.toUpperCase();
        }
      }
    }
    const sh = g('shapes');
    const feats = mode === 'india' ? geo.states.features : geo.world.features;
    const labels = g('names');
    for (const f of feats) {
      const name = f.properties.name, p = el('path', { class: 'shape', d: pathOf(f.geometry, true), 'data-name': name }, sh);
      add(name, p);
      const short = cfg.abbr[name];
      if (mode === 'world' || short) {
        const c = centroid(f.geometry), t = el('text', { class: 'lbl', x: X(c[0]), y: Y(c[1]) }, labels);
        t.textContent = mode === 'world' ? name : short; t._full = name; t._short = short;
        shapeLabels.push(t); add(name, t);
      }
    }
    if (mode === 'india') {
      const rv = g('rivers');
      for (const f of geo.rivers.features) el('path', { class: 'river', d: pathOf(f.geometry, false) }, rv);
    }
    const gr = g('grid'), step = P.gridStep;
    for (let a = -90 + step; a < 90; a += step) { el('line', { class: 'grid', x1: -2000, x2: 3000, y1: Y(a), y2: Y(a) }, gr); }
    for (let o = -180 + step; o < 360; o += step) { el('line', { class: 'grid', y1: -2000, y2: 3000, x1: X(o), x2: X(o) }, gr); }
    gr._labels = [];
    if (mode === 'india') {
      for (const ln of overlays.lines) {
        const lg = g(ln.layer), lat = ln.axis === 'lat';
        const a = lat ? { x1: -2000, x2: 3000, y1: Y(ln.value), y2: Y(ln.value) } : { y1: -2000, y2: 3000, x1: X(ln.value), x2: X(ln.value) };
        const l = el('line', { class: 'refline', stroke: ln.color, ...a }, lg);
        const hit = el('line', { class: 'hit', 'data-name': ln.name, ...a }, lg);
        const t = el('text', { class: 'lbl small', x: lat ? X(61) : X(ln.value) + 2, y: lat ? Y(ln.value) - 2 : 12 }, lg);
        t.textContent = ln.label; t.style.fill = ln.color;
        add(ln.name, l);
      }
      const pg = g('points');
      for (const p of overlays.points) {
        const c = el('circle', { class: 'point', cx: X(p.lon), cy: Y(p.lat), r: 4, 'data-name': p.name }, pg);
        el('circle', { cx: X(p.lon), cy: Y(p.lat), r: 12, fill: 'transparent', 'data-name': p.name }, pg);
        const t = el('text', { class: 'lbl small', x: X(p.lon) + 6, y: Y(p.lat) + 2 }, pg); t.textContent = p.name;
        pointEls.push(c); add(p.name, c);
      }
    }
    applyScale();
  }

  // ---- view ----
  function setView() { svg.setAttribute('viewBox', vb.join(' ')); }
  function fit() {
    const r = wrap.getBoundingClientRect(), v = P.view, a = r.width / r.height;
    vb = [v[0], v[1], v[2], v[2] / a];
    if (vb[3] < v[3]) { vb[3] = v[3]; vb[2] = v[3] * a; vb[0] = v[0] - (vb[2] - v[2]) / 2; }
    setView(); applyScale();
  }
  function applyScale() {
    const w = wrap.getBoundingClientRect().width || 360, k = vb[2] / w;   // map units per screen pixel
    svg.style.setProperty('--fs', Math.min(10 * k, 9) + 'px');
    pointEls.forEach(c => c.setAttribute('r', Math.max(2, 4.5 * k)));
    if (mode === 'india') {
      const full = vb[2] < cfg.fullNameBelowWidth;
      if (full !== fullNames) { fullNames = full; shapeLabels.forEach(t => t.textContent = full ? t._full : t._short); }
    }
  }
  function zoom(f, cx, cy) {
    const r = wrap.getBoundingClientRect(); cx = cx ?? r.width / 2; cy = cy ?? r.height / 2;
    const px = vb[0] + vb[2] * cx / r.width, py = vb[1] + vb[3] * cy / r.height, nw = Math.max(6, Math.min(1500, vb[2] * f)), s = nw / vb[2];
    vb = [px - (px - vb[0]) * s, py - (py - vb[1]) * s, nw, vb[3] * s]; setView(); applyScale();
  }
  // pointer handling: drag = pan, two fingers = pinch, wheel = zoom, short tap = pick
  const ptr = new Map(); let moved = 0, pinch = 0;
  wrap.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; });
  wrap.addEventListener('pointermove', e => {
    const o = ptr.get(e.pointerId); if (!o) return;
    const r = wrap.getBoundingClientRect();
    if (ptr.size === 1) {
      const dx = e.clientX - o[0], dy = e.clientY - o[1]; moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 8) { vb[0] -= dx * vb[2] / r.width; vb[1] -= dy * vb[3] / r.height; setView(); }
    }
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); moved += 20;
      if (pinch) zoom(pinch / d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
      pinch = d;
    }
  });
  const end = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = 0; };
  wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
  wrap.addEventListener('wheel', e => { e.preventDefault(); const r = wrap.getBoundingClientRect(); zoom(e.deltaY > 0 ? 1.15 : .87, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  wrap.addEventListener('click', e => { if (moved > 8) return; const n = e.target.closest('[data-name]'); if (n) onPick(n.dataset.name); });
  addEventListener('resize', () => mode && fit());

  // ---- public API ----
  return {
    setGeo(g, o) { geo = g; overlays = o; },
    setMode(m) { if (m === mode) return; mode = m; P = cfg.modes[m]; fullNames = false; build(); fit(); },
    setLayers(set) { for (const id in groups) if (id !== 'shapes') groups[id].style.display = set.has(id) ? '' : 'none'; },
    highlight(names) {   // places linked to the current question
      svg.querySelectorAll('.hl,.on').forEach(e => e.classList.remove('hl', 'on'));
      for (const n of names) for (const e of targets.get(n) || []) e.classList.add(e.tagName === 'text' ? 'on' : 'hl');
    },
    setStatus(map) {     // {place: 'done' | 'bad'}
      svg.querySelectorAll('.shape').forEach(e => { e.classList.remove('done', 'bad'); const s = map[e.dataset.name]; if (s) e.classList.add(s); });
    },
    select(name) {
      svg.querySelectorAll('.sel').forEach(e => e.classList.remove('sel'));
      selected = name; for (const e of targets.get(name) || []) if (e.classList.contains('shape')) e.classList.add('sel');
    },
    zoomBy: f => zoom(f), reset: fit
  };
}
