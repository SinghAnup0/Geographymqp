#!/usr/bin/env python3
"""Convert the MCQ Excel workbook into one JSON file per chapter.

Usage:  python tools/build_chapters.py path/to/MCQs.xlsx

* Each sheet = one chapter.
* Edit tools/chapters.config.json to rename chapters, change group/map mode/layers, or change order.
  (It is created on the first run; later runs keep your edits and add new sheets at the end.)
* Edit tools/aliases.json to teach the app more place names (e.g. "Orissa": "Odisha").
* Edit tools/links.json to force-highlight places for a question: {"part of question text": ["Rajasthan", "Gujarat"]}
Needs: pip install pandas openpyxl
"""
import json, re, sys, pathlib, unicodedata
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "chapters"
CFG = ROOT / "tools" / "chapters.config.json"
ALIAS = ROOT / "tools" / "aliases.json"
LINKS = ROOT / "tools" / "links.json"
OUT.mkdir(parents=True, exist_ok=True)

# ---------- cleaning helpers ----------
MARK = re.compile(r'\((?:Pre|Mains?|Spl|Re|Prelim|GIC|R\.I\.|Re\.|Re-Exam)\b')
DOTTED = re.compile(r'^(?:[A-Z]{1,3}\.)+[A-Z/\.]*$')
ORD = re.compile(r'^\d+(?:st|nd|rd|th)(?:to)?$')
NOT_EXAM = {"U.S.A.", "U.S.", "U.K.", "U.A.E.", "U.S.S.R.", "D.C.", "N.W.", "S.W.", "N.E.", "S.E."}
STATEW = {"Jharkhand", "Uttarakhand", "Uttrakhand", "Chhattisgarh", "Chattisgarh", "Himachal", "Haryana", "Delhi", "Bihar", "Rajasthan", "Uttar"}

def is_exam(tok, nxt):
    if tok in NOT_EXAM: return False
    if DOTTED.match(tok) or ORD.match(tok) or tok in ("Sub.", "Sub", "Lower"): return True
    if tok in ("to", "&") and nxt and (ORD.match(nxt) or DOTTED.match(nxt)): return True
    if tok in STATEW and nxt and (nxt.startswith("P.C.S") or nxt == "Lower"): return True
    return False

def strip_exam(t):
    t = t.strip()
    m = MARK.search(t)
    if not m: return t, ""
    toks = t[:m.start()].split()
    i = len(toks)
    while i > 0 and is_exam(toks[i-1], toks[i] if i < len(toks) else None): i -= 1
    keep = " ".join(toks[:i])
    return keep, t[len(keep):].strip()

FIX = [(r'^hich\b', 'Which'), (r'^ich\b', 'Which'), (r'^hat\b', 'What'), (r'^hen\b', 'When'), (r'^here\b', 'Where'),
       (r'^ho\b', 'Who'), (r'^hy\b', 'Why'), (r'^ow\b', 'How'), (r'^he\b', 'The'), (r'^rea\b', 'Area'),
       (r'^zoram\b', 'Mizoram'), (r'^ccording\b', 'According'), (r'^mong\b', 'Among'), (r'^ith\b', 'With'),
       (r'^ssertion', 'Assertion'), (r'^onsider\b', 'Consider'), (r'^atch\b', 'Match'), (r'^elect\b', 'Select')]

def fix_question(q):
    q = re.sub(r'\s+', ' ', q.replace('\u00a0', ' ')).strip()
    flags = []
    if q[:1].islower():
        for pat, rep in FIX:
            if re.match(pat, q):
                q = re.sub(pat, rep, q, count=1); break
        else:
            flags.append('truncated')
    if re.search(r'\bCodes?\s*:', q) or re.match(r'^Assertion', q):
        flags.append('list-missing')   # match-the-following / assertion lists are often missing in the source
    return q, flags

def clean(v):
    if v is None or (isinstance(v, float) and pd.isna(v)): return ""
    s = str(v).replace('\u00a0', ' ')
    for a, b in (('\ufb01 ', 'fi'), ('\ufb02 ', 'fl'), ('\ufb00 ', 'ff'), ('\ufb03 ', 'ffi'), ('\ufb01', 'fi'), ('\ufb02', 'fl'), ('\ufb00', 'ff'), ('\ufb03', 'ffi')):
        s = s.replace(a, b)
    return re.sub(r'\s+', ' ', s).strip()

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:40]

