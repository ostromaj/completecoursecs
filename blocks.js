// Turns a lesson text file into a page: reading, runnable code, tasks, practice sheets and quizzes.
const parts = (body) => { // splits "--- hint" style sections
  const out = { main: [] }; let k = 'main';
  for (const l of body.split('\n')) { const m = /^--- (\w+)\s*$/.exec(l); if (m) { k = m[1]; out[k] = []; } else out[k].push(l); }
  return Object.fromEntries(Object.entries(out).map(([a, b]) => [a, b.join('\n').replace(/^\n+|\n+$/g, '')]));
};
function splitLesson(src) {
  splitLesson.tables = 0;
  const list = []; let buf = [], fence = null;
  const flush = () => { if (buf.join('').trim()) list.push({ kind: 'md', body: buf.join('\n') }); buf = []; };
  for (const l of src.split('\n')) {
    if (fence) { if (l === '```') { list.push(fence); fence = null; } else fence.lines.push(l); continue; }
    const m = /^```(run-sql|run|task-sql|task|sheet|write|quiz|vocab|links|try|notebook)\b ?(.*)$/.exec(l);
    if (m) { flush(); fence = { kind: m[1], arg: m[2], lines: [] }; } else buf.push(l);
  }
  flush();
  return list.map((b) => b.lines ? { ...b, body: b.lines.join('\n') } : b);
}
function codeBlock(b, lesson) {
  const sql = b.kind.endsWith('sql'), task = b.kind.startsWith('task');
  const p = parts(b.body), [id, title, flag] = task ? b.arg.split(' | ') : [];
  const saved = task ? Store.get('code', {})[id] : undefined;
  const host = h('div', { class: 'ed' }), out = h('div', { class: 'out', hidden: true }), fb = h('div', { class: 'fb', role: 'status' });
  const runB = h('button', { class: 'btn' }, 'Run'), stopB = h('button', { class: 'btn plain', hidden: true }, 'Stop');
  const checkB = task && h('button', { class: 'btn check' }, 'Check my answer');
  const resetB = h('button', { class: 'btn plain' }, 'Start over');
  const hints = task && p.hint ? p.hint.split('\n').filter(Boolean) : []; let shown = 0;
  const hintBox = h('ul', { class: 'hints', hidden: true }), hintB = hints.length && h('button', { class: 'btn plain' }, `Hint (${hints.length})`);
  const el = h(task ? 'section' : 'div', { class: 'code ' + (task ? 'task' : 'demo'), id: task ? 'task-' + id : null },
    task ? h('h3', {}, flag === 'challenge' ? h('span', { class: 'tag chal' }, 'Challenge') : null, title) : null, host,
    h('div', { class: 'bar' }, checkB || runB, checkB ? runB : null, stopB, hintB || null, resetB), hintBox, out, fb);
  if (checkB) runB.classList.add('plain');
  const cm = editor(host, saved ?? p.main, sql ? 'sql' : 'python', task ? 'Code for ' + title : 'Example code');
  el.refresh = () => cm.refresh(); el.cm = cm;
  if (task) { cm.on('change', () => { Store.patch('code', id, cm.getValue()); }); if (Store.get('tasks', {})[id]) el.classList.add('done'); }
  const go = async (check) => {
    [runB, checkB].forEach((x) => x && (x.disabled = true)); stopB.hidden = false; fb.className = 'fb'; fb.textContent = '';
    const o = outputTo(out);
    const r = await Py.run({ code: cm.getValue(), lang: sql ? 'sql' : 'python', check: check ? p.check : '' }, o);
    o.finish(r); [runB, checkB].forEach((x) => x && (x.disabled = false)); stopB.hidden = true;
    if (check && r.ok) {
      fb.textContent = r.passed ? 'Correct. Nice work.' : r.feedback; fb.classList.add(r.passed ? 'yes' : 'no');
      if (r.passed) { Store.patch('tasks', id, 1); el.classList.add('done'); document.dispatchEvent(new Event('progress')); }
    }
  };
  runB.onclick = () => go(false); if (checkB) checkB.onclick = () => go(true); stopB.onclick = () => Py.stop('You stopped the code. Press Run to start again.');
  cm.addKeyMap({ 'Shift-Enter': () => go(false), 'Ctrl-Enter': () => go(!!task), 'Cmd-Enter': () => go(!!task) });
  resetB.onclick = () => { if (cm.getValue() !== p.main && !confirm('Replace your code with the original?')) return; cm.setValue(p.main); if (task) Store.patch('code', id, undefined); out.hidden = true; fb.textContent = ''; fb.className = 'fb'; };
  if (hintB) hintB.onclick = () => { hintBox.hidden = false; if (shown < hints.length) hintBox.append(h('li', { html: md(hints[shown++].replace(/\*/g, '\\*')) })); hintB.textContent = shown < hints.length ? `Next hint (${hints.length - shown})` : 'No more hints'; hintB.disabled = shown >= hints.length; };
  return el;
}
// ---------- Practice sheet: a small spreadsheet with real formulas ----------
const Sheet = {
  colNum: (c) => [...c].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1,
  evaluate(raw, get) {
    if (!String(raw).startsWith('=')) { const t = String(raw).trim(); return t !== '' && !isNaN(t) ? Number(t) : t; }
    const s = raw.slice(1).replace(/[“”]/g, '"'); const toks = []; let m;
    const re = /\s*(?:("(?:[^"]|"")*")|(\d+\.?\d*|\.\d+)|(\$?[A-Za-z]{1,2}\$?\d+)(?![A-Za-z(.])|([A-Za-z][A-Za-z.]*)|(<=|>=|<>|[-+*/^&=<>(),:%]))/y;
    while (re.lastIndex < s.length) { if (!s.slice(re.lastIndex).trim()) break; m = re.exec(s); if (!m) throw '#ERROR!'; toks.push(m[1] != null ? ['s', m[1].slice(1, -1).replace(/""/g, '"')] : m[2] ? ['n', +m[2]] : m[3] ? ['c', m[3].replace(/\$/g, '').toUpperCase()] : m[4] ? ['f', m[4].toUpperCase()] : ['o', m[5]]); }
    let i = 0; const is = (v) => toks[i] && toks[i][0] === 'o' && toks[i][1] === v, eat = (v) => is(v) ? (i++, true) : false, need = (v) => { if (!eat(v)) throw '#ERROR!'; };
    const num = (v) => { if (Array.isArray(v)) throw '#VALUE!'; if (v === '') return 0; if (typeof v === 'boolean') return +v; const n = typeof v === 'number' ? v : Number(v); if (isNaN(n)) throw '#VALUE!'; return n; };
    const cell = (a) => { const v = get(a); if (typeof v === 'string' && /^#[A-Z/0!?]+$/.test(v)) throw v; return v; };
    const cmp = () => { let a = cat(); for (;;) { const op = ['<=', '>=', '<>', '=', '<', '>'].find(is); if (!op) return a; i++; let b = cat(); if (typeof a === 'string' && typeof b === 'string') { a = a.toLowerCase(); b = b.toLowerCase(); } a = { '<=': a <= b, '>=': a >= b, '<>': a !== b, '=': a === b, '<': a < b, '>': a > b }[op]; } };
    const cat = () => { let a = add(); while (eat('&')) a = String(a) + String(add()); return a; };
    const add = () => { let a = mul(); for (;;) { if (eat('+')) a = num(a) + num(mul()); else if (eat('-')) a = num(a) - num(mul()); else return a; } };
    const mul = () => { let a = pow(); for (;;) { if (eat('*')) a = num(a) * num(pow()); else if (eat('/')) { const d = num(pow()); if (d === 0) throw '#DIV/0!'; a = num(a) / d; } else return a; } };
    const pow = () => { let a = un(); while (eat('^')) a = num(a) ** num(un()); return a; };
    const un = () => { if (eat('-')) return -num(un()); if (eat('+')) return num(un()); let a = atom(); while (eat('%')) a = num(a) / 100; return a; };
    const atom = () => {
      const t = toks[i++]; if (!t) throw '#ERROR!';
      if (t[0] === 'n' || t[0] === 's') return t[1];
      if (t[0] === 'c') {
        if (!eat(':')) return cell(t[1]);
        const e = toks[i++]; if (!e || e[0] !== 'c') throw '#ERROR!';
        const p = (a) => [Sheet.colNum(a.match(/[A-Z]+/)[0]), +a.match(/\d+/)[0]], [c1, r1] = p(t[1]), [c2, r2] = p(e[1]), L = [];
        for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) L.push(cell(String.fromCharCode(65 + c) + r));
        return L;
      }
      if (t[0] === 'f') {
        if (t[1] === 'TRUE' || t[1] === 'FALSE') return t[1] === 'TRUE';
        if (!is('(')) throw '#NAME?'; i++;
        const args = []; if (!eat(')')) { do args.push(cmp()); while (eat(',')); need(')'); }
        return fn(t[1], args);
      }
      if (t[1] === '(') { const v = cmp(); need(')'); return v; } throw '#ERROR!';
    };
    const nums = (a) => a.flat().filter((v) => typeof v === 'number');
    const fn = (f, a) => {
      const n = nums(a), sum = n.reduce((x, y) => x + y, 0), sorted = [...n].sort((x, y) => x - y);
      const q = (p) => { if (!sorted.length) throw '#NUM!'; const k = p * (sorted.length - 1), lo = Math.floor(k); return sorted[lo] + (k - lo) * ((sorted[lo + 1] ?? sorted[lo]) - sorted[lo]); };
      const sd = (d) => { if (n.length - d < 1) throw '#DIV/0!'; const u = sum / n.length; return Math.sqrt(n.reduce((x, y) => x + (y - u) ** 2, 0) / (n.length - d)); };
      switch (f) {
        case 'SUM': return sum; case 'AVERAGE': if (!n.length) throw '#DIV/0!'; return sum / n.length;
        case 'COUNT': return n.length; case 'COUNTA': return a.flat().filter((v) => v !== '').length;
        case 'MIN': return n.length ? sorted[0] : 0; case 'MAX': return n.length ? sorted.at(-1) : 0;
        case 'MEDIAN': return q(.5); case 'STDEV': case 'STDEV.S': return sd(1); case 'STDEVP': case 'STDEV.P': return sd(0);
        case 'AND': return a.flat().every(Boolean); case 'OR': return a.flat().some(Boolean); case 'NOT': return !a[0];
        case 'QUARTILE': if (a.length < 2) throw '#N/A'; { const qn = num(a[1]); sorted.length = 0; sorted.push(...nums([a[0]]).sort((x, y) => x - y)); return q(qn / 4); }
        case 'MODE': { const c = new Map(); n.forEach((v) => c.set(v, (c.get(v) || 0) + 1)); const best = [...c].sort((x, y) => y[1] - x[1])[0]; if (!best || best[1] < 2) throw '#N/A'; return best[0]; }
        case 'ROUND': { const k = 10 ** num(a[1] ?? 0); return Math.round(num(a[0]) * k + 1e-9) / k; } case 'SQRT': if (num(a[0]) < 0) throw '#NUM!'; return Math.sqrt(num(a[0])); case 'ABS': return Math.abs(num(a[0]));
        case 'IF': if (a.length < 2) throw '#N/A'; return a[0] ? a[1] : a[2] ?? false;
        case 'COUNTIF': case 'SUMIF': {
          if (a.length < 2) throw '#N/A'; const c = /^(<=|>=|<>|=|<|>)?(.*)$/.exec(String(a[1])), op = c[1] || '=', w = c[2] !== '' && !isNaN(c[2]) ? +c[2] : c[2].toLowerCase(); const L = [].concat(a[0]), S = [].concat(a[2] ?? a[0]);
          const ok = (v) => { if (typeof v === 'string') v = v.toLowerCase(); if (op === '<>') return v !== w; if (typeof v !== typeof w || v === '') return false; return { '=': v === w, '<': v < w, '>': v > w, '<=': v <= w, '>=': v >= w }[op]; };
          return L.reduce((t, v, k) => t + (ok(v) ? (f === 'COUNTIF' ? 1 : typeof S[k] === 'number' ? S[k] : 0) : 0), 0);
        }
        default: throw '#NAME?';
      }
    };
    const v = cmp(); if (i < toks.length) throw '#ERROR!'; return Array.isArray(v) ? v[0] : v;
  },
};
function sheetBlock(b) {
  const p = parts(b.body), [id, title, flag] = b.arg.split(' | ');
  const grid0 = p.grid.split('\n').map((r) => r.split('|').map((c) => c.trim())), cols = Math.max(...grid0.map((r) => r.length));
  const saved = Store.get('code', {})[id], data = {}; let cur = null;
  const checks = p.check.split('\n').map((l) => l.split(' | '));
  grid0.forEach((r, y) => { for (let x = 0; x < cols; x++) data[String.fromCharCode(65 + x) + (y + 1)] = r[x] ?? ''; }); const orig = { ...data }; Object.assign(data, saved || {});
  const value = (a, seen = new Set()) => { if (seen.has(a)) return '#REF!'; if (!(a in data)) return ''; const s = new Set(seen).add(a); try { return Sheet.evaluate(data[a], (k) => value(k, s)); } catch (e) { return typeof e === 'string' ? e : '#ERROR!'; } };
  const fmt = (v) => typeof v === 'number' ? String(Math.round(v * 1e4) / 1e4) : typeof v === 'boolean' ? String(v).toUpperCase() : v;
  const bar = h('input', { class: 'fx', 'aria-label': 'Formula bar', autocomplete: 'off', spellcheck: 'false' }), name = h('span', { class: 'cellname' }, 'Cell'), fb = h('div', { class: 'fb', role: 'status' });
  const inputs = {}, todo = new Set(checks.map((c) => c[0]));
  const draw = () => { for (const [a, inp] of Object.entries(inputs)) { if (document.activeElement !== inp) inp.value = fmt(value(a)); inp.classList.toggle('num', typeof value(a) === 'number'); inp.classList.toggle('bad', /^#/.test(value(a))); } };
  const put = (a, v) => { data[a] = v; Store.patch('code', id, Object.fromEntries(Object.entries(data).filter(([k, x]) => x !== orig[k]))); draw(); };
  const table = h('table', { class: 'grid' }, h('thead', {}, h('tr', {}, h('td', { class: 'corner' }), ...Array.from({ length: cols }, (_, x) => h('th', { scope: 'col' }, String.fromCharCode(65 + x))))),
    h('tbody', {}, grid0.map((r, y) => h('tr', {}, h('th', { scope: 'row' }, String(y + 1)), ...Array.from({ length: cols }, (_, x) => {
      const a = String.fromCharCode(65 + x) + (y + 1);
      const inp = inputs[a] = h('input', { 'aria-label': 'Cell ' + a, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', size: 10 });
      inp.onfocus = () => { cur = a; inp.value = data[a]; bar.value = data[a]; name.textContent = a; };
      inp.oninput = () => { put(a, inp.value); bar.value = inp.value; }; inp.onblur = () => draw();
      inp.onkeydown = (e) => { const go = (dx, dy) => { const t = inputs[String.fromCharCode(65 + x + dx) + (y + 1 + dy)]; if (t) { e.preventDefault(); t.focus(); } }; if (e.key === 'Enter' || e.key === 'ArrowDown') go(0, 1); else if (e.key === 'ArrowUp') go(0, -1); };
      return h('td', { class: todo.has(a) ? 'todo' : y === 0 ? 'head' : '' }, inp);
    })))));
  bar.oninput = () => { if (cur) put(cur, bar.value); }; bar.onkeydown = (e) => { if (e.key === 'Enter' && cur) inputs[cur].focus(); };
  const checkB = h('button', { class: 'btn check' }, 'Check my answer'), resetB = h('button', { class: 'btn plain' }, 'Start over');
  const el = h('section', { class: 'code task sheet', id: 'task-' + id }, h('h3', {}, flag === 'challenge' ? h('span', { class: 'tag chal' }, 'Challenge') : null, title), h('p', {}, p.main), h('div', { class: 'fxbar' }, name, bar), h('div', { class: 'scroll' }, table), h('div', { class: 'bar' }, checkB, resetB), fb);
  if (Store.get('tasks', {})[id]) el.classList.add('done');
  checkB.onclick = () => {
    fb.className = 'fb no';
    for (const [a, want, must, tip] of checks) {
      const raw = data[a], v = value(a);
      if (raw === '') { fb.textContent = `${a} is empty. ${tip}`; inputs[a].focus(); return; }
      if (!raw.startsWith('=')) { fb.textContent = `${a} needs a formula that starts with an equals sign.`; inputs[a].focus(); return; }
      if (/^#/.test(v)) { fb.textContent = `${a} shows ${v}. ${tip}`; inputs[a].focus(); return; }
      const right = isNaN(want) ? v === want : Math.abs(v - want) < 0.005;
      if (!right) { fb.textContent = `${a} isn't right yet. ${tip}`; inputs[a].focus(); return; }
      if (!raw.toUpperCase().replace(/\$/g, '').includes(must)) { fb.textContent = `${a} has the right answer, but use ${must} in your formula.`; inputs[a].focus(); return; }
    }
    fb.className = 'fb yes'; fb.textContent = 'Correct. Nice work.'; Store.patch('tasks', id, 1); el.classList.add('done'); document.dispatchEvent(new Event('progress'));
  };
  resetB.onclick = () => { if (!confirm('Clear your formulas and start over?')) return; Object.assign(data, orig); Store.patch('code', id, undefined); bar.value = ''; fb.textContent = ''; fb.className = 'fb'; draw(); };
  draw(); el.put = put; return el;
}
const words = (t) => (t.trim().match(/\S+/g) || []).length, MIN_WORDS = 15;
function writeBlock(b) {
  const [id, title, flag] = b.arg.split(' | '), p = parts(b.body);
  const ta = h('textarea', { rows: 6, 'aria-label': 'Your answer to: ' + title, spellcheck: 'true' }), count = h('p', { class: 'wc', 'aria-live': 'polite' });
  const el = h('section', { class: 'write', id: 'task-' + id }, h('h3', {}, flag === 'challenge' ? h('span', { class: 'tag chal' }, 'Challenge') : null, title), h('div', { class: 'prose', html: md(p.main) }), ta, count);
  const show = () => { const n = words(ta.value), done = n >= MIN_WORDS; count.textContent = n ? `${n} words${done ? '. Saved on this device.' : `. Write at least ${MIN_WORDS}.`}` : `Write at least ${MIN_WORDS} words. Your answer saves on this device as you type.`; el.classList.toggle('done', done); return done; };
  ta.value = Store.get('writes', {})[id] || ''; show();
  ta.oninput = () => { Store.patch('writes', id, ta.value.trim() ? ta.value : undefined); const before = el.classList.contains('done'); if (show() !== before) document.dispatchEvent(new Event('progress')); };
  return el;
}
function quizBlock(b, lesson) {
  const qs = []; for (const l of b.body.split('\n')) { const t = l.slice(2); if (l.startsWith('? ')) qs.push({ q: t, o: [] }); else if (/^[-+] /.test(l)) qs.at(-1).o.push({ t, ok: l[0] === '+' }); else if (l.startsWith('! ')) qs.at(-1).why = t; }
  for (const q of qs) for (let i = q.o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q.o[i], q.o[j]] = [q.o[j], q.o[i]]; }
  const el = h('section', { class: 'quiz', id: 'quiz' }, h('h2', {}, 'Quick quiz')), res = h('p', { class: 'fb', role: 'status' });
  qs.forEach((q, i) => {
    const why = h('p', { class: 'why', hidden: true });
    const f = h('fieldset', {}, h('legend', {}, q.q), q.o.map((o, k) => h('label', {}, h('input', { type: 'radio', name: `${lesson.id}-q${i}`, value: k }), h('span', {}, o.t))), why);
    f.mark = () => { const c = f.querySelector('input:checked'); if (!c) return null; const ok = q.o[c.value].ok; $$('label', f).forEach((l, k) => { l.className = k == c.value ? (ok ? 'right' : 'wrong') : ''; }); why.hidden = false; why.textContent = (ok ? 'Yes. ' : 'Not quite. ') + (ok ? q.why : 'Look back at the lesson and try another answer.'); return ok; };
    f.onchange = () => { $$('label', f).forEach((l) => { l.className = ''; }); why.hidden = true; }; el.append(f);
  });
  const btn = h('button', { class: 'btn check' }, 'Check my answers');
  btn.onclick = () => {
    const r = $$('fieldset', el).map((f) => f.mark()), blank = r.filter((x) => x === null).length, right = r.filter(Boolean).length;
    if (blank) { res.className = 'fb no'; res.textContent = `${blank} ${blank === 1 ? 'question still needs' : 'questions still need'} an answer.`; return; }
    res.className = 'fb ' + (right === qs.length ? 'yes' : 'no'); res.textContent = right === qs.length ? `All ${qs.length} correct.` : `${right} of ${qs.length} correct. Change your answers and check again.`;
    const best = Store.get('quiz', {})[lesson.id] || 0; if (right > best) Store.patch('quiz', lesson.id, right); document.dispatchEvent(new Event('progress'));
  };
  el.append(btn, res); return el;
}
const vocabOf = (src) => splitLesson(src).filter((b) => b.kind === 'vocab').flatMap((b) => b.body.split('\n').filter(Boolean).map((l) => { const i = l.indexOf(': '); return [l.slice(0, i), l.slice(i + 2)]; }));
function renderBlock(b, lesson) {
  switch (b.kind) {
    case 'md': { return h('div', { class: 'prose', html: md(b.body).replace(/<table>/g, () => `<div class="scroll" tabindex="0" role="region" aria-label="Table ${++splitLesson.tables}"><table>`).replace(/<\/table>/g, '</table></div>').replace(/<pre>/g, '<pre tabindex="0">') }); }
    case 'sheet': return sheetBlock(b);
    case 'write': return writeBlock(b);
    case 'quiz': return quizBlock(b, lesson);
    case 'vocab': return h('section', { class: 'vocab' }, h('h2', {}, 'Words to know'), h('dl', {}, vocabOf('```vocab\n' + b.body + '\n```').map(([t, d]) => h('div', {}, h('dt', {}, t), h('dd', {}, d)))));
    case 'links': return h('section', { class: 'more' }, h('h2', {}, 'Go further'), h('p', {}, 'These are optional. The lesson is complete without them.'), h('ul', {}, b.body.split('\n').filter(Boolean).map((l) => { const [t, u, n] = l.split(' | '); return h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, t), h('span', {}, n)); })));
    case 'try': return h('section', { class: 'try' }, h('h3', {}, b.arg), h('div', { class: 'prose', html: md(b.body) }));
    case 'notebook': { const [f, t] = b.body.trim().split(' | '); return h('section', { class: 'nbcard' }, h('h3', {}, t), h('div', { class: 'bar' }, h('a', { class: 'btn', href: '#/lab/' + f }, 'Open in Notebook Lab'), h('a', { class: 'btn plain', href: 'notebooks/' + f, download: f }, 'Download'), colabLink(f))); }
    default: return codeBlock(b, lesson);
  }
}
function colabLink(f) { // works when the site is on GitHub Pages
  const m = /^([\w-]+)\.github\.io$/.exec(location.hostname), repo = location.pathname.split('/').filter(Boolean)[0];
  return m && repo && !/\.html$/.test(repo) ? h('a', { class: 'btn plain', target: '_blank', rel: 'noopener', href: `https://colab.research.google.com/github/${m[1]}/${repo}/blob/main/notebooks/${f}` }, 'Open in Colab') : null;
}
function lessonNotebook(lesson, src) {
  const cells = [{ cell_type: 'markdown', metadata: {}, source: `# ${lesson.title}\n\nFrom CompleteCourseCS, lesson ${lesson.id}. In Colab, upload the CSV files from the Data page first.` }];
  const sqlCell = (q) => 'pd.read_sql("""\n' + q.trim() + '\n""", con)';
  if (/^```(run|task)-sql/m.test(src)) cells.push({ cell_type: 'code', metadata: {}, execution_count: null, outputs: [], source: '# Run this first. It loads the practice tables into a small database.\nimport sqlite3\nimport pandas as pd\ncon = sqlite3.connect(":memory:")\nfor name in ["survey", "snacks", "songs"]:\n    pd.read_csv(name + ".csv").to_sql(name, con, index=False)' });
  for (const b of splitLesson(src)) {
    const mk = (t) => cells.push({ cell_type: 'markdown', metadata: {}, source: t }), cd = (t) => cells.push({ cell_type: 'code', metadata: {}, execution_count: null, outputs: [], source: t });
    if (b.kind === 'md') mk(b.body.trim()); else if (b.kind === 'run') cd(b.body); else if (b.kind === 'run-sql') cd(sqlCell(b.body));
    else if (b.kind.startsWith('task')) { const id = b.arg.split(' | ')[0]; mk('### Task: ' + b.arg.split(' | ')[1]); const c = Store.get('code', {})[id] ?? parts(b.body).main; cd(b.kind === 'task-sql' ? sqlCell(c) : c); }
    else if (b.kind === 'write') { const [id, t] = b.arg.split(' | '); mk(`### Write: ${t}\n\n${parts(b.body).main}\n\n**My answer:** ${Store.get('writes', {})[id] || ''}`); }
    else if (b.kind === 'try') mk('### ' + b.arg + '\n\n' + b.body); else if (b.kind === 'vocab') mk('## Words to know\n\n' + b.body.split('\n').map((l) => '- **' + l.replace(': ', ':** ')).join('\n'));
  }
  return JSON.stringify({ nbformat: 4, nbformat_minor: 0, metadata: { colab: { provenance: [] }, kernelspec: { name: 'python3', display_name: 'Python 3' }, language_info: { name: 'python' } }, cells: cells.map((c) => ({ ...c, source: c.source.split(/(?<=\n)/) })) }, null, 1);
}
