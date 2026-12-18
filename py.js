// Talks to worker.js. Shared helpers live here too.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k);
  return e;
}
const say = (t) => { const s = $('#say'); s.textContent = ''; setTimeout(() => { s.textContent = t; }, 50); };
const clean = (html) => DOMPurify.sanitize(html, { ADD_ATTR: ['target'], FORBID_TAGS: ['style', 'form', 'iframe'] }).replace(/<th><\/th>/g, '<td></td>');
const md = (t) => clean(marked.parse(t, { gfm: true }));
const Store = {
  mem: {},
  get(k, d) { try { const v = localStorage.getItem('ccs.' + k); return v == null ? (this.mem[k] ?? d) : JSON.parse(v); } catch { return this.mem[k] ?? d; } },
  set(k, v) { this.mem[k] = v; try { localStorage.setItem('ccs.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { delete this.mem[k]; try { localStorage.removeItem('ccs.' + k); } catch {} },
  patch(k, id, v) { const o = this.get(k, {}); if (v === undefined) delete o[id]; else o[id] = v; return this.set(k, o); },
};
function download(name, content, type = 'text/plain') {
  const a = h('a', { href: URL.createObjectURL(new Blob([content], { type })), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const Py = {
  worker: null, jobs: new Map(), n: 0, tables: 0, files: new Map(), ready: false,
  start() {
    if (this.worker) return;
    this.ready = false;
    const w = this.worker = new Worker('worker.js?v=202612181037', { type: 'module' });
    w.onerror = () => this.die("Python couldn't start. If you opened this file from a folder, it needs to be on a web server such as GitHub Pages.");
    w.onmessage = ({ data: m }) => {
      const j = m.id != null && this.jobs.get(m.id);
      if (m.type === 'ready') this.ready = true;
      else if (m.type === 'fatal') this.die("Python couldn't load. Check your connection, then reload the page. Details: " + m.text);
      else if (m.type === 'status') { const first = this.jobs.values().next().value; if (first) first.onStatus?.(m.text); }
      else if (m.type === 'out') j && j.onOut?.(m.kind, m.data);
      else if (m.type === 'input') j && j.onInput?.(m.prompt, (v) => w.postMessage({ type: 'input', value: v }));
      else if (m.type === 'save') download(m.name, m.bytes, 'application/octet-stream');
      else if (m.type === 'done' && j) { this.jobs.delete(m.id); j.resolve(m); }
    };
    for (const [name, bytes] of this.files) w.postMessage({ type: 'file', name, bytes });
  },
  run(opts, on = {}) {
    this.start();
    const id = ++this.n;
    return new Promise((resolve) => { this.jobs.set(id, { ...on, resolve }); this.worker.postMessage({ type: 'run', id, ...opts }); });
  },
  addFile(name, bytes) { this.files.set(name, bytes); if (this.worker) this.worker.postMessage({ type: 'file', name, bytes }); },
  reset(scope) { this.worker?.postMessage({ type: 'reset', scope }); },
  stop(msg = 'Stopped.') { this.worker?.terminate(); this.worker = null; const js = [...this.jobs.values()]; this.jobs.clear(); js.forEach((j) => j.resolve({ ok: false, stopped: true, error: msg })); },
  die(msg) { this.stop(msg); },
};
// Draws results into an element. Returns handlers for Py.run.
function outputTo(box, keep) {
  let pre = null;
  const line = (cls) => { if (!pre || pre.dataset.k !== cls) { pre = h('pre', { class: 'o-' + cls, 'data-k': cls }); box.append(pre); } return pre; };
  const status = h('p', { class: 'o-status' }, 'Getting ready.');
  box.replaceChildren(status); box.hidden = false; let size = 0;
  return {
    onStatus: (t) => { status.textContent = t; },
    onOut: (kind, data) => {
      keep?.push([kind, data]);
      if (kind === 'text' || kind === 'warn') {
        size += data.length; if (size > 200000) { if (!box.dataset.cut) { box.dataset.cut = 1; box.append(h('p', { class: 'o-note' }, 'Too much output to show. Print less.')); } return; }
        line(kind).append(data); return;
      }
      pre = null;
      if (kind === 'image') box.append(h('img', { src: 'data:image/png;base64,' + data.src, alt: data.alt }));
      else if (kind === 'html') box.append(h('div', { class: 'o-html', tabindex: 0, role: 'region', 'aria-label': 'Table output ' + (++Py.tables), html: clean(data) }));
      else if (kind === 'note') box.append(h('p', { class: 'o-note' }, data));
    },
    onInput: (prompt, reply) => {
      pre = null;
      const inp = h('input', { type: 'text', 'aria-label': prompt || 'Type your answer' });
      const f = h('form', { class: 'o-input' }, h('label', {}, prompt || 'Type your answer: ', inp), h('button', { class: 'btn small' }, 'Enter'));
      f.onsubmit = (e) => { e.preventDefault(); f.remove(); reply(inp.value); };
      box.append(f); inp.focus();
    },
    finish: (r) => {
      status.remove(); delete box.dataset.cut;
      if (!r.ok) { box.append(h('div', { class: 'o-err' }, h('pre', {}, r.error), r.tip ? h('p', {}, r.tip) : null)); say('Your code has an error.'); }
      else if (!box.childNodes.length) box.append(h('p', { class: 'o-note' }, 'It ran with nothing to show. Use print() to see a value.'));
    },
  };
}
function editor(host, value, lang, label) {
  const cm = CodeMirror(host, {
    value, mode: lang === 'sql' ? 'text/x-sqlite' : 'python', lineNumbers: true, indentUnit: 4, lineWrapping: true, viewportMargin: Infinity, screenReaderLabel: label,
    extraKeys: {
      Tab: (c) => c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection('    ', 'end'),
      'Shift-Tab': (c) => c.indentSelection('subtract'), 'Ctrl-/': 'toggleComment',
      Esc: (c) => { const b = c.getWrapperElement().closest('.code')?.querySelector('button'); (b || document.activeElement).focus(); },
    },
  });
  document.fonts?.load('16px AtkinsonMono').then(() => requestAnimationFrame(() => cm.refresh())).catch(() => {});
  return cm;
}
