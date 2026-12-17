// Notebook Lab: opens, runs, edits and saves .ipynb files, the format Colab uses.
const join = (s) => Array.isArray(s) ? s.join('') : (s ?? '');
const Lab = {
  nb: null, name: 'my-notebook.ipynb', root: null, views: [], stopAll: false,
  blank: () => ({ nbformat: 4, nbformat_minor: 0, metadata: { colab: { provenance: [] }, kernelspec: { name: 'python3', display_name: 'Python 3' }, language_info: { name: 'python' } }, cells: [{ cell_type: 'markdown', metadata: {}, source: '# My notebook\n\nPress **Edit** to change this text.' }, { cell_type: 'code', metadata: {}, source: '', outputs: [], execution_count: null }] }),
  parse(text) {
    let nb; try { nb = JSON.parse(text); } catch { throw new Error("That file isn't a notebook. In Colab, choose File, then Download, then Download .ipynb."); }
    let cells = nb.cells || nb.worksheets?.[0]?.cells; if (!Array.isArray(cells)) throw new Error("That file doesn't contain any notebook cells.");
    cells = cells.map((c) => ({ ...c, cell_type: c.cell_type === 'code' ? 'code' : 'markdown', source: join(c.source ?? c.input), metadata: c.metadata || {}, ...(c.cell_type === 'code' ? { outputs: c.outputs || [], execution_count: c.execution_count ?? null } : {}) }));
    return { nbformat: 4, nbformat_minor: nb.nbformat_minor ?? 0, metadata: nb.metadata || {}, cells };
  },
  load(nb, name) { this.nb = nb; this.name = name || this.name; Py.stop(); this.draw(); this.save(); },
  save() {
    clearTimeout(this.t); this.t = setTimeout(() => {
      const ok = Store.set('lab', { name: this.name, nb: { ...this.nb, cells: this.nb.cells.map((c) => c.cell_type === 'code' ? { ...c, outputs: [] } : c) } });
      const s = $('#lab-saved'); if (s) s.textContent = ok ? 'Saved on this device' : "Couldn't save here. Download your notebook.";
    }, 400);
  },
  msg(t, bad) { const m = $('#lab-msg'); if (m) { m.textContent = t; m.className = 'fb ' + (bad ? 'no' : 'yes'); } },
  async open(file) { try { const t = await file.text(); this.load(this.parse(t), file.name); this.msg(`Opened ${file.name} with ${this.nb.cells.length} cells. Press Run all to run it.`); } catch (e) { this.msg(e.message, true); } },
  async data(file) { const b = new Uint8Array(await file.arrayBuffer()); Py.addFile(file.name, b); this.msg(`Added ${file.name}. Open it with pd.read_csv("${file.name}") or the right reader for its type.`); this.files(); },
  files() { const el = $('#lab-files'); if (el) el.textContent = ['survey.csv', 'snacks.csv', 'songs.csv', 'messy_survey.csv', ...[...Py.files.keys()]].filter((x, i, a) => a.indexOf(x) === i).join(', '); },
  async take(files) { for (const f of files) { if (/\.ipynb$/i.test(f.name)) await this.open(f); else if (/\.py$/i.test(f.name)) { const t = await f.text(); this.nb.cells.push({ cell_type: 'code', metadata: {}, source: t, outputs: [], execution_count: null }); this.draw(); this.save(); this.msg(`Added ${f.name} as a new code cell.`); } else await this.data(f); } },
  async link(url) {
    url = url.trim(); let m;
    if (/colab\.research\.google\.com\/drive|drive\.google\.com/.test(url)) return this.msg('Google keeps Drive notebooks private, so links to them can’t be opened here. In Colab choose File, then Download, then Download .ipynb. Then press Open notebook.', true);
    if ((m = /colab\.research\.google\.com\/github\/([^?#]+)/.exec(url))) url = 'https://github.com/' + m[1];
    if ((m = /github\.com\/([^/]+)\/([^/]+)\/(?:blob|raw)\/([^?#]+)/.exec(url))) url = `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`;
    if (!/^https:\/\//.test(url)) return this.msg('Paste a full web address that starts with https://', true);
    this.msg('Opening the link.');
    try { const r = await fetch(url); if (!r.ok) throw 0; const nb = this.parse(await r.text()); this.load(nb, decodeURIComponent(url.split('/').pop())); this.msg(`Opened ${this.name}.`); }
    catch (e) { this.msg(e.message || "That link couldn't be opened. Make sure it's public, or download the file and press Open notebook.", true); }
  },
  async starter(f) { try { const r = await fetch('notebooks/' + f); if (!r.ok) throw new Error('That starter notebook is missing.'); this.load(this.parse(await r.text()), f); this.msg(`Opened ${f}.`); } catch (e) { this.msg(e.message, true); } },
  export() {
    const nb = { ...this.nb, cells: this.nb.cells.map((c) => ({ ...c, source: c.source.split(/(?<=\n)/) })) };
    download(this.name.endsWith('.ipynb') ? this.name : this.name + '.ipynb', JSON.stringify(nb, null, 1), 'application/x-ipynb+json');
  },
  toOutputs(keep, r) {
    const o = []; const stream = (n, t) => { const l = o.at(-1); if (l?.output_type === 'stream' && l.name === n) l.text += t; else o.push({ output_type: 'stream', name: n, text: t }); };
    for (const [k, d] of keep) { if (k === 'text') stream('stdout', d); else if (k === 'warn') stream('stderr', d); else if (k === 'note') stream('stdout', d + '\n'); else if (k === 'image') o.push({ output_type: 'display_data', metadata: {}, data: { 'image/png': d.src, 'text/plain': [d.alt] } }); else if (k === 'html') o.push({ output_type: 'display_data', metadata: {}, data: { 'text/html': d, 'text/plain': ['Table'] } }); }
    if (!r.ok) { const [e, ...rest] = r.error.split('\n').at(-1).split(': '); o.push({ output_type: 'error', ename: e, evalue: rest.join(': '), traceback: r.error.split('\n') }); }
    return o;
  },
  oldOutputs(box, outs) {
    if (!outs?.length) return; const o = outputTo(box);
    for (const x of outs) {
      if (x.output_type === 'stream') o.onOut(x.name === 'stderr' ? 'warn' : 'text', join(x.text));
      else if (x.output_type === 'error') o.onOut('warn', `${x.ename}: ${x.evalue}\n`);
      else { const d = x.data || {}; if (d['image/png']) o.onOut('image', { src: join(d['image/png']).replace(/\s/g, ''), alt: 'Saved chart' }); else if (d['text/html']) o.onOut('html', join(d['text/html'])); else if (d['text/plain']) o.onOut('text', join(d['text/plain']) + '\n'); }
    }
    $('.o-status', box)?.remove();
  },
  async runCell(i) {
    const c = this.nb.cells[i], v = this.views[i]; if (!c || c.cell_type !== 'code') return true;
    if (!c.source.trim()) { v.out.hidden = true; return true; }
    const keep = [], o = outputTo(v.out, keep); v.el.classList.add('busy'); v.run.disabled = true; $('#lab-stop').disabled = false;
    const r = await Py.run({ code: c.source, lang: 'python', scope: 'lab' }, o); o.finish(r);
    v.el.classList.remove('busy'); v.run.disabled = false; if (!Py.jobs.size) $('#lab-stop').disabled = true;
    c.outputs = this.toOutputs(keep, r); if (r.ok) { c.execution_count = this.count = (this.count || 0) + 1; v.num.textContent = `Run ${this.count}`; }
    return r.ok;
  },
  async runAll() {
    Py.reset('lab'); this.count = 0; const nb = this.nb;
    for (let i = 0; i < nb.cells.length; i++) { if (this.nb !== nb) return; if (!(await this.runCell(i))) { if (this.nb !== nb) return; this.msg(`Stopped at cell ${i + 1} because of an error.`, true); this.views[i]?.el.scrollIntoView({ block: 'center' }); return; } }
    this.msg('Every cell ran from top to bottom.');
  },
  add(type, at) { this.nb.cells.splice(at, 0, type === 'code' ? { cell_type: 'code', metadata: {}, source: '', outputs: [], execution_count: null } : { cell_type: 'markdown', metadata: {}, source: '' }); this.draw(); this.save(); const v = this.views[at]; v.cm ? v.cm.focus() : v.edit(); },
  draw() {
    const wrap = $('#lab-cells'); if (!wrap) return; wrap.replaceChildren(); this.views = []; $('#lab-name').value = this.name; this.files();
    this.nb.cells.forEach((c, i) => {
      const move = (d) => { const j = i + d; if (j < 0 || j >= this.nb.cells.length) return; const [x] = this.nb.cells.splice(i, 1); this.nb.cells.splice(j, 0, x); this.draw(); this.save(); $$('.cell', wrap)[j].querySelector(d < 0 ? '.up' : '.down').focus(); };
      const tools = h('div', { class: 'tools' }, h('button', { class: 'up', 'aria-label': `Move cell ${i + 1} up`, onclick: () => move(-1), disabled: i === 0 }, 'Up'), h('button', { class: 'down', 'aria-label': `Move cell ${i + 1} down`, onclick: () => move(1), disabled: i === this.nb.cells.length - 1 }, 'Down'),
        h('button', { 'aria-label': `Delete cell ${i + 1}`, onclick: () => { if (c.source.trim() && !confirm('Delete this cell?')) return; this.nb.cells.splice(i, 1); if (!this.nb.cells.length) this.nb.cells = this.blank().cells.slice(1); this.draw(); this.save(); } }, 'Delete'));
      if (c.cell_type === 'code') {
        const ed = h('div', { class: 'ed' }), out = h('div', { class: 'out', hidden: true }), run = h('button', { class: 'btn small', 'aria-label': `Run cell ${i + 1}` }, 'Run'), num = h('span', { class: 'num' }, c.execution_count ? `Run ${c.execution_count}` : 'Not run yet');
        const el = h('div', { class: 'cell code' }, h('div', { class: 'cellbar' }, run, num, tools), ed, out); wrap.append(el);
        const cm = editor(ed, c.source, 'python', `Code cell ${i + 1}`); cm.on('change', () => { c.source = cm.getValue(); this.save(); });
        run.onclick = () => this.runCell(i); cm.addKeyMap({ 'Shift-Enter': () => { this.runCell(i); const n = this.views[i + 1]; n?.cm?.focus(); }, 'Ctrl-Enter': () => this.runCell(i), 'Cmd-Enter': () => this.runCell(i) });
        this.oldOutputs(out, c.outputs); this.views.push({ el, out, run, num, cm });
      } else {
        const view = h('div', { class: 'prose' }), ta = h('textarea', { 'aria-label': `Text cell ${i + 1}`, hidden: true, rows: 4 }), b = h('button', { class: 'btn small plain' }, 'Edit');
        const show = () => { let src = c.source; if (c.attachments) src = src.replace(/attachment:([^)\s]+)/g, (m, n) => { const a = c.attachments[n]; const t = a && Object.keys(a)[0]; return t ? `data:${t};base64,${join(a[t])}` : m; }); view.innerHTML = md(src || '*Empty text cell. Press Edit to write here.*'); view.hidden = false; ta.hidden = true; b.textContent = 'Edit'; };
        const edit = () => { ta.value = c.source; view.hidden = true; ta.hidden = false; ta.rows = Math.max(4, c.source.split('\n').length + 1); b.textContent = 'Done'; ta.focus(); };
        b.onclick = () => ta.hidden ? edit() : show(); view.ondblclick = edit; ta.oninput = () => { c.source = ta.value; ta.rows = Math.max(4, ta.value.split('\n').length + 1); this.save(); }; ta.onkeydown = (e) => { if (e.key === 'Enter' && (e.shiftKey || e.ctrlKey || e.metaKey)) { e.preventDefault(); show(); b.focus(); } };
        show(); const el = h('div', { class: 'cell text' }, h('div', { class: 'cellbar' }, b, tools), view, ta); wrap.append(el); this.views.push({ el, edit });
      }
      wrap.append(h('div', { class: 'adder' }, h('button', { onclick: () => this.add('code', i + 1) }, 'Add code'), h('button', { onclick: () => this.add('text', i + 1) }, 'Add text')));
    });
  },
  page(starter) {
    const pick = (accept, multi, fn) => { const f = h('input', { type: 'file', accept, multiple: multi, hidden: true }); f.onchange = () => { fn([...f.files]); f.value = ''; }; return f; };
    const nbIn = pick('.ipynb,application/json', false, (f) => this.open(f[0])), dataIn = pick('', true, (f) => this.take(f));
    const linkIn = h('input', { type: 'url', placeholder: 'https://github.com/...', 'aria-label': 'Public link to a notebook' });
    const sel = h('select', { 'aria-label': 'Starter notebooks', onchange: (e) => { if (e.target.value && confirm('Open this starter? It replaces the notebook on screen. Download yours first if you need it.')) this.starter(e.target.value); e.target.value = ''; } }, h('option', { value: '' }, 'Open a starter'), ...[['sample-tour.ipynb', 'Quick tour'], ['q2-project.ipynb', 'Quarter 2 project'], ['q3-project.ipynb', 'Quarter 3 project'], ['capstone.ipynb', 'Capstone']].map(([v, t]) => h('option', { value: v }, t)));
    const stop = h('button', { id: 'lab-stop', class: 'btn plain', disabled: true, onclick: () => { Py.stop('You stopped the code. Run your cells again from the top.'); stop.disabled = true; } }, 'Stop');
    const root = h('div', { class: 'wrap lab' }, h('h1', {}, 'Notebook Lab'), h('p', { class: 'lede' }, 'Open a Colab notebook and run it right here. Nothing is uploaded. Your code runs on your own device.'),
      h('div', { class: 'labtop' }, h('button', { class: 'btn', onclick: () => nbIn.click() }, 'Open notebook'), h('button', { class: 'btn plain', onclick: () => dataIn.click() }, 'Add data file'), sel, h('button', { class: 'btn plain', onclick: () => { if (confirm('Start a blank notebook? Download this one first if you need it.')) this.load(this.blank(), 'my-notebook.ipynb'); } }, 'New'), nbIn, dataIn),
      h('details', { class: 'how' }, h('summary', {}, 'How to bring in a notebook from Colab'), h('div', { class: 'prose', html: md('1. In Colab, choose **File**, then **Download**, then **Download .ipynb**.\n2. Press **Open notebook** above and choose that file. You can also drag it onto this page.\n3. If the notebook reads a data file, press **Add data file** and choose it.\n4. Press **Run all**.\n\n**What works:** Python, Pandas, NumPy, Matplotlib, scikit-learn, SQL cells that start with `%%sql`, and many other Python libraries.\n\n**What needs Colab:** TensorFlow, PyTorch, graphics processors, shell commands, and files stored in Google Drive.') }),
        h('form', { class: 'linkform', onsubmit: (e) => { e.preventDefault(); this.link(linkIn.value); } }, h('label', {}, 'Or paste a public GitHub link to a notebook'), h('div', { class: 'bar' }, linkIn, h('button', { class: 'btn small' }, 'Open link')))),
      h('div', { class: 'labbar' }, h('input', { id: 'lab-name', 'aria-label': 'Notebook name', value: this.name, oninput: (e) => { this.name = e.target.value; this.save(); } }), h('button', { class: 'btn', onclick: () => this.runAll() }, 'Run all'), stop, h('button', { class: 'btn plain', onclick: () => { Py.stop(); this.count = 0; this.msg('Python restarted. Its memory is empty, so run your cells again.'); } }, 'Restart'), h('button', { class: 'btn plain', onclick: () => this.export() }, 'Download .ipynb'), h('span', { id: 'lab-saved', class: 'quiet', role: 'status' })),
      h('p', { id: 'lab-msg', class: 'fb', role: 'status' }), h('p', { class: 'quiet' }, 'Files ready to use: ', h('span', { id: 'lab-files' })), h('div', { id: 'lab-cells' }));
    root.ondragover = (e) => { e.preventDefault(); root.classList.add('drag'); }; root.ondragleave = (e) => { if (!root.contains(e.relatedTarget)) root.classList.remove('drag'); };
    root.ondrop = (e) => { e.preventDefault(); root.classList.remove('drag'); this.take([...e.dataTransfer.files]); };
    setTimeout(async () => {
      if (!this.nb) { const s = Store.get('lab'); if (s?.nb) { this.nb = s.nb; this.name = s.name; } }
      if (starter) { const mine = this.nb && this.name !== starter && Store.get('lab'); if (!mine || confirm('Open the starter? It replaces the notebook in your lab. Choose Cancel to keep yours.')) { if (this.name !== starter || !this.nb) await this.starter(starter); } history.replaceState(null, '', '#/lab'); }
      if (!this.nb) await this.starter('sample-tour.ipynb'); if (!this.nb) this.nb = this.blank();
      this.draw(); Py.start();
    });
    return root;
  },
};
