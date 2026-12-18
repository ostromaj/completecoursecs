# CompleteCourseCS

A first-year Machine Learning and Data Science course site: 34 lessons, runnable Python and SQL, and a Notebook Lab that opens Colab `.ipynb` files. It is a draft, not an official school district website.

## Put it online with GitHub Pages

1. Create a new **public** repository, such as `completecoursecs`.
2. Upload everything in this folder, so that `index.html` sits at the top level.
3. Open **Settings**, then **Pages**. Under **Branch**, choose `main` and `/ (root)`, then press **Save**.
4. Wait a minute or two, then open `https://ostromaj.github.io/completecoursecs/`.

Opening `index.html` by double-clicking won't work, because browsers block Python and lesson files there.

Never upload the teacher guide to this repository. The site is public.

## Collecting student work

There are two ways. Both can be used at once.

**Google Sheet (one teacher, no setup beyond Google).** The Teachers page explains how to connect a Google Sheet. The script it uses is `teacher/completecoursecs-gradebook.gs`. It contains no answers or secrets, so it's safe to keep here. Each teacher deploys their own copy in their own Google account, and student results go only to that teacher's sheet. Students click "Send to my teacher".

**Class saving with Firebase (many teachers, fully automatic).** Students type a class code and their name, with no account. Their work saves on its own. Teachers sign in with an email and password and get a live dashboard with scores, minutes, written answers and a CSV export. It's off until `firebase-config.js` is filled in. Follow `firebase/SETUP.md` (about 10 minutes).

## What's here

| Folder or file | What it holds |
|---|---|
| `lessons/` | One plain text file per lesson. Edit these. |
| `course.js` | Lesson titles, weeks, goals and standards codes |
| `data/` | Simulated practice datasets |
| `notebooks/` | Project starters |
| `engine/` | Python for the browser (Pyodide) and its libraries |
| `assets/` | Fonts and open-source display code |
| `worker.js`, `driver.py` | Run the code |
| `submit.js`, `teacher/` | Class links, time tracking and the Google Sheets gradebook script |
| `cloud.js`, `firebase-config.js`, `firebase/`, `assets/firebase.js` | Sign-in, class codes, the teacher dashboard and the database security rules |
| `app.js`, `blocks.js`, `lab.js`, `py.js`, `styles.css` | The pages |

## Open-source parts

Pyodide (MPL 2.0), NumPy, Pandas, Matplotlib, SciPy and scikit-learn (their own licenses, included in each package), CodeMirror 5 and marked (MIT), DOMPurify (Apache 2.0 or MPL 2.0), Bricolage Grotesque (SIL OFL) and Atkinson Hyperlegible (SIL OFL).
