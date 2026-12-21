// The question panel: filters, question card, answer feedback. Knows nothing about the map.
import { store } from './store.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createQuiz(panel, hooks) {
  // hooks: onShow(question|null), onAnswer(question, isCorrect)
  let all = [], chapter = null, queue = [], pos = 0, filter = 'all', shuffle = false, place = null, answered = null;

  function build() {
    let list = all;
    if (place) list = list.filter(q => q.p.includes(place));
    if (filter === 'new') list = list.filter(q => !store.get(q.id));
    if (filter === 'bad') list = list.filter(q => store.get(q.id) === 'w');
    queue = list.slice();
    if (shuffle) for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }
    pos = 0; answered = null; render();
  }

  function head() {
    const s = store.chapter(chapter.id), pct = s.solved ? Math.round(100 * s.correct / s.solved) : 0;
    const btn = (id, label, on) => `<button data-f="${id}" class="${on ? 'on' : ''}">${label}</button>`;
    return `<div class="stats">${s.solved}/${all.length} solved · ${s.solved ? pct + '% correct' : 'not started'}${s.solved ? ` · <a href="#" data-act="reset">reset</a>` : ''}</div>
      <div class="bar" style="padding:0 0 8px">${btn('all', 'All', filter === 'all')}${btn('new', 'Unsolved', filter === 'new')}${btn('bad', 'Mistakes (' + s.wrong + ')', filter === 'bad')}
      <button data-act="shuffle" class="${shuffle ? 'on' : ''}">Shuffle</button>${place ? `<button data-act="clearplace" class="on">${esc(place)} ✕</button>` : ''}</div>`;
  }

  function render() {
    if (!chapter) return;
    let h = head();
    if (!queue.length) {
      h += `<p class="note">${place ? `No questions in this chapter are linked to “${esc(place)}” yet.` : filter === 'bad' ? 'No mistakes here. Nice!' : filter === 'new' ? 'All questions solved in this chapter 🎉' : 'No questions.'}</p>`;
      panel.innerHTML = h; hooks.onShow(null); return;
    }
    const q = queue[pos], prev = store.get(q.id);
    h += `<div class="qhead"><span class="pill">Q ${pos + 1} / ${queue.length}${q.src ? ' · ' + esc(q.src) : ''}</span>${prev ? `<span class="pill">${prev === 'c' ? '✓ solved before' : '✗ missed before'}</span>` : ''}</div>
      <div class="qtext">${esc(q.q)}</div>`;
    if (q.f?.includes('truncated')) h += `<div class="note">⚠ The start of this question may be cut off in the source sheet.</div>`;
    if (q.f?.includes('list-missing')) h += `<div class="note">⚠ This match/assertion question may be missing its list in the source sheet.</div>`;
    q.o.forEach((o, i) => {
      let c = '';
      if (answered !== null) c = i === q.a ? ' right' : i === answered ? ' wrongpick' : '';
      h += `<button class="opt${c}" data-i="${i}" ${answered !== null ? 'disabled' : ''}>${'ABCDE'[i]}. ${esc(o)}</button>`;
    });
    if (answered !== null) {
      h += q.e ? `<details class="exp" ${q.e.length < 450 ? 'open' : ''}><summary>Explanation</summary><p>${esc(q.e)}</p></details>` : '';
    }
    h += `<div class="row"><button data-act="prev" ${pos ? '' : 'disabled'}>← Prev</button><button data-act="next" class="on">${pos < queue.length - 1 ? 'Next →' : 'Restart'}</button></div>`;
    panel.innerHTML = h;
    hooks.onShow(q);
  }

  panel.addEventListener('click', e => {
    const t = e.target.closest('button,a'); if (!t || !chapter) return;
    if (t.tagName === 'A') { e.preventDefault(); if (confirm('Reset progress for this chapter?')) { store.reset(chapter.id); hooks.onAnswer(null); build(); } return; }
    if (t.dataset.f) { filter = t.dataset.f; build(); }
    else if (t.dataset.i !== undefined && answered === null) {
      const q = queue[pos]; answered = +t.dataset.i; store.set(q.id, answered === q.a); hooks.onAnswer(q, answered === q.a);
      const keep = pos; render(); pos = keep;
    } else if (t.dataset.act === 'next') { pos = (pos + 1) % queue.length; answered = null; render(); }
    else if (t.dataset.act === 'prev' && pos) { pos--; answered = null; render(); }
    else if (t.dataset.act === 'shuffle') { shuffle = !shuffle; build(); }
    else if (t.dataset.act === 'clearplace') { place = null; build(); }
  });

  return {
    setChapter(ch, qs) { chapter = ch; all = qs; filter = 'all'; place = null; build(); },
    focusPlace(name) { place = name; build(); },
    refreshStats() { if (answered === null) render(); }
  };
}