# ---------- chapter config ----------
TITLE_FIX = {
    'The Valley -A valley is a low a': 'Valleys', 'Research Centres of India -Firs': 'Research Centres of India',
    'Capital Cities of the World -Sl': 'Capital Cities of the World', 'Important Seas of the World In ': 'Important Seas of the World',
    'Rivers of the World -River is k': 'Rivers of the World', 'The Major Tribes of the World -': 'Major Tribes of the World',
    'The Arid Regions- Deserts': 'Arid Regions & Deserts', 'vii.Tehri Dam Project': 'Tehri Dam Project',
    'Multi-Purpose River Valley Proj': 'Multi-Purpose River Valley Projects', '3. States Union Territories of ': 'States & Union Territories',
    'Towns and Cities along the Bank': 'Towns & Cities along River Banks', 'Industrial Research (CSIR)': 'Industrial Research (CSIR)',
}
def guess_title(sheet):
    if sheet in TITLE_FIX: return TITLE_FIX[sheet]
    return re.sub(r'^\d+\.\s*', '', sheet).strip()

def load_cfg(sheets):
    cfg = json.loads(CFG.read_text()) if CFG.exists() else {"chapters": []}
    known = {c["sheet"] for c in cfg["chapters"]}
    world = False
    for s in sheets:
        if s.startswith('The Universe'): world = True
        if s not in known:
            cfg["chapters"].append({"sheet": s, "title": guess_title(s), "group": "World" if world else "India",
                                    "mode": "world" if world else "india", "layers": []})
    CFG.write_text(json.dumps(cfg, indent=2, ensure_ascii=False))
    return cfg

# ---------- place detection (links each question to map shapes) ----------
def load_places():
    names = {"india": set(), "world": set()}
    for f, key in (("data/geo/states.json", "india"), ("data/geo/neighbours.json", "india"), ("data/geo/world.json", "world")):
        p = ROOT / f
        if p.exists():
            for ft in json.loads(p.read_text())["features"]:
                names[key].add(ft["properties"]["name"])
    ov = ROOT / "data" / "overlays.json"
    if ov.exists():   # named points/lines in overlays.json can also be linked to questions
        o = json.loads(ov.read_text())
        names["india"].update(x["name"] for x in o.get("points", []) + o.get("lines", []))
    alias = json.loads(ALIAS.read_text()) if ALIAS.exists() else {}
    return names, alias

def find_places(text, vocab, alias):
    found = []
    cand = {n: n for n in vocab}
    cand.update({a: t for a, t in alias.items() if t in vocab})
    for a in sorted(cand, key=len, reverse=True):
        if re.search(r'(?<![A-Za-z])' + re.escape(a) + r'(?![A-Za-z])', text):
            t = cand[a]
            if t not in found: found.append(t)
            text = text.replace(a, ' ')
    return found

# ---------- main ----------
def main(xlsx):
    book = pd.read_excel(xlsx, sheet_name=None, header=0, dtype=str)
    cfg = load_cfg(list(book.keys()))
    vocab, alias = load_places()
    links = json.loads(LINKS.read_text()) if LINKS.exists() else {}
    index, used = [], set()
    for n, ch in enumerate(cfg["chapters"], 1):
        if ch["sheet"] not in book: continue
        df = book[ch["sheet"]].dropna(how='all')
        cid = f"{n:02d}-{slug(ch['title'])}"
        qs, last_exp = [], ""
        for i, (_, r) in enumerate(df.iterrows()):
            q, flags = fix_question(clean(r.get('Question')))
            opts = [clean(r.get(c)) for c in ('Option A', 'Option B', 'Option C', 'Option D', 'Option E')]
            while opts and not opts[-1]: opts.pop()
            src = ""
            if opts:
                opts[-1], src = strip_exam(opts[-1])
            ans = clean(r.get('Answer')).upper()[:1]
            if not q or len(opts) < 2 or ans not in 'ABCDE' or not ans or 'ABCDE'.index(ans) >= len(opts):
                continue
            a = 'ABCDE'.index(ans)
            exp = clean(r.get('Explanation'))
            if exp.lower().startswith('see the explanation of above'):
                exp = last_exp or exp
            elif exp:
                last_exp = exp
            place_text = opts[a] if len(opts[a]) > 2 else ""
            mode = ch["mode"]
            places = find_places(place_text, vocab[mode], alias) or find_places(q, vocab[mode], alias)
            for key, pl in links.items():   # manual links: question text contains key -> highlight these places
                if key.lower() in q.lower(): places = list(dict.fromkeys(places + pl))
            item = {"id": f"{cid}:{i}", "q": q, "o": opts, "a": a, "e": exp, "src": src, "p": places}
            if flags: item["f"] = flags
            qs.append(item)
        (OUT / f"{cid}.json").write_text(json.dumps(qs, ensure_ascii=False, separators=(',', ':')))
        index.append({"id": cid, "title": ch["title"], "group": ch["group"], "mode": ch["mode"],
                      "layers": ch.get("layers", []), "count": len(qs)})
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1))
    print(f"{len(index)} chapters, {sum(c['count'] for c in index)} questions written to {OUT}")

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    main(sys.argv[1])
