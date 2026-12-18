// Runs Python and SQL inside a background worker, so a runaway loop can't freeze the page.
import { loadPyodide } from './engine/pyodide.mjs?v=202612180721';

const post = (m) => self.postMessage(m);
const jspi = typeof WebAssembly.Suspending === 'function' && typeof WebAssembly.promising === 'function';
const base = new URL('./', self.location.href).href;
let py, driver, waitingInput = null;

const boot = (async () => {
  post({ type: 'status', text: 'Starting Python. The first time can take up to a minute.' });
  py = await loadPyodide({ indexURL: base + 'engine/', env: { MPLBACKEND: 'agg', HOME: '/home/pyodide', MPLCONFIGDIR: '/tmp/mpl' } });
  for (const f of ['survey.csv', 'snacks.csv', 'songs.csv', 'messy_survey.csv']) {
    const r = await fetch(base + 'data/' + f);
    if (r.ok) py.FS.writeFile(f, new Uint8Array(await r.arrayBuffer()));
  }
  py.registerJsModule('_ccs', {
    emit: (kind, data) => post({ type: 'out', id: self.currentId, kind, data }),
    ask: (prompt) => new Promise((ok) => { waitingInput = ok; post({ type: 'input', id: self.currentId, prompt }); }),
    save: (name, bytes) => post({ type: 'save', name, bytes: bytes.toJs ? bytes.toJs() : bytes }),
  });
  const src = await (await fetch(base + 'driver.py?v=202612180721')).text();
  py.runPython(src);
  driver = py.globals.get('run_cell');
  py.setStdout({ write: (b) => { post({ type: 'out', id: self.currentId, kind: 'text', data: dec.decode(b, { stream: true }) }); return b.length; } });
  py.setStderr({ write: (b) => { post({ type: 'out', id: self.currentId, kind: 'warn', data: dec2.decode(b, { stream: true }) }); return b.length; } });
  post({ type: 'ready' });
})();
const dec = new TextDecoder(), dec2 = new TextDecoder();
boot.catch((e) => post({ type: 'fatal', text: String(e && e.message || e) }));

const nice = { pandas: 'Pandas', matplotlib: 'Matplotlib', 'scikit-learn': 'scikit-learn' };
async function packages(code, sql) {
  let probe = code.split('\n').filter((l) => !/^\s*[!%]/.test(l)).join('\n');
  const want = [];
  if (sql || /^\s*%%?sql/m.test(code)) want.push('pandas');
  if (/\.plot\b|\.hist\(|\.boxplot\(/.test(probe)) want.push('matplotlib');
  if (/https?:\/\//.test(probe)) want.push('pyodide-http');
  if (/^\s*[!%]pip\s+install/m.test(code)) want.push('micropip');
  const cb = { messageCallback: (m) => {
    const hit = /^Loading (.+)/.exec(m); if (!hit) return;
    const names = hit[1].split(', ').map((n) => nice[n]).filter(Boolean);
    if (names.length) post({ type: 'status', text: 'Loading ' + names.join(' and ') + '.' });
  }, errorCallback: () => {} };
  const pypi = [...new Set([...probe.matchAll(/^\s*(?:import|from)\s+(seaborn|plotly)\b/gm)].map((m) => m[1]))];
  if (pypi.length) want.push('micropip');
  if (want.length) await py.loadPackage(want, cb);
  for (const p of pypi) { if (py.runPython(`import importlib.util; importlib.util.find_spec('${p}') is None`)) { post({ type: 'status', text: 'Downloading ' + p + '. This needs internet access to pypi.org.' }); try { await py.pyimport('micropip').install(p); } catch (e) { post({ type: 'out', id: self.currentId, kind: 'warn', data: `Couldn't download ${p}: ${(String(e).trim().split('\n').pop() || 'no internet access to pypi.org')}\n` }); } } }
  try { await py.loadPackagesFromImports(probe, cb); } catch (e) { /* syntax errors are reported when the code runs */ }
}

let chain = Promise.resolve();
self.onmessage = ({ data: m }) => {
  if (m.type === 'input') { if (waitingInput) { const f = waitingInput; waitingInput = null; f(m.value); } return; }
  chain = chain.then(() => handle(m)).catch((e) => post({ type: 'done', id: m.id, ok: false, error: String(e && e.message || e) }));
};
async function handle(m) {
  await boot;
  if (m.type === 'file') { py.FS.writeFile(m.name, m.bytes); py.globals.get('note_file')(m.name); return; }
  if (m.type === 'reset') { py.globals.get('reset_scope')(m.scope); return; }
  if (m.type !== 'run') return;
  self.currentId = m.id;
  await packages(m.code + '\n' + (m.check || ''), m.lang === 'sql' || (m.check || '').includes('pd.'));
  post({ type: 'status', text: 'Running.' });
  // Stack switching (needed only for input()) exists in recent Chrome and Edge. Elsewhere, run normally.
  let run = driver;
  if (jspi && driver.callPromising) run = driver.callPromising.bind(driver);
  const res = await run(m.code, m.lang || 'python', m.scope || '', m.check || '');
  const r = res && res.toJs ? res.toJs({ dict_converter: Object.fromEntries }) : res;
  if (res && res.destroy) res.destroy();
  post({ type: 'done', id: m.id, ...r });
}
