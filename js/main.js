// Wires everything together: loads data, chapter menu, layer buttons, theme.
import cfg from './config.js';
import { createMap } from './mapview.js';
import { createQuiz } from './quiz.js';
import { store } from './store.js';

const $ = id => document.getElementById(id);
const get = async p => { const r = await fetch(cfg.dataPath + p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };

let chapters = [], current = null, questions = [], layersOn = new Set(), geo = {}, overlays = {};

const map = createMap($('map'), $('mapwrap'), name => { map.select(name); quiz.focusPlace(name); });
const quiz = createQuiz($('panel'), {
  onShow: q => map.highlight(q ? q.p : []),
  onAnswer: () => { paintStatus(); }
});

// colour places green / red depending on your answers in this chapter
function paintStatus() {
  const st = {}, bad = new Set(), ok = new Map();
  for (const q of questions) {
    const s = store.get(q.id); if (!s) continue;
    for (const p of q.p) { if (s === 'w') bad.add(p); else ok.set(p, true); }
  }
  ok.forEach((_, p) => st[p] = 'done'); bad.forEach(p => st[p] = 'bad');
  map.setStatus(st);
}

function renderLayerButtons() {
  const bar = $('layers'); bar.innerHTML = '';
  for (const l of cfg.layers) {
    if (!l.modes.includes(current.mode)) continue;
    const b = document.createElement('button'); b.textContent = l.label; b.className = layersOn.has(l.id) ? 'on' : '';
    b.onclick = () => { layersOn.has(l.id) ? layersOn.delete(l.id) : layersOn.add(l.id); b.classList.toggle('on'); map.setLayers(layersOn); };
    bar.appendChild(b);
  }
}

async function openChapter(id) {
  current = chapters.find(c => c.id === id) || chapters[0];
  localStorage.setItem('atlas.chapter', current.id);
  $('title').textContent = current.title;
  if (current.mode === 'world' && !geo.world) geo.world = await get('geo/world.json');
  map.setGeo(geo, overlays); map.setMode(current.mode);
  layersOn = new Set(current.layers?.length ? current.layers : cfg.defaultLayers[current.mode]);
  renderLayerButtons(); map.setLayers(layersOn);
  questions = await get('chapters/' + current.id + '.json');
  quiz.setChapter(current, questions); paintStatus();
  closeDrawer();
}

// ----- chapter menu -----
const drawer = $('drawer'), sheet = $('sheet');
function openDrawer() {
  let h = '';
  for (const g of [...new Set(chapters.map(c => c.group))]) {
    h += `<h3>${g}</h3>`;
    for (const c of chapters.filter(x => x.group === g)) {
      const s = store.chapter(c.id), pct = c.count ? Math.round(100 * s.solved / c.count) : 0;
      h += `<button class="chap ${current && c.id === current.id ? 'cur' : ''}" data-id="${c.id}"><span class="t">${c.title}</span><span class="pill">${c.count}</span><span class="bar2"><i style="width:${pct}%"></i></span></button>`;
    }
  }
  sheet.innerHTML = h; drawer.classList.add('open');
}
const closeDrawer = () => drawer.classList.remove('open');
$('btnChapters').onclick = openDrawer;
drawer.onclick = e => { const b = e.target.closest('.chap'); if (b) openChapter(b.dataset.id); else if (e.target === drawer) closeDrawer(); };

// ----- zoom buttons, theme -----
$('zin').onclick = () => map.zoomBy(.7); $('zout').onclick = () => map.zoomBy(1.4); $('zreset').onclick = () => map.reset();
const root = document.documentElement, saved = localStorage.getItem('atlas.theme');
if (saved) root.dataset.theme = saved;
$('btnTheme').onclick = () => {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark'; localStorage.setItem('atlas.theme', root.dataset.theme);
};

// ----- start -----
(async () => {
  try {
    [chapters, geo.states, geo.neighbours, geo.rivers, overlays] = await Promise.all([
      get('chapters/index.json'), get('geo/states.json'), get('geo/neighbours.json'), get('geo/rivers.json'), get('overlays.json')]);
    await openChapter(localStorage.getItem('atlas.chapter') || chapters[0].id);
  } catch (e) {
    $('panel').innerHTML = `<p><b>Could not load data.</b></p><p class="note">${e.message}. If you opened index.html directly from your computer, use a web server instead (see README) or host it on GitHub Pages.</p>`;
  }
})();
