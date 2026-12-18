// Optional cloud features (Firebase): Google sign-in, class codes, automatic sync,
// progress on any device, and a live teacher dashboard. Off until firebase-config.js is filled in.
const Cloud = {
  cfg: window.CCS_FIREBASE || {}, fb: null, auth: null, db: null, user: null, profile: null, loading: null, dirty: false, lastSync: null, syncing: false,
  SYNCED: ['tasks', 'quiz', 'read', 'writes', 'time', 'opened', 'finished'],
  on() { return !!(this.cfg.apiKey && this.cfg.projectId); },
  load() {
    if (!this.on()) return Promise.reject(new Error('off'));
    return this.loading ||= new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'assets/firebase.js?v=' + (document.querySelector('script[src^="app.js"]')?.src.split('v=')[1] || '1');
      s.onerror = () => { this.loading = null; no(new Error('Sign-in couldn’t load. Check your connection.')); };
      s.onload = () => {
        const F = this.fb = window.FB, app = F.initializeApp(this.cfg);
        this.auth = F.getAuth(app); this.db = F.getFirestore(app);
        if (this.cfg.emulator) { F.connectAuthEmulator(this.auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(this.db, '127.0.0.1', 8080); }
        F.getRedirectResult(this.auth).catch(() => {});
        F.onAuthStateChanged(this.auth, (u) => this.changed(u)); ok();
      };
      document.head.append(s);
    });
  },
  async changed(u) {
    this.user = u; Store.set('cloud.signedIn', !!u);
    if (u) { try { await this.pull(); } catch (e) { console.warn(e); } this.dirty = true; this.sync(); }
    else this.profile = null;
    document.dispatchEvent(new Event('cloud'));
  },
  async signIn() {
    await this.load(); const F = this.fb, p = new F.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    try { await F.signInWithPopup(this.auth, p); }
    catch (e) { if (/popup-blocked|operation-not-supported/.test(e.code || '')) return F.signInWithRedirect(this.auth, p); if (!/popup-closed|cancelled-popup/.test(e.code || '')) throw e; }
  },
  async signOut() { await this.sync(true); await this.fb.signOut(this.auth); },
  ref(...path) { return this.fb.doc(this.db, ...path); },
  name() { return Store.get('student', '') || this.user?.displayName || (this.user?.email || '').split('@')[0]; },
  // ---------- students ----------
  async pull() { // merge saved cloud progress into this device
    const F = this.fb, uid = this.user.uid;
    const [st, prof] = await Promise.all([F.getDoc(this.ref('users', uid, 'private', 'state')), F.getDoc(this.ref('users', uid))]);
    this.profile = prof.exists() ? prof.data() : { classes: {} }; this.profile.classes ||= {};
    if (!st.exists()) return; const c = st.data();
    const merge = { tasks: (a, b) => a || b, read: (a, b) => a || b, quiz: (a, b) => Math.max(a || 0, b || 0), time: (a, b) => Math.max(a || 0, b || 0),
      writes: (a, b) => ((a || '').trim() ? a : b), opened: (a, b) => (!a ? b : !b ? a : a < b ? a : b), finished: (a, b) => (!a ? b : !b ? a : a < b ? a : b) };
    for (const k of this.SYNCED) { const mine = Store.get(k, {}), theirs = c[k] || {}; for (const id of Object.keys(theirs)) { const v = merge[k](mine[id], theirs[id]); if (v !== undefined && v !== null && v !== '') mine[id] = v; } Store.set(k, mine); }
  },
  async join(code) {
    await this.load(); if (!this.user) throw new Error('Sign in first.');
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) throw new Error('Class codes have 6 letters and numbers.');
    const F = this.fb, c = await F.getDoc(this.ref('codes', code));
    if (!c.exists()) throw new Error('No class has that code. Check it with your teacher. Codes can change.');
    const { classId, className } = c.data();
    await F.setDoc(this.ref('classes', classId, 'members', this.user.uid), { name: this.name(), email: this.user.email || '', code, joined: F.serverTimestamp() });
    this.profile.classes[classId] = className;
    await F.setDoc(this.ref('users', this.user.uid), { classes: this.profile.classes }, { merge: true });
    this.dirty = true; await this.sync(true); return className;
  },
  async leave(classId) {
    const F = this.fb; await F.deleteDoc(this.ref('classes', classId, 'members', this.user.uid)).catch(() => {});
    delete this.profile.classes[classId]; await F.updateDoc(this.ref('users', this.user.uid), { ['classes.' + classId]: F.deleteField() });
  },
  async sync(now) {
    if (!this.user || this.syncing || (!this.dirty && !now)) return; this.syncing = true; this.dirty = false;
    try {
      const F = this.fb, uid = this.user.uid, state = { updated: F.serverTimestamp() };
      for (const k of this.SYNCED) state[k] = Store.get(k, {});
      const b = F.writeBatch(this.db); b.set(this.ref('users', uid, 'private', 'state'), state);
      const started = L.filter((l) => Store.get('opened', {})[l.id] || state.tasks && l.tasks.some((i) => state.tasks[i]));
      const lessons = Object.fromEntries(started.map((l) => { const s = Klass.summary(l); delete s.id; delete s.title; return [l.id, s]; }));
      const w = Store.get('writes', {}), answers = Object.fromEntries(Object.entries(w).filter(([, v]) => String(v).trim()).map(([k, v]) => [k, String(v).slice(0, 2000)]));
      for (const cid of Object.keys(this.profile?.classes || {})) b.set(this.ref('classes', cid, 'progress', uid), { name: this.name(), email: this.user.email || '', updated: F.serverTimestamp(), lessons, answers });
      await b.commit(); this.lastSync = new Date(); document.dispatchEvent(new Event('synced'));
    } catch (e) { this.dirty = true; console.warn('sync failed', e); document.dispatchEvent(new CustomEvent('syncfail', { detail: e })); }
    finally { this.syncing = false; }
  },
  // ---------- teachers ----------
  async newCode(F) { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; for (let i = 0; i < 8; i++) { const c = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => A[x % A.length]).join(''); if (!(await F.getDoc(this.ref('codes', c))).exists()) return c; } throw new Error('Couldn’t make a unique code. Try again.'); },
  async createClass(name) {
    const F = this.fb, code = await this.newCode(F), id = this.fb.doc(this.fb.collection(this.db, 'classes')).id, b = F.writeBatch(this.db);
    b.set(this.ref('classes', id), { name, code, ownerUid: this.user.uid, ownerEmail: this.user.email || '', teacherUids: [this.user.uid], created: F.serverTimestamp(), archived: false });
    b.set(this.ref('codes', code), { classId: id, className: name }); await b.commit(); return id;
  },
  async resetCode(k) { const F = this.fb, code = await this.newCode(F), b = F.writeBatch(this.db); b.update(this.ref('classes', k.id), { code }); b.set(this.ref('codes', code), { classId: k.id, className: k.name }); b.delete(this.ref('codes', k.code)); await b.commit(); },
  async removeStudent(cid, uid) { const b = this.fb.writeBatch(this.db); b.delete(this.ref('classes', cid, 'progress', uid)); b.delete(this.ref('classes', cid, 'members', uid)); await b.commit(); },
  async archive(k, on) { await this.fb.updateDoc(this.ref('classes', k.id), { archived: on }); },
};
// Mark changes for syncing, and push them every 2 minutes (each push is 2 writes; the free plan allows 20,000 writes a day).
const _set = Store.set.bind(Store);
Store.set = (k, v) => { if (Cloud.SYNCED.includes(k)) Cloud.dirty = true; return _set(k, v); };
setInterval(() => Cloud.sync(), 120000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Cloud.sync(); });
if (Cloud.on() && Store.get('cloud.signedIn')) Cloud.load().catch(() => {});

