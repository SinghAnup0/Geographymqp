// Saves your answers in the browser (localStorage). Key: question id -> 'c' (correct) | 'w' (wrong)
const KEY = 'atlas.progress.v1';
let data = {};
try { data = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} };
export const store = {
  get: id => data[id],
  set(id, ok) { data[id] = ok ? 'c' : 'w'; save(); },   // latest attempt wins: answer a mistake correctly and it leaves the Mistakes list
  chapter(cid) {
    let c = 0, w = 0; const p = cid + ':';
    for (const k in data) if (k.startsWith(p)) data[k] === 'c' ? c++ : w++;
    return { correct: c, wrong: w, solved: c + w };
  },
  reset(cid) { for (const k in data) if (k.startsWith(cid + ':')) delete data[k]; save(); }
};
