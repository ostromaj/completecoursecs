// Pages and navigation.
const L = COURSE.lessons, Q = COURSE.quarters, byId = Object.fromEntries(L.map((l) => [l.id, l])), cache = {};
const weeks = (n) => n === 0.5 ? 'half a week' : n === 1 ? '1 week' : `${n} weeks`;
const num = (id) => id.replace('-', '.');
async function text(url) { if (cache[url]) return cache[url]; const r = await fetch(url); if (!r.ok) throw new Error('missing'); return (cache[url] = await r.text()); }
document.addEventListener('progress', () => L.forEach((l) => { if (Store.get('opened', {})[l.id] && state(l).done) Track.finished(l.id); }));
function state(l) { const t = Store.get('tasks', {}), w = Store.get('writes', {}), q = Store.get('quiz', {})[l.id] || 0; const did = l.tasks.filter((i) => t[i]).length + (l.writes || []).filter((i) => words(w[i] || '') >= MIN_WORDS).length, work = l.tasks.length + (l.writes || []).length, all = work + 1, full = did + (q >= l.quiz ? 1 : 0); return { did, work, q, all, full, done: full === all || !!Store.get('read', {})[l.id] }; }
const chip = (l) => { const s = state(l); return s.done ? h('span', { class: 'tick' }, 'Done') : s.full ? h('span', { class: 'part' }, `${s.full} of ${s.all}`) : null; };
const tags = (l) => [l.project && h('span', { class: 'tag proj' }, l.id[0] === '4' ? 'Capstone' : 'Project'), l.added && h('span', { class: 'tag add' }, 'Added to the draft')];