function cloudPanel(code) { // Progress page: sign in and join a class
  if (!Cloud.on()) return null;
  const box = h('section', { class: 'sendbox noprint', id: 'cloudpanel' }), msg = h('p', { class: 'fb', role: 'status' });
  const say2 = (t, ok) => { msg.className = 'fb ' + (ok === null ? '' : ok ? 'yes' : 'no'); msg.textContent = t; };
  const draw = () => {
    const u = Cloud.user;
    if (!u) { box.replaceChildren(h('h2', {}, 'Save your work to your class'), h('p', {}, 'Sign in with your school Google account. Your progress then follows you to any device, and your teacher sees your scores automatically.'), h('button', { class: 'btn', onclick: () => Cloud.signIn().catch((e) => say2(e.message || 'Sign-in didn’t work. Try again.')) }, 'Sign in with Google'), msg); return; }
    const classes = Object.entries(Cloud.profile?.classes || {}), inp = h('input', { type: 'text', 'aria-label': 'Class code', maxlength: 8, autocapitalize: 'characters', autocomplete: 'off', placeholder: 'ABC123', value: code || '' });
    const joinForm = h('form', { class: 'bar', onsubmit: async (e) => { e.preventDefault(); say2('Joining…', null); try { const n = await Cloud.join(inp.value); say2(`You joined ${n}. Your work now saves to your class automatically.`, true); code = ''; draw(); } catch (er) { say2(er.message || 'That didn’t work. Try again.'); } } }, inp, h('button', { class: 'btn' }, 'Join class'));
    box.replaceChildren(h('h2', {}, 'Your class'), h('p', {}, `Signed in as ${u.displayName || u.email}. ${Cloud.lastSync ? 'Last saved ' + Cloud.lastSync.toLocaleTimeString() + '.' : 'Saving…'}`),
      classes.length ? h('ul', { class: 'classlist' }, classes.map(([id, n]) => h('li', {}, h('strong', {}, n), ' ', h('button', { class: 'btn small plain', onclick: async () => { if (confirm(`Leave ${n}? Your teacher will no longer get your updates.`)) { await Cloud.leave(id); draw(); } } }, 'Leave')))) : h('p', {}, 'Type the class code your teacher gives you.'),
      joinForm, h('div', { class: 'bar' }, h('button', { class: 'btn plain', onclick: async () => { await Cloud.sync(true); draw(); say2('Saved.', true); } }, 'Save now'), h('button', { class: 'btn plain', onclick: () => Cloud.signOut() }, 'Sign out')), msg);
    if (code && !box.dataset.auto) { box.dataset.auto = '1'; joinForm.requestSubmit(); }
  };
  box.append(h('p', {}, 'Loading sign-in…')); Cloud.load().then(draw, (e) => box.replaceChildren(h('p', {}, e.message)));
  const re = () => { if (box.isConnected) draw(); else document.removeEventListener('cloud', re); }; document.addEventListener('cloud', re); document.addEventListener('synced', re);
  return box;
}
function cloudNote() { // Lesson page: reassure that work is saving
  if (!Cloud.on() || !Store.get('cloud.signedIn')) return null;
  const p = h('p', { class: 'quiet noprint syncnote', role: 'status' }, 'Your work saves to your class automatically.');
  const re = () => { if (!p.isConnected) return; p.textContent = Cloud.user ? `Saved to your class${Cloud.lastSync ? ' at ' + Cloud.lastSync.toLocaleTimeString() : ''}. It saves automatically every couple of minutes and when you leave the page.` : 'Sign in on the Progress page to save to your class.'; };
  document.addEventListener('synced', re); document.addEventListener('cloud', re); setTimeout(re); return p;
}
// ---------- Teacher dashboard ----------
const Dash = { classes: [], cur: null, rows: [], view: 'score', q: 0, unsub: [], prompts: null };
function dashboard() {
  const root = h('div', { class: 'wrap dash' }, h('h1', {}, 'Teacher dashboard'));
  if (!Cloud.on()) { root.append(h('div', { class: 'prose', html: md('The dashboard needs a Firebase project. The steps are in **firebase/SETUP.md** in the site’s GitHub repository, and take about 15 minutes. Until then, you can use the Google Sheet gradebook on the [Teachers page](#/teachers).') })); return root; }
  const body = h('div', {}, h('p', {}, 'Loading…')); root.append(body);
  const stop = () => { Dash.unsub.forEach((f) => f()); Dash.unsub = []; };
  const draw = () => {
    stop(); if (!root.isConnected && Dash.drawn) return; Dash.drawn = true;
    const u = Cloud.user; Dash.uid = u?.uid || null;
    if (!u) { body.replaceChildren(h('p', { class: 'lede' }, 'Sign in to create classes and see your students’ progress live.'), h('button', { class: 'btn big', onclick: () => Cloud.signIn().catch((e) => alert(e.message)) }, 'Sign in with Google')); return; }
    const F = Cloud.fb, name = h('input', { type: 'text', placeholder: 'Period 3', 'aria-label': 'New class name', maxlength: 80 }), list = h('div', { class: 'classtabs', role: 'tablist', 'aria-label': 'Your classes' }), panel = h('div', { class: 'classpanel' });
    body.replaceChildren(h('p', {}, `Signed in as ${u.email}. `, h('button', { class: 'btn small plain', onclick: () => Cloud.signOut() }, 'Sign out')), list,
      h('form', { class: 'bar newclass', onsubmit: async (e) => { e.preventDefault(); const n = name.value.trim(); if (!n) return name.focus(); const was = Dash.picks = (Dash.picks || 0) + 1; try { const id = await Cloud.createClass(n); name.value = ''; if (Dash.picks === was) { Dash.cur = id; Dash.render?.(); } } catch (er) { alert('Couldn’t create the class: ' + (er.message || er)); } } }, name, h('button', { class: 'btn' }, 'New class')), panel);
    Dash.unsub.push(F.onSnapshot(F.query(F.collection(Cloud.db, 'classes'), F.where('teacherUids', 'array-contains', u.uid)), (s) => {
      Dash.classes = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      Dash.render();
    }, (e) => panel.replaceChildren(h('p', { class: 'fb no' }, 'Couldn’t load your classes: ' + e.message))));
    Dash.render = () => {
      if (!Dash.classes.find((k) => k.id === Dash.cur)) Dash.cur = Dash.classes.find((k) => !k.archived)?.id || Dash.classes[0]?.id || null;
      list.replaceChildren(...Dash.classes.map((k) => h('button', { role: 'tab', 'aria-selected': String(k.id === Dash.cur), class: k.archived ? 'arch' : '', onclick: (e) => { Dash.picks = (Dash.picks || 0) + 1; Dash.cur = k.id; drawClass(panel); list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b === e.currentTarget))); } }, k.name + (k.archived ? ' (archived)' : ''))));
      if (!Dash.classes.length) panel.replaceChildren(h('p', {}, 'Make your first class above. You’ll get a code to give your students.')); else drawClass(panel);
    };
  };
  Cloud.load().then(draw, (e) => body.replaceChildren(h('p', {}, e.message)));
  const re = () => { if (!root.isConnected) { document.removeEventListener('cloud', re); stop(); } else if ((Cloud.user?.uid || null) !== Dash.uid) draw(); }; document.addEventListener('cloud', re);
  root.onleave = stop; return root;
}
function drawClass(panel) {
  const F = Cloud.fb, k = Dash.classes.find((x) => x.id === Dash.cur); if (!k) return;
  if (Dash.watching !== k.id) { Dash.unsubRows?.(); Dash.rows = []; Dash.watching = k.id; Dash.unsubRows = F.onSnapshot(F.collection(Cloud.db, 'classes', k.id, 'progress'), (s) => { Dash.rows = s.docs.map((d) => ({ uid: d.id, ...d.data() })).sort((a, b) => (a.name || '').localeCompare(b.name || '')); const p = document.querySelector('.dash .classpanel'); if (p) drawClass(p); }, (e) => panel.append(h('p', { class: 'fb no' }, e.message))); Dash.unsub.push(() => { Dash.unsubRows?.(); Dash.watching = null; }); }
  const lessons = L.filter((l) => !Dash.q || l.q === Dash.q), val = (r, l) => { const x = r.lessons?.[l.id]; return x ? (Dash.view === 'score' ? x.score : x.min) : null; };
  const avg = (r) => { const v = lessons.map((l) => val(r, l)).filter((x) => x != null); return v.length ? (Dash.view === 'score' ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : v.reduce((a, b) => a + b, 0)) : null; };
  const band = (v) => Dash.view !== 'score' || v == null ? '' : v >= 80 ? 'hi' : v >= 50 ? 'mid' : 'lo';
  const link = `${location.origin}${location.pathname}#/progress?code=${k.code}`;
  const seg = (opts, cur, set) => h('div', { class: 'seg', role: 'group' }, opts.map(([v, t]) => h('button', { 'aria-pressed': String(cur === v), onclick: () => { set(v); drawClass(panel); } }, t)));
  const csv = () => { const head = ['Student', 'Email', ...lessons.map((l) => 'Lesson ' + num(l.id)), Dash.view === 'score' ? 'Average' : 'Total minutes']; const esc = (x) => { const s = String(x ?? ''); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"' : s; }; download(`${k.name} ${Dash.view === 'score' ? 'scores' : 'minutes'}.csv`, [head, ...Dash.rows.map((r) => [r.name, r.email, ...lessons.map((l) => val(r, l) ?? ''), avg(r) ?? ''])].map((r) => r.map(esc).join(',')).join('\n'), 'text/csv'); };
  const table = h('table', { class: 'gb' }, h('caption', { class: 'sr' }, `${Dash.view === 'score' ? 'Scores out of 100' : 'Active minutes'} for ${k.name}`),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Student'), ...lessons.map((l) => h('th', { scope: 'col', title: l.title }, num(l.id))), h('th', { scope: 'col' }, Dash.view === 'score' ? 'Avg' : 'Total'))),
    h('tbody', {}, Dash.rows.map((r) => h('tr', {}, h('th', { scope: 'row' }, h('button', { class: 'linkish', onclick: () => student(panel, k, r) }, r.name || r.email)), ...lessons.map((l) => { const v = val(r, l); return h('td', { class: band(v) }, v == null ? '' : String(v)); }), h('td', { class: 'avg ' + band(avg(r)) }, avg(r) == null ? '' : String(avg(r)))))));
  panel.replaceChildren(
    h('div', { class: 'codecard' }, h('div', {}, h('span', {}, 'Class code'), h('strong', { class: 'code' }, k.code)), h('div', { class: 'bar' }, h('button', { class: 'btn plain', onclick: async (e) => { try { await navigator.clipboard.writeText(link); e.target.textContent = 'Link copied'; } catch { prompt('Copy this link:', link); } } }, 'Copy join link'), h('button', { class: 'btn plain', onclick: () => { const d = h('div', { class: 'bigcode', role: 'dialog', 'aria-label': 'Class code', tabindex: -1, onclick: () => d.remove(), onkeydown: (e) => e.key === 'Escape' && d.remove() }, h('p', {}, 'Go to the Progress page, sign in, and type'), h('strong', {}, k.code), h('p', {}, 'Click anywhere to close')); document.body.append(d); d.focus(); } }, 'Show code full screen'), h('button', { class: 'btn plain', onclick: async () => { if (confirm('Make a new code? The old code stops working. Students already in the class stay in it.')) await Cloud.resetCode(k).catch((e) => alert(e.message)); } }, 'New code'), h('button', { class: 'btn plain', onclick: () => Cloud.archive(k, !k.archived) }, k.archived ? 'Unarchive' : 'Archive'))),
    h('div', { class: 'bar dashbar' }, seg([['score', 'Scores'], ['min', 'Minutes']], Dash.view, (v) => { Dash.view = v; }), seg([[0, 'All'], [1, 'Q1'], [2, 'Q2'], [3, 'Q3'], [4, 'Q4']], Dash.q, (v) => { Dash.q = v; }), h('button', { class: 'btn plain', onclick: csv, disabled: !Dash.rows.length }, 'Download CSV'), h('span', { class: 'quiet' }, `${Dash.rows.length} student${Dash.rows.length === 1 ? '' : 's'}. Updates live.`)),
    Dash.rows.length ? h('div', { class: 'scroll gbwrap', tabindex: 0, role: 'region', 'aria-label': 'Gradebook' }, table) : h('p', {}, 'No students yet. When students join with the code, they’ll appear here.'),
    h('p', { class: 'quiet' }, Dash.view === 'score' ? 'Scores count solved tasks, written answers of 15+ words, and the best quiz score equally. 80+ is shaded green, 50 to 79 yellow, under 50 orange.' : 'Active minutes count only while the lesson is on screen and the student has typed, clicked or scrolled in the last 90 seconds.'));
}
async function student(panel, k, r) {
  if (!Dash.prompts) { Dash.prompts = {}; await Promise.all(L.map((l) => text(`lessons/${l.id}.txt`).then((s) => splitLesson(s).filter((b) => b.kind === 'write').forEach((b) => { const [id, t] = b.arg.split(' | '); Dash.prompts[id] = t; })))); }
  const fmt = (s) => (s ? new Date(s).toLocaleDateString() : '');
  const done = Object.entries(r.lessons || {}).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  const d = h('div', { class: 'studentview' }, h('button', { class: 'btn plain', onclick: () => drawClass(panel) }, 'Back to the gradebook'), h('h2', {}, r.name), h('p', { class: 'quiet' }, `${r.email || ''}${r.updated?.toDate ? ' · last saved ' + r.updated.toDate().toLocaleString() : ''}`),
    h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': 'Lessons for this student' }, h('table', {}, h('thead', {}, h('tr', {}, ['Lesson', 'Score', 'Tasks', 'Written', 'Quiz', 'Minutes', 'Opened', 'Finished'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, done.map(([id, x]) => h('tr', {}, h('td', {}, `${num(id)} ${byId[id]?.title || ''}`), h('td', {}, String(x.score)), h('td', {}, x.tasks.join(' of ')), h('td', {}, x.writes.join(' of ')), h('td', {}, x.quiz.join(' of ')), h('td', {}, String(x.min)), h('td', {}, fmt(x.opened)), h('td', {}, fmt(x.finished))))))),
    h('h3', {}, 'Written answers'), ...(Object.keys(r.answers || {}).length ? Object.entries(r.answers).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([id, t]) => h('div', { class: 'answer' }, h('h4', {}, `${num(id.slice(0, 3))}: ${Dash.prompts[id] || id}`), h('p', {}, t))) : [h('p', {}, 'None yet.')]),
    h('button', { class: 'btn plain danger', onclick: async () => { if (confirm(`Remove ${r.name} from ${k.name}? Their work in this class is deleted from the dashboard. They keep their own copy.`)) { await Cloud.removeStudent(k.id, r.uid); drawClass(panel); } } }, 'Remove from class'));
  panel.replaceChildren(d); d.querySelector('h2').scrollIntoView();
}
if (!Cloud.on()) document.addEventListener('DOMContentLoaded', () => { const f = [...document.querySelectorAll('footer p')].find((p) => p.textContent.includes('unless you sign in')); if (f) f.textContent = 'Practice data is simulated. Your work stays in this browser.'; });
