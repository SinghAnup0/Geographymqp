# India Exam Atlas

An interactive map for practising geography MCQs (UPSC / State PSC). Tap a state or country to see the questions linked to it, answer them, and watch the map light up: orange = current question, green = answered right, red = needs revision.

Plain HTML + CSS + JavaScript. No build step, no frameworks.

## Put it online (GitHub Pages)
1. Create a new GitHub repository and upload **everything in this folder** (keep the folder structure).
2. Repository **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main / (root) → Save**.
3. After a minute your site is at `https://<your-username>.github.io/<repo-name>/`.

To test on your computer first: open a terminal in this folder and run `python3 -m http.server 8000`, then visit http://localhost:8000. (Opening index.html by double-click will not work because the browser blocks loading the data files.)

## Where to change things
| I want to change… | Edit this file |
|---|---|
| Colours, fonts, corner roundness, map height, dark mode | `css/theme.css` (all colours are variables at the top) |
| Layout of buttons, cards, map | `css/app.css` |
| Map zoom/start position, layer buttons, state labels | `js/config.js` |
| Chapter names, order, India/World map, starting layers | `tools/chapters.config.json` |
| Tropic of Cancer, IST, extreme points (lines and dots) | `data/overlays.json` |
| Place-name spellings the app should recognise | `tools/aliases.json` |
| Force specific places to light up for a question | `tools/links.json` |
| Question behaviour (filters, feedback) | `js/quiz.js` |

After editing anything in `tools/` (config, aliases, links), regenerate the chapter files (next section). CSS, `config.js` and `overlays.json` edits show up immediately.

## Add or update questions
1. Keep your Excel columns as they are: `topic, Question, Option A–E, Answer, Explanation, Exam, Year`. One sheet per chapter.
2. Run: `pip install pandas openpyxl` (once), then `python tools/build_chapters.py path/to/your.xlsx`
3. Commit the changed files in `data/chapters/` to GitHub.

What the script cleans automatically: exam names stuck to the last option, broken `ﬁ`/`ﬂ` letters, some cut-off question beginnings (`hich` → `Which`), "See the explanation of above question" (replaced by the real explanation). Questions that still look incomplete show a ⚠ note in the app. Places are linked to questions by finding state/country names in the correct answer (or in the question if the answer has none).

## Progress
Your answers are saved in the browser (localStorage) on that device only. Use the "Mistakes" filter to revise wrong ones.

## Data sources
State boundaries: udit-001/india-maps-data. Countries and rivers: Natural Earth (public domain). Boundaries are for study use; check an official Survey of India map for exam-accurate borders. Rebuild the map files with `tools/build_geo.js` if you ever want to swap datasets.