// ---------- Home ----------
const ASK = {
  sleep_hours: { ask: 'How long do you sleep?', say: 'Most of the 200 sleep between 6 and 8.5 hours. Doctors recommend 8 to 10 for teenagers.', step: .5, unit: 'hours of sleep' },
  commute_min: { ask: 'How long is your trip to school?', say: 'Half get here in 19 minutes or less. A few travel over an hour, and that long tail pulls up the average.', step: 5, unit: 'minutes to school' },
  weekend_wake: { ask: 'When do you wake up on weekends?', say: 'Two hills! An average would point to the valley, when hardly anybody wakes up.', step: .5, unit: 'weekend wake-up time' },
  transport: { ask: 'How do you get here?', say: 'The bus wins, with 94 riders. Only 14 students bike.', cats: ['Bus', 'Car', 'Walk', 'Bike'], unit: '' },
};
const PALETTE = { Bus: '#2446d8', Car: '#c9155f', Walk: '#0a6b47', Bike: '#16193b' };
function crowd(rows) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('role', 'img');
  const W = 640, H = 400, base = H - 46, dots = rows.map((r) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', 6.4); c.setAttribute('fill', PALETTE[r.transport]); svg.append(c); return c; }), ax = document.createElementNS(NS, 'g'); svg.append(ax); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const put = (c, x, y, i) => { c.style.transitionDelay = (i % 40) * 6 + 'ms'; c.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  const label = (x, y, t, cls = '') => { const e = document.createElementNS(NS, 'text'); e.setAttribute('x', x); e.setAttribute('y', y); e.setAttribute('text-anchor', 'middle'); e.setAttribute('class', cls); e.textContent = t; ax.append(e); };
  svg.ask = (k) => {
    ax.replaceChildren(); if (!k) { rows.forEach((r, i) => put(dots[i], 30 + (i % 20) * 30.5, 40 + Math.floor(i / 20) * 32, i)); svg.setAttribute('aria-label', '200 dots, one for each student'); return; }
    const a = ASK[k]; svg.setAttribute('aria-label', `Dot plot. ${a.say}`);
    if (a.cats) { const cw = W / 4; const n = {}; rows.forEach((r, i) => { const c = a.cats.indexOf(r[k]), m = n[c] = (n[c] ?? -1) + 1; put(dots[i], c * cw + 44 + (m % 6) * 15, base - 10 - Math.floor(m / 6) * 15, i); }); a.cats.forEach((c, i) => label(i * cw + cw / 2 + 1, H - 18, `${c} ${n[i] + 1}`)); return; }
    const v = rows.map((r) => +r[k]), lo = Math.floor(Math.min(...v) / a.step) * a.step, bins = Math.floor((Math.max(...v) - lo) / a.step) + 1, bw = (W - 40) / bins, per = Math.max(1, Math.min(4, Math.floor(bw / 13.2))), n = {};
    rows.forEach((r, i) => { const b = Math.floor((v[i] - lo) / a.step + 1e-9), m = n[b] = (n[b] ?? -1) + 1; put(dots[i], 20 + b * bw + bw / 2 + ((m % per) - (per - 1) / 2) * 13.6, base - 8 - Math.floor(m / per) * 13.4, i); });
    for (let b = 0; b <= bins; b += Math.ceil(bins / 8)) label(20 + b * bw, H - 25, String(lo + b * a.step)); label(W / 2, H - 4, a.unit, 'unit');
  };
  svg.ask(null); return svg;
}
async function home(code) {
  const started = L.find((l) => !state(l).done), any = L.some((l) => state(l).full), p = h('p', { class: 'finding', role: 'status' }, 'Each dot is one student in our practice survey. Ask them something.'), stage = h('div', { class: 'stage' });
  const el = h('div', {}, h('section', { class: 'hero' }, h('div', { class: 'wrap' }, h('div', { class: 'heroside' }, h('h1', {}, 'Ask 200 students anything.'), h('p', {}, 'Then learn to find the answer yourself. This is a full year of data science, with code that runs on the page and nothing to install.'),
    h('div', { class: 'bar' }, h('a', { class: 'btn big', href: started ? '#/lesson/' + started.id : '#/course' }, any ? `Continue with ${started ? num(started.id) : 'the course'}` : 'Start lesson 1.1'), h('a', { class: 'btn big plain', href: '#/course' }, 'See the whole year'))),
    h('div', { class: 'herodata' }, h('div', { class: 'asks', role: 'group', 'aria-label': 'Questions' }), stage, p, h('p', { class: 'legend' }, 'Dot colors show how each student travels: ', ...Object.entries(PALETTE).map(([k, c]) => h('span', {}, h('i', { style: 'background:' + c }), k.toLowerCase())))))),
    Cloud.on() ? h('section', { class: 'wrap homejoin', id: 'join' }, cloudPanel(code, 'Join your class')) : null,
    h('section', { class: 'wrap' }, h('h2', { class: 'bigh' }, 'Four quarters, 36 weeks'), h('div', { class: 'quarters' }, Q.map((q) => h('a', { class: 'qcard q' + q.n, href: '#/course/' + q.n }, h('span', {}, 'Quarter ' + q.n), h('strong', {}, q.title), h('p', {}, q.blurb))))),
    h('section', { class: 'wrap two' }, h('div', {}, h('h2', {}, 'Bring your Colab notebooks'), h('p', {}, 'Open any .ipynb file in the Notebook Lab, run it, change it, and download it again. Python, Pandas, charts, scikit-learn and SQL all work in the browser.'), h('a', { class: 'btn', href: '#/lab' }, 'Open the Notebook Lab')), h('div', {}, h('h2', {}, 'No accounts needed'), h('p', {}, 'Your code and progress are saved in this browser. If your teacher gives you a class link, you can send your scores to their spreadsheet. Nothing is sent until you press Send.'), h('a', { class: 'btn plain', href: '#/progress' }, 'See your progress'))));
  text('data/survey.csv').then((t) => {
    const [hd, ...rs] = t.trim().split(/\r?\n/).map((r) => r.split(',')), rows = rs.map((r) => Object.fromEntries(hd.map((k, i) => [k, r[i]]))), svg = crowd(rows); stage.append(svg);
    $('.asks', el).append(...Object.entries(ASK).map(([k, a]) => h('button', { 'aria-pressed': 'false', onclick: (e) => { $$('.asks button', el).forEach((b) => b.setAttribute('aria-pressed', b === e.currentTarget)); svg.ask(k); p.textContent = a.say; } }, a.ask)));
  }).catch(() => { stage.append(h('p', {}, 'The practice survey could not load.')); });
  return el;
}
// ---------- Course map ----------
function course() {
  return h('div', { class: 'wrap' }, h('h1', {}, 'Machine Learning and Data Science I'), h('p', { class: 'lede' }, 'By the end of the year you can load a dataset, describe it with numbers and charts, and tell a true story about it. No experience needed.'),
    Q.map((q) => { const ls = L.filter((l) => l.q === q.n); return h('section', { class: 'quarter q' + q.n, id: 'q' + q.n }, h('header', {}, h('h2', {}, `Quarter ${q.n}: ${q.title}`), h('p', {}, q.blurb)),
      h('div', { class: 'strip', 'aria-hidden': 'true' }, ls.map((l) => h('i', { style: `flex:${l.weeks}`, class: (l.project ? 'p ' : '') + (state(l).done ? 'd' : '') }, num(l.id)))), h('p', { class: 'quiet' }, '9 weeks. Wider blocks take longer.'),
      h('ol', { class: 'lessons' }, ls.map((l) => h('li', {}, h('a', { href: '#/lesson/' + l.id }, h('b', {}, num(l.id)), h('span', {}, h('strong', {}, l.title), h('em', {}, l.blurb), h('small', {}, weeks(l.weeks), ...tags(l), chip(l)))))))); }),
    h('section', { class: 'ahead' }, h('h2', {}, 'Coming after Year 1'), h('p', {}, 'These outlines follow the county draft. Full lessons haven’t been written yet.'), h('div', { class: 'two' },
      h('div', {}, h('h3', {}, 'Machine Learning and Data Science II'), h('ul', {}, ['Pandas in depth: grouping, merging, missing data', 'SQL and databases: joins, aggregates, subqueries', 'Regression, residuals, sampling bias and Tableau', 'Capstone with a question, EDA and a simple model'].map((x) => h('li', {}, x)))),
      h('div', {}, h('h3', {}, 'Machine Learning and Data Science III'), h('ul', {}, ['Classification: trees, KNN, logistic regression', 'Regression and choosing between models', 'Clustering, PCA and generative AI', 'Portfolio capstone for an outside audience'].map((x) => h('li', {}, x)))))));
}
// ---------- Lesson ----------
async function lesson(id) {
  const l = byId[id]; if (!l) return lost(); Track.start(id); let src; try { src = await text(`lessons/${id}.txt`); } catch { return h('div', { class: 'wrap' }, h('h1', {}, l.title), h('p', {}, "This lesson couldn't load. Check your connection and reload. If you opened the site from a folder on your computer, it needs to be on a web server such as GitHub Pages.")); }
  const i = L.indexOf(l), prev = L[i - 1], next = L[i + 1], blocks = splitLesson(src).map((b) => renderBlock(b, l));
  const read = h('button', { class: 'btn plain' }); const mark = () => { read.textContent = Store.get('read', {})[id] ? 'Marked as done. Undo' : 'Mark lesson as done'; }; mark();
  read.onclick = () => { Store.patch('read', id, Store.get('read', {})[id] ? undefined : 1); mark(); document.dispatchEvent(new Event('progress')); };
  const side = h('nav', { class: 'side', 'aria-label': 'Lessons in this quarter' }); const drawSide = () => side.replaceChildren(h('a', { class: 'up', href: '#/course/' + l.q }, 'Quarter ' + l.q), h('ol', {}, L.filter((x) => x.q === l.q).map((x) => h('li', {}, h('a', { href: '#/lesson/' + x.id, 'aria-current': x === l ? 'page' : null, class: state(x).done ? 'd' : '' }, h('b', {}, num(x.id)), ' ' + x.title))))); drawSide(); document.addEventListener('progress', drawSide);
  const el = h('article', { class: 'lesson q' + l.q }, h('header', { class: 'band' }, h('div', { class: 'wrap' }, h('p', {}, `Lesson ${num(id)}, ${weeks(l.weeks)}`, ...tags(l)), h('h1', {}, l.title), h('p', { class: 'blurb' }, l.blurb))),
    h('div', { class: 'wrap cols' }, side, h('div', { class: 'body' }, h('section', { class: 'goals' }, h('h2', {}, 'By the end, you can'), h('ul', {}, l.goals.map((g) => h('li', {}, g)))), l.added ? h('p', { class: 'addnote' }, 'This lesson was added to the county draft to cover a topic in the state’s July 2025 draft guide.') : null, blocks,
      cloudNote(), sendBar(l),
      h('div', { class: 'endbar' }, read, h('button', { class: 'btn plain', onclick: () => download(`lesson-${id}.ipynb`, lessonNotebook(l, src), 'application/x-ipynb+json') }, 'Download as notebook')),
      h('nav', { class: 'pager', 'aria-label': 'Next and previous lessons' }, prev ? h('a', { href: '#/lesson/' + prev.id }, h('small', {}, 'Previous'), prev.title) : h('span'), next ? h('a', { class: 'next', href: '#/lesson/' + next.id }, h('small', {}, 'Next'), next.title) : h('a', { class: 'next', href: '#/progress' }, h('small', {}, 'Finished'), 'See your progress')))));
  el.onshow = () => blocks.forEach((b) => b.refresh?.()); return el;
}
// ---------- Code pad ----------
const PAD = {
  python: { ext: 'py', start: 'import pandas as pd\n\nsnacks = pd.read_csv("snacks.csv")\nsnacks.groupby("item")["units_sold"].sum()', ex: [['Draw a chart', 'import pandas as pd\nimport matplotlib.pyplot as plt\n\nsurvey = pd.read_csv("survey.csv")\nplt.hist(survey["sleep_hours"], bins=12, color="#d6246e", edgecolor="white")\nplt.title("Most students sleep 6 to 8.5 hours")\nplt.xlabel("Hours")\nplt.show()'], ['Ask for input', 'name = input("What is your favorite number? ")\nprint("Doubled, that is", float(name) * 2)'], ['Train a model', 'import pandas as pd\nfrom sklearn.tree import DecisionTreeClassifier\nfrom sklearn.model_selection import train_test_split\n\nsurvey = pd.read_csv("survey.csv")\nX = survey[["commute_min", "sleep_hours", "grade"]]\ny = survey["transport"] == "Bus"\nX_train, X_test, y_train, y_test = train_test_split(X, y, random_state=1)\n\nmodel = DecisionTreeClassifier(max_depth=2, random_state=1)\nmodel.fit(X_train, y_train)\nprint("Accuracy on new students:", model.score(X_test, y_test))']] },
  sql: { ext: 'sql', start: '-- Tables: survey, snacks, songs, messy_survey\nSELECT genre, COUNT(*) AS songs, ROUND(AVG(minutes), 2) AS avg_minutes\nFROM songs\nGROUP BY genre\nORDER BY songs DESC;', ex: [['Join two tables', 'CREATE TABLE menu (item TEXT, aisle INTEGER);\nINSERT INTO menu VALUES (\'Popcorn\', 1), (\'Lemonade\', 2), (\'Pretzel\', 1);\n\nSELECT m.aisle, s.item, SUM(s.units_sold) AS sold\nFROM snacks s\nJOIN menu m ON m.item = s.item\nGROUP BY m.aisle, s.item;'], ['See the columns', "SELECT name, type\nFROM pragma_table_info('survey');"]] },
};
function pad() {
  let lang = Store.get('pad.lang', 'python'), cm; const host = h('div', { class: 'ed tall' }), out = h('div', { class: 'out', hidden: true }), run = h('button', { class: 'btn' }, 'Run'), stop = h('button', { class: 'btn plain', hidden: true, onclick: () => Py.stop('You stopped the code.') }, 'Stop'), ex = h('select', { 'aria-label': 'Examples' }), msg = h('p', { class: 'fb', role: 'status' });
  const tabs = h('div', { class: 'seg', role: 'group', 'aria-label': 'Language' }, ['python', 'sql'].map((k) => h('button', { 'data-k': k, onclick: () => use(k) }, k === 'sql' ? 'SQL' : 'Python')));
  const use = (k) => { lang = k; Store.set('pad.lang', k); host.replaceChildren(); cm = editor(host, Store.get('pad.' + k) ?? PAD[k].start, k, 'Code pad'); cm.on('change', () => Store.set('pad.' + lang, cm.getValue())); cm.addKeyMap({ 'Shift-Enter': go, 'Ctrl-Enter': go, 'Cmd-Enter': go }); $$('button', tabs).forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k)); ex.replaceChildren(h('option', { value: '' }, 'Try an example'), h('option', { value: -1 }, 'Starter'), ...PAD[k].ex.map(([t], i) => h('option', { value: i }, t))); };
  const go = async () => { run.disabled = true; stop.hidden = false; const o = outputTo(out); o.finish(await Py.run({ code: cm.getValue(), lang }, o)); run.disabled = false; stop.hidden = true; }; run.onclick = go;
  ex.onchange = () => { if (ex.value === '') return; cm.setValue(ex.value == -1 ? PAD[lang].start : PAD[lang].ex[ex.value][1]); ex.value = ''; };
  const file = h('input', { type: 'file', hidden: true, onchange: async () => { const f = file.files[0]; if (!f) return; if (/\.(py|sql|txt)$/i.test(f.name)) { use(/\.sql$/i.test(f.name) ? 'sql' : 'python'); cm.setValue(await f.text()); msg.textContent = `Opened ${f.name}.`; } else if (/\.ipynb$/i.test(f.name)) { Lab.name = f.name; try { Lab.nb = Lab.parse(await f.text()); location.hash = '#/lab'; } catch (e) { msg.textContent = e.message; } } else { Py.addFile(f.name, new Uint8Array(await f.arrayBuffer())); msg.textContent = `Added ${f.name} as data.${/\.csv$/i.test(f.name) ? ` In SQL, its table is named ${f.name.slice(0, -4).replace(/\W+/g, '_')}.` : ''}`; } file.value = ''; } });
  const el = h('div', { class: 'wrap' }, h('h1', {}, 'Code pad'), h('p', { class: 'lede' }, 'A scratch space for Python or SQL. Type or paste code, or open a .py or .sql file.'), h('div', { class: 'code padbox' }, h('div', { class: 'bar top' }, tabs, ex, h('button', { class: 'btn plain', onclick: () => file.click() }, 'Open a file'), file), host, h('div', { class: 'bar' }, run, stop, h('button', { class: 'btn plain', onclick: () => download('my-code.' + PAD[lang].ext, cm.getValue()) }, 'Download code')), msg, out));
  use(lang); el.onshow = () => { cm.refresh(); Py.start(); }; return el;
}
// ---------- Data ----------
const DICT = {
  'survey.csv': ['School survey', '200 students at an imaginary high school. One row is one student.', { student_id: 'A made-up ID number', grade: '9, 10, 11 or 12', transport: 'Bus, Car, Walk or Bike', commute_min: 'Minutes to get to school', sleep_hours: 'Hours of sleep on a school night', screen_hours: 'Hours of screen time a day', weekend_wake: 'Weekend wake-up time, where 9.5 means 9:30', pets: 'Number of pets', favorite_lunch: 'Favorite school lunch' }],
  'snacks.csv': ['Snack stand sales', '30 school days with five snacks. One row is one snack on one day.', { date: 'Date of sale', day: 'Day of the week', item: 'Snack name', category: 'Salty, Fresh or Drink', price: 'Price in dollars', units_sold: 'Number sold that day', temp_f: 'Temperature in °F' }],
  'songs.csv': ['Invented songs', '60 songs that don’t exist, by artists who don’t either. One row is one song.', { title: 'Song title', artist: 'Artist name', genre: 'Pop, Hip-hop, Rock, Electronic or Country', minutes: 'Length in minutes', plays: 'Number of plays', year: 'Release year' }],
  'messy_survey.csv': ['Messy survey', '63 rows with mistakes left in on purpose, for cleaning practice.', { student_id: 'A made-up ID number', grade: 'Grade level', transport: 'Transport, typed inconsistently', commute_min: 'Minutes to school, with some missing', sleep_hours: 'Hours of sleep, with some missing or impossible' }],
};
function dataPage() {
  return h('div', { class: 'wrap' }, h('h1', {}, 'Data'), h('p', { class: 'lede' }, 'Four practice datasets. All of them are simulated, which means a computer made them up. No real students are in here.'),
    Object.entries(DICT).map(([f, [t, d, cols]]) => { const prev = h('div', { class: 'scroll', tabindex: 0, role: 'region', 'aria-label': 'Preview of ' + f }); text('data/' + f).then((x) => { const r = x.trim().split(/\r?\n/).slice(0, 5).map((y) => y.split(',')); prev.append(h('table', {}, h('thead', {}, h('tr', {}, r[0].map((c) => h('th', {}, c)))), h('tbody', {}, r.slice(1).map((q) => h('tr', {}, q.map((c) => h('td', {}, c))))))); });
      return h('section', { class: 'dataset' }, h('h2', {}, t), h('p', {}, d), h('div', { class: 'bar' }, h('a', { class: 'btn', href: 'data/' + f, download: f }, 'Download ' + f)), prev, h('details', {}, h('summary', {}, 'What each column means'), h('dl', { class: 'dict' }, Object.entries(cols).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))))); }),
    h('section', { class: 'prose' }, h('h2', {}, 'Real data for your capstone'), h('p', {}, 'These are outside websites. Check each one’s terms before you share its data.'), h('ul', { class: 'linklist' }, [['Montgomery County open data', 'https://data.montgomerycountymd.gov/', 'Local topics such as traffic, parks and food inspections'], ['CORGIS datasets', 'https://corgis-edu.github.io/corgis/csv/', 'Clean CSV files made for students'], ['Our World in Data', 'https://ourworldindata.org/', 'Global topics over time, with sources'], ['Data.gov', 'https://data.gov/', 'U.S. government data'], ['NOAA Climate Data Online', 'https://www.ncei.noaa.gov/cdo-web/', 'Weather records for a place you choose']].map(([t, u, n]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, t), h('span', {}, n))))));
}
// ---------- Glossary ----------
function glossary() {
  const list = h('dl', { class: 'gloss' }), count = h('p', { class: 'quiet', role: 'status' }, 'Loading words.'); let all = [];
  const draw = (f) => { const x = all.filter(([t, d]) => (t + ' ' + d).toLowerCase().includes(f)); list.replaceChildren(...x.map(([t, d, id]) => h('div', { class: 'q' + id[0] }, h('dt', {}, t), h('dd', {}, d, ' ', h('a', { href: '#/lesson/' + id }, 'Lesson ' + num(id)))))); count.textContent = x.length ? `${x.length} words` : 'No words match. Try a shorter search.'; };
  Promise.all(L.map((l) => text(`lessons/${l.id}.txt`).then((s) => vocabOf(s).map((v) => [...v, l.id])))).then((a) => { const seen = {}; a.flat().forEach((v) => { const k = v[0].toLowerCase(); if (!seen[k]) seen[k] = v; }); all = Object.values(seen).sort((x, y) => x[0].localeCompare(y[0])); draw(''); }).catch(() => { count.textContent = 'The glossary could not load. Reload the page to try again.'; });
  return h('div', { class: 'wrap' }, h('h1', {}, 'Glossary'), h('label', { class: 'search' }, 'Search words', h('input', { type: 'search', oninput: (e) => draw(e.target.value.trim().toLowerCase()) })), count, list);
}
// ---------- Progress ----------
function progress(code) {
  const done = L.filter((l) => state(l).done).length, tasks = L.flatMap((l) => l.tasks), tdone = tasks.filter((i) => Store.get('tasks', {})[i]).length, wr = L.flatMap((l) => l.writes || []), wdone = wr.filter((i) => words(Store.get('writes', {})[i] || '') >= MIN_WORDS).length;
  const rest = h('input', { type: 'file', accept: '.json', hidden: true, onchange: async () => { try { const d = JSON.parse(await rest.files[0].text()); if (d.site !== 'CompleteCourseCS') throw 0; if (!confirm('Replace the progress on this device with this backup?')) return; for (const k of ['tasks', 'quiz', 'read', 'code', 'lab', 'writes', 'time', 'opened', 'finished', 'sent', 'student', 'class']) if (d[k]) Store.set(k, d[k]); Lab.nb = null; route(); say('Progress restored.'); } catch { alert("That file isn't a CompleteCourseCS backup."); } } });
  return h('div', { class: 'wrap' }, h('h1', {}, 'Your progress'), h('p', { class: 'lede' }, `${done} of ${L.length} lessons done, ${tdone} of ${tasks.length} tasks solved, and ${wdone} of ${wr.length} written answers.`),
    h('div', { class: 'bar noprint' }, h('button', { class: 'btn', onclick: () => print() }, 'Print or save as PDF'), h('button', { class: 'btn plain', onclick: () => { const d = { site: 'CompleteCourseCS' }; for (const k of ['tasks', 'quiz', 'read', 'code', 'lab', 'writes', 'time', 'opened', 'finished', 'sent', 'student', 'class']) d[k] = Store.get(k); download('completecoursecs-backup.json', JSON.stringify(d), 'application/json'); } }, 'Download a backup'), h('button', { class: 'btn plain', onclick: () => rest.click() }, 'Restore a backup'), rest, h('button', { class: 'btn plain', onclick: () => { if (confirm('Erase all progress and saved code on this device? This can’t be undone.')) { for (const k of ['tasks', 'quiz', 'read', 'code', 'lab', 'writes', 'time', 'opened', 'finished', 'sent', 'student', 'class', 'cloud.class', 'pad.python', 'pad.sql', 'pad.lang']) { try { localStorage.removeItem('ccs.' + k); } catch {} delete Store.mem[k]; } Lab.nb = null; route(); } } }, 'Erase everything')),
    h('p', { class: 'quiet noprint' }, 'This is saved only in this browser. On a shared computer, download a backup and then erase.'), cloudPanel(code), classPanel(), h('label', { class: 'printname' }, 'Name for the printout (not saved) ', h('input', { type: 'text', autocomplete: 'off' })),
    h('label', { class: 'noprint printopt' }, h('input', { type: 'checkbox', onchange: (e) => document.body.classList.toggle('printwrites', e.target.checked) }), ' Include my written answers when I print'),
    Q.map((q) => h('section', { class: 'prog q' + q.n }, h('h2', {}, `Quarter ${q.n}: ${q.title}`), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Lesson', 'Tasks and writing', 'Best quiz score', 'Minutes', 'Status'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, L.filter((l) => l.q === q.n).map((l) => { const s = state(l); return h('tr', {}, h('td', {}, h('a', { href: '#/lesson/' + l.id }, `${num(l.id)} ${l.title}`)), h('td', {}, s.work ? `${s.did} of ${s.work}` : 'None'), h('td', {}, `${s.q} of ${l.quiz}`), h('td', {}, String(Klass.minutes(l.id))), h('td', {}, s.done ? 'Done' : s.full ? 'Started' : 'Not started')); })))), h('div', { class: 'pwrites' }, L.filter((l) => l.q === q.n).flatMap((l) => (l.writes || []).filter((i) => Store.get('writes', {})[i]).map((i) => h('div', {}, h('h3', {}, `${num(l.id)}: written answer ${i.slice(-1)}`), h('p', {}, Store.get('writes', {})[i]))))))));
}
// ---------- Teachers ----------
function teachers() {
  const n = (x) => x ? String(x) : 'Not in draft';
  return h('div', { class: 'wrap teach' }, h('h1', {}, 'For teachers'), Cloud.on() ? h('section', { class: 'setup' }, h('h2', {}, 'Teacher dashboard'), h('p', {}, 'Sign in with your email, make a class, and give students its code. Students type the code and their name, with no account. Their scores, minutes and written answers appear live.'), h('a', { class: 'btn big', href: '#/dashboard' }, 'Open the dashboard')) : null, setupPanel(), h('div', { class: 'prose', html: md(`This site covers **Machine Learning and Data Science I** in 36 weeks. It's a draft for teachers to review, and it hasn't been approved by MCPS or MSDE.

## Using it in class

- **Start anywhere.** Every lesson and code box works by itself.
- **No accounts.** Progress stays in the student's browser. If you set up the class gradebook above, students can send their results to your Google Sheet.
- **Collecting work.** Set up the class gradebook above, or have students print a progress report or download notebooks for Canvas.
- **Away from the screen.** Yellow boxes mark discussions and hands-on activities that need no device.
- **Outside courses** such as DataCamp and IBM SkillsBuild are optional links. Check age, consent and district approval before you assign them.

## Teacher guide and answers

Solutions, lesson plans and grading notes are in a separate Word document, so students can't find them here. Please don't upload that file to this website's repository. Quiz answers and answer checks run in the browser, so a determined student could find those. Use them for practice, not for grades.

## Before your first class

1. Open the Code pad on a **student** device and press Run. The first run downloads roughly 20 to 35 MB, so try it on school Wi-Fi with a whole class before you depend on it.
2. Python runs from this website's own files. If a student's code imports a less common library, the site downloads it from cdn.jsdelivr.net or PyPI, which a school filter may block.
3. Use a current version of Chrome or Edge. Asking for typed input with \`input()\` depends on it.

## Pacing, and what changed from the draft

The county draft adds up to 39 weeks for Year 1. This version fits 36, and adds five short lessons for topics in the state's July 2025 draft guide. Check the codes below against the current state standards before you use them in planning.`) }),
    h('div', { class: 'scroll', tabindex: 0, role: 'region', 'aria-label': 'Pacing table' }, h('table', {}, h('thead', {}, h('tr', {}, ['Lesson', 'Weeks here', 'Weeks in draft', 'State guide codes (July 2025 draft)', 'County draft codes'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, L.map((l) => h('tr', { class: l.added ? 'isadd' : l.weeks !== l.was ? 'ischg' : '' }, h('td', {}, h('a', { href: '#/lesson/' + l.id }, `${num(l.id)} ${l.title}`)), h('td', {}, String(l.weeks)), h('td', {}, n(l.was)), h('td', {}, l.cte), h('td', {}, l.draft || 'None listed')))))),
    h('div', { class: 'prose', html: md(`The county draft lists standards only for Quarter 1.

## Changing the lessons

Each lesson is a plain text file in the \`lessons\` folder. On GitHub, open one, press the pencil, edit and commit. The site updates in a minute or two. Titles, weeks and goals are in \`course.js\`.

## Sources

State topics come from MSDE's *Program of Study Guide: Machine Learning and Data Science*, July 2025 draft. Topic order and timing start from the county's draft scope and sequence. Lesson text, code and datasets were written for this site with the help of AI, and should be reviewed by a teacher before use.`) }));
}
const lost = () => h('div', { class: 'wrap' }, h('h1', {}, 'That page isn’t here'), h('p', {}, 'The link may be old. The course map has every lesson.'), h('a', { class: 'btn', href: '#/course' }, 'Open the course map'));
// ---------- Router ----------
let turn = 0;
async function route() {
  const me = ++turn, [, rawPage = '', arg] = location.hash.split('?')[0].split('/'), page = rawPage, main = $('#main');
  Track.stop();
  const make = { '': () => home(new URLSearchParams(location.hash.split('?')[1] || '').get('code')), course, lesson: () => lesson(arg), lab: () => Lab.page(arg), join: joinPage, dashboard, code: pad, data: dataPage, glossary, progress: () => progress(new URLSearchParams(location.hash.split('?')[1] || '').get('code')), teachers }[page] || lost;
  const el = await make(); if (me !== turn) return;
  main.firstChild?.onleave?.(); main.replaceChildren(el); el.onshow?.(); const t = $('h1', main)?.textContent; document.title = page ? `${t} | CompleteCourseCS` : 'CompleteCourseCS: Machine Learning and Data Science I';
  $$('#nav a').forEach((a) => { const k = a.hash.split('/')[1]; a.toggleAttribute('aria-current', k === page || (k === 'course' && page === 'lesson')); }); $('#nav').classList.remove('open'); $('.menu').setAttribute('aria-expanded', 'false');
  const q = page === 'course' && arg && $('#q' + arg); if (q) q.scrollIntoView(); else scrollTo(0, 0); if (route.ran) main.focus({ preventScroll: true }); route.ran = true;
}
$('.menu').onclick = (e) => { const o = $('#nav').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); };
$('.skip').onclick = (e) => { e.preventDefault(); $('#main').focus(); };
addEventListener('hashchange', route); route();
