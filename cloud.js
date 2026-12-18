// Optional class saving (Firebase). Students type a class code and their name: no account, no email.
// Teachers sign in with an email and password. Off until firebase-config.js is filled in.
const Cloud = {
  cfg: window.CCS_FIREBASE || {}, fb: null, auth: null, db: null, user: null, loading: null, dirty: false, lastSync: null, syncing: false, ready: false,
  WATCH: ['tasks', 'quiz', 'read', 'writes', 'time', 'opened', 'finished'],
  on() { return !!(this.cfg.apiKey && this.cfg.projectId); },
  mine() { return Store.get('cloud.class', null); }, // { id, name, code } of the class this browser saves to
  teacher() { return !!(this.user && !this.user.isAnonymous); },
  load() {
    if (!this.on()) return Promise.reject(new Error('off'));
    return this.loading ||= new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'assets/firebase.js?v=' + (document.querySelector('script[src^="app.js"]')?.src.split('v=')[1] || '1');
      s.onerror = () => { this.loading = null; no(new Error('Class saving couldn’t load. Check your connection.')); };
      s.onload = () => {
        const F = this.fb = window.FB, app = F.initializeApp(this.cfg);
        this.auth = F.getAuth(app); this.db = F.getFirestore(app);
        if (this.cfg.emulator) { F.connectAuthEmulator(this.auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(this.db, '127.0.0.1', 8080); }
        let first = true; F.onAuthStateChanged(this.auth, (u) => { this.changed(u); if (first) { first = false; ok(); } });
      };
      document.head.append(s);
    });
  },
  changed(u) {
    this.user = u; this.ready = true;
    if (u?.isAnonymous && this.mine()) { this.dirty = true; this.sync(); }
    document.dispatchEvent(new Event('cloud'));
  },
  ref(...path) { return this.fb.doc(this.db, ...path); },
  why(e) { // friendly messages for Firebase errors
    const c = e?.code || '';
    return /invalid-credential|wrong-password|user-not-found|invalid-login/.test(c) ? 'That email and password don’t match. Try again, or reset your password.'
      : /email-already-in-use/.test(c) ? 'There’s already an account with that email. Sign in instead.'
      : /weak-password/.test(c) ? 'Use a password of at least 6 characters.'
      : /invalid-email/.test(c) ? 'That doesn’t look like an email address.'
      : /too-many-requests/.test(c) ? 'Too many tries. Wait a few minutes, then try again.'
      : /network|unavailable/.test(c) ? 'Couldn’t reach the server. Check your connection.'
      : /operation-not-allowed|admin-restricted/.test(c) ? 'This sign-in method isn’t turned on in Firebase yet. See firebase/SETUP.md.'
      : /permission-denied/.test(c) ? 'That wasn’t allowed. If you’re a student, check the code with your teacher.'
      : e?.message || 'Something went wrong. Try again.';
  },
  // ---------- students ----------
  async join(code, name) {
    await this.load(); const F = this.fb;
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    name = String(name || '').trim().replace(/\s+/g, ' ');
    if (code.length !== 6) throw new Error('Class codes have 6 letters and numbers.');
    if (name.split(' ').length < 2) throw new Error('Type your first and last name.');
    if (name === name.toLowerCase() || name === name.toUpperCase()) name = name.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, s, c) => s + c.toUpperCase());
    if (this.teacher()) throw new Error('You’re signed in as a teacher in this browser. Sign out of the dashboard first, or use another browser to test as a student.');
    if (!this.user) await F.signInAnonymously(this.auth);
    const c = await F.getDoc(this.ref('codes', code));
    if (!c.exists()) throw new Error('No class has that code. Check it with your teacher. Codes can change.');
    const { classId, className } = c.data();
    await F.setDoc(this.ref('classes', classId, 'members', this.user.uid), { name, code, joined: F.serverTimestamp() });
    Store.set('student', name); Store.set('cloud.class', { id: classId, name: className, code });
    this.dirty = true; await this.sync(true); return className;
  },
  async leave() {
    const m = this.mine(); Store.del('cloud.class');
    if (m && this.user?.isAnonymous) await this.fb.deleteDoc(this.ref('classes', m.id, 'members', this.user.uid)).catch(() => {});
    document.dispatchEvent(new Event('cloud'));
  },
  async sync(now) {
    const m = this.mine();
    if (!m || !this.user?.isAnonymous || this.syncing || (!this.dirty && !now)) return; this.syncing = true; this.dirty = false;
    try {
      const F = this.fb, tasks = Store.get('tasks', {}), opened = Store.get('opened', {});
      const started = L.filter((l) => opened[l.id] || l.tasks.some((i) => tasks[i]));
      const lessons = Object.fromEntries(started.map((l) => { const s = Klass.summary(l); delete s.id; delete s.title; return [l.id, s]; }));
      const w = Store.get('writes', {}), answers = Object.fromEntries(Object.entries(w).filter(([, v]) => String(v).trim()).map(([k, v]) => [k, String(v).slice(0, 2000)]));
      await F.setDoc(this.ref('classes', m.id, 'progress', this.user.uid), { name: Store.get('student', '') || 'Student', updated: F.serverTimestamp(), lessons, answers });
      this.lastSync = new Date(); this.failed = ''; document.dispatchEvent(new Event('synced'));
    } catch (e) {
      this.dirty = true; console.warn('sync failed', e);
      // Removed by the teacher, or the session was lost: ask the student to join again.
      if (/permission-denied/.test(e?.code || '')) { Store.del('cloud.class'); this.failed = 'This browser isn’t connected to your class anymore. Type the class code again to keep saving, or check with your teacher.'; document.dispatchEvent(new Event('cloud')); }
    } finally { this.syncing = false; }
  },
  // ---------- teachers ----------
  async teacherIn(email, pass, create) {
    await this.load(); const F = this.fb; email = String(email || '').trim();
    if (this.user?.isAnonymous) await F.signOut(this.auth);
    if (create) { const r = await F.createUserWithEmailAndPassword(this.auth, email, pass); F.sendEmailVerification(r.user).catch(() => {}); }
    else await F.signInWithEmailAndPassword(this.auth, email, pass);
  },
  async resetPassword(email) { await this.load(); await this.fb.sendPasswordResetEmail(this.auth, String(email || '').trim()); },
  async signOut() { await this.fb.signOut(this.auth); },
  async newCode(F) { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; for (let i = 0; i < 8; i++) { const c = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => A[x % A.length]).join(''); if (!(await F.getDoc(this.ref('codes', c))).exists()) return c; } throw new Error('Couldn’t make a unique code. Try again.'); },
  async createClass(name) {
    const F = this.fb, code = await this.newCode(F), id = F.doc(F.collection(this.db, 'classes')).id, b = F.writeBatch(this.db);
    b.set(this.ref('classes', id), { name, code, ownerUid: this.user.uid, ownerEmail: this.user.email || '', teacherUids: [this.user.uid], created: F.serverTimestamp(), archived: false });
    b.set(this.ref('codes', code), { classId: id, className: name }); await b.commit(); return id;
  },
  async resetCode(k) { const F = this.fb, code = await this.newCode(F), b = F.writeBatch(this.db); b.update(this.ref('classes', k.id), { code }); b.set(this.ref('codes', code), { classId: k.id, className: k.name }); b.delete(this.ref('codes', k.code)); await b.commit(); },
  async removeStudent(cid, uids) { const b = this.fb.writeBatch(this.db); for (const uid of uids) { b.delete(this.ref('classes', cid, 'progress', uid)); b.delete(this.ref('classes', cid, 'members', uid)); } await b.commit(); },
  async archive(k, on) { await this.fb.updateDoc(this.ref('classes', k.id), { archived: on }); },
};
// Save changes every 2 minutes and when the page is hidden. Each save is 1 database write.
const _set = Store.set.bind(Store);
Store.set = (k, v) => { if (Cloud.WATCH.includes(k)) Cloud.dirty = true; return _set(k, v); };
setInterval(() => Cloud.sync(), 120000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Cloud.sync(); });
if (Cloud.on() && (Cloud.mine() || Store.get('cloud.teacher'))) Cloud.load().catch(() => {});

function cloudPanel(code, title) { // Progress page: join a class with its code and your name
  if (!Cloud.on()) return null;
  const box = h('section', { class: 'sendbox noprint', id: 'cloudpanel' }), msg = h('p', { class: 'fb', role: 'status' });
  const say2 = (t, ok) => { msg.className = 'fb ' + (ok === null ? '' : ok ? 'yes' : 'no'); msg.textContent = t; };
  const draw = () => {
    const m = Cloud.mine();
    if (m) {
      box.replaceChildren(h('h2', {}, 'Your class'),
        h('p', {}, h('strong', {}, Store.get('student', '')), ` in ${m.name}. `, Cloud.lastSync ? `Last saved at ${Cloud.lastSync.toLocaleTimeString()}.` : 'Your work saves automatically.'),
        h('div', { class: 'bar' }, h('button', { class: 'btn', onclick: async () => { say2('Saving…', null); await Cloud.load(); await Cloud.sync(true); if (Cloud.mine()) say2('Saved.', true); } }, 'Save now'),
          h('button', { class: 'btn plain', onclick: async () => { if (confirm(`Stop saving to ${m.name} from this browser? Your work stays here, and you can join again with the code.`)) { await Cloud.leave(); say2('', null); } } }, 'Leave class')), msg);
      return;
    }
    const inp = h('input', { type: 'text', id: 'jcode', maxlength: 8, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', placeholder: 'ABC123', value: code || '' });
    const nm = h('input', { type: 'text', id: 'jname', maxlength: 80, autocomplete: 'name', placeholder: 'First and last name', value: Store.get('student', '') });
    const go = async (e) => { e?.preventDefault(); say2('Joining…', null); try { const n = await Cloud.join(inp.value, nm.value); code = ''; draw(); say2(`You joined ${n}. Your work now saves to your class automatically.`, true); } catch (er) { say2(er instanceof Error && !er.code ? er.message : Cloud.why(er)); } };
    box.replaceChildren(h('h2', {}, title || 'Save your work to your class'), h('p', {}, 'Type the class code your teacher gives you and your first and last name. Your work then saves to your class, and your teacher sees your scores automatically. No account needed.'),
      h('form', { class: 'joinform', onsubmit: go }, h('label', { for: 'jcode' }, 'Class code'), inp, h('label', { for: 'jname' }, 'Your first and last name'), nm, h('button', { class: 'btn' }, 'Join class')),
      msg, h('p', { class: 'quiet' }, 'This browser remembers your class. On another computer, join again with the same code and the same name.'));
    if (Cloud.failed) say2(Cloud.failed);
    if (code && nm.value.trim().split(/\s+/).length > 1 && !box.dataset.auto) { box.dataset.auto = '1'; go(); }
    else if (code) setTimeout(() => { box.scrollIntoView({ block: 'center' }); nm.focus({ preventScroll: true }); }, 50);
  };
  draw(); let was = !!Cloud.mine();
  const re = () => { if (!box.isConnected) { document.removeEventListener('cloud', re); document.removeEventListener('synced', re); return; } const now = !!Cloud.mine(); if (now || now !== was) draw(); was = now; }; document.addEventListener('cloud', re); document.addEventListener('synced', re);
  return box;
}
function cloudNote() { // Lesson page: say where work is saving
  if (!Cloud.on() || !Cloud.mine()) return null;
  const p = h('p', { class: 'quiet noprint syncnote', role: 'status' });
  const re = (e) => { if (e && !p.isConnected) return; const m = Cloud.mine(); p.textContent = m ? `Saving to ${m.name}${Cloud.lastSync ? ', last saved at ' + Cloud.lastSync.toLocaleTimeString() : ''}. It saves every couple of minutes and when you leave the page.` : (Cloud.failed || ''); };
  re(); document.addEventListener('synced', re); document.addEventListener('cloud', re); return p;
}
// ---------- Teacher dashboard ----------
const Dash = { classes: [], cur: null, rows: [], view: 'score', q: 0, unsub: [], prompts: null };
function teacherLogin(body) {
  const em = h('input', { type: 'email', id: 'temail', autocomplete: 'username', required: true }), pw = h('input', { type: 'password', id: 'tpass', autocomplete: 'current-password', required: true, minlength: 6 });
  const msg = h('p', { class: 'fb', role: 'status' }), say = (t, ok) => { msg.className = 'fb ' + (ok ? 'yes' : 'no'); msg.textContent = t; };
  const act = (create) => async (e) => { e?.preventDefault(); if (!em.value || pw.value.length < 6) return say('Type your email and a password of at least 6 characters.'); try { await Cloud.teacherIn(em.value, pw.value, create); Store.set('cloud.teacher', true); } catch (er) { say(Cloud.why(er)); } };
  body.replaceChildren(h('p', { class: 'lede' }, 'Sign in to make classes and see your students’ work live. Students never need an account.'),
    h('form', { class: 'joinform', onsubmit: act(false) }, h('label', { for: 'temail' }, 'Email'), em, h('label', { for: 'tpass' }, 'Password'), pw,
      h('div', { class: 'bar' }, h('button', { class: 'btn' }, 'Sign in'), h('button', { class: 'btn plain', type: 'button', onclick: act(true) }, 'Create teacher account'),
        h('button', { class: 'btn plain', type: 'button', onclick: async () => { if (!em.value) return say('Type your email first.'); try { await Cloud.resetPassword(em.value); say('Check your email for a link to reset your password.', true); } catch (er) { say(Cloud.why(er)); } } }, 'Forgot password?'))), msg);
}
function dashboard() {
  const root = h('div', { class: 'wrap dash' }, h('h1', {}, 'Teacher dashboard'));
  if (!Cloud.on()) { root.append(h('div', { class: 'prose', html: md('The dashboard needs a free Firebase project. The steps are in **firebase/SETUP.md** in the site’s GitHub repository, and take about 10 minutes. Until then, you can use the Google Sheet gradebook on the [Teachers page](#/teachers).') })); return root; }
  const body = h('div', {}, h('p', {}, 'Loading…')); root.append(body);
  const stop = () => { Dash.unsub.forEach((f) => f()); Dash.unsub = []; };
  const draw = () => {
    stop(); if (!root.isConnected && Dash.drawn) return; Dash.drawn = true;
    const u = Cloud.teacher() ? Cloud.user : null; Dash.uid = u?.uid || null;
    if (!u) return teacherLogin(body);
    const F = Cloud.fb, name = h('input', { type: 'text', placeholder: 'Period 3', 'aria-label': 'New class name', maxlength: 80 }), list = h('div', { class: 'classtabs', role: 'tablist', 'aria-label': 'Your classes' }), panel = h('div', { class: 'classpanel' });
    body.replaceChildren(h('p', {}, `Signed in as ${u.email}. `, h('button', { class: 'btn small plain', onclick: () => { Store.del('cloud.teacher'); Cloud.signOut(); } }, 'Sign out')), list,
      h('form', { class: 'bar newclass', onsubmit: async (e) => { e.preventDefault(); const n = name.value.trim(); if (!n) return name.focus(); const was = Dash.picks = (Dash.picks || 0) + 1; try { const id = await Cloud.createClass(n); name.value = ''; if (Dash.picks === was) { Dash.cur = id; Dash.render?.(); } } catch (er) { alert('Couldn’t create the class: ' + Cloud.why(er)); } } }, name, h('button', { class: 'btn' }, 'New class')), panel);
    Dash.unsub.push(F.onSnapshot(F.query(F.collection(Cloud.db, 'classes'), F.where('teacherUids', 'array-contains', u.uid)), { includeMetadataChanges: true }, (s) => {
      Dash.classes = s.docs.map((d) => ({ id: d.id, ...d.data(), pending: d.metadata.hasPendingWrites })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      Dash.render();
    }, (e) => panel.replaceChildren(h('p', { class: 'fb no' }, 'Couldn’t load your classes: ' + Cloud.why(e)))));
    Dash.render = () => {
      if (!Dash.classes.find((k) => k.id === Dash.cur)) Dash.cur = Dash.classes.find((k) => !k.archived)?.id || Dash.classes[0]?.id || null;
      list.replaceChildren(...Dash.classes.map((k) => h('button', { role: 'tab', 'aria-selected': String(k.id === Dash.cur), class: k.archived ? 'arch' : '', onclick: (e) => { Dash.picks = (Dash.picks || 0) + 1; Dash.cur = k.id; drawClass(panel); list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b === e.currentTarget))); } }, k.name + (k.archived ? ' (archived)' : ''))));
      if (!Dash.classes.length) panel.replaceChildren(h('p', {}, 'Make your first class above. You’ll get a code to give your students.')); else drawClass(panel);
    };
  };
  Cloud.load().then(draw, (e) => body.replaceChildren(h('p', {}, e.message)));
  const re = () => { if (!root.isConnected) { document.removeEventListener('cloud', re); stop(); } else if ((Cloud.teacher() ? Cloud.user.uid : null) !== Dash.uid) draw(); }; document.addEventListener('cloud', re);
  root.onleave = stop; return root;
}
// A student who joins from two devices has two records. Show them as one row, matched by name.
function mergeRows(docs) {
  const key = (n) => String(n || '').trim().toLowerCase().replace(/\s+/g, ' '), by = new Map();
  const early = (a, b) => (!a ? b : !b ? a : a < b ? a : b), max2 = (a, b) => [Math.max(a?.[0] || 0, b?.[0] || 0), Math.max(a?.[1] || 0, b?.[1] || 0)];
  for (const d of docs) {
    const k = key(d.name) || d.uid, r = by.get(k);
    if (!r) { by.set(k, { ...d, uids: [d.uid], lessons: { ...(d.lessons || {}) }, answers: { ...(d.answers || {}) } }); continue; }
    r.uids.push(d.uid); const caps = (s) => (String(s || '').match(/\p{Lu}/gu) || []).length; if (caps(d.name) > caps(r.name)) r.name = d.name; if ((d.updated?.toMillis?.() || 0) > (r.updated?.toMillis?.() || 0)) r.updated = d.updated;
    for (const [id, x] of Object.entries(d.lessons || {})) { const y = r.lessons[id]; r.lessons[id] = !y ? x : { score: Math.max(x.score, y.score), tasks: max2(x.tasks, y.tasks), writes: max2(x.writes, y.writes), quiz: max2(x.quiz, y.quiz), min: (x.min || 0) + (y.min || 0), opened: early(x.opened, y.opened), finished: early(x.finished, y.finished) }; }
    for (const [id, t] of Object.entries(d.answers || {})) if (String(t).length > String(r.answers[id] || '').length) r.answers[id] = t;
  }
  return [...by.values()].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}
function drawClass(panel) {
  const F = Cloud.fb, k = Dash.classes.find((x) => x.id === Dash.cur); if (!k) return;
  if (Dash.watching !== k.id && !k.pending) { Dash.unsubRows?.(); Dash.rows = []; Dash.watching = k.id; Dash.unsubRows = F.onSnapshot(F.collection(Cloud.db, 'classes', k.id, 'progress'), (s) => { Dash.retries = 0; Dash.rows = mergeRows(s.docs.map((d) => ({ uid: d.id, ...d.data() }))); const p = document.querySelector('.dash .classpanel'); if (p) drawClass(p); }, (e) => { console.warn('gradebook listener', e.code, e.message); Dash.watching = null; Dash.retries = (Dash.retries || 0) + 1; if (Dash.retries <= 3) setTimeout(() => { const p = document.querySelector('.dash .classpanel'); if (p) drawClass(p); }, 1500 * Dash.retries); else document.querySelector('.dash .classpanel')?.append(h('p', { class: 'fb no' }, 'Live updates stopped: ' + Cloud.why(e) + ' Reload the page.')); }); Dash.unsub.push(() => { Dash.unsubRows?.(); Dash.watching = null; }); }
  const lessons = L.filter((l) => !Dash.q || l.q === Dash.q), val = (r, l) => { const x = r.lessons?.[l.id]; return x ? (Dash.view === 'score' ? x.score : x.min) : null; };
  const avg = (r) => { const v = lessons.map((l) => val(r, l)).filter((x) => x != null); return v.length ? (Dash.view === 'score' ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : v.reduce((a, b) => a + b, 0)) : null; };
  const band = (v) => Dash.view !== 'score' || v == null ? '' : v >= 80 ? 'hi' : v >= 50 ? 'mid' : 'lo';
  const link = `${location.origin}${location.pathname}#/?code=${k.code}`;
  const seg = (opts, cur, set) => h('div', { class: 'seg', role: 'group' }, opts.map(([v, t]) => h('button', { 'aria-pressed': String(cur === v), onclick: () => { set(v); drawClass(panel); } }, t)));
  const csv = () => { const head = ['Student', ...lessons.map((l) => 'Lesson ' + num(l.id)), Dash.view === 'score' ? 'Average' : 'Total minutes']; const esc = (x) => { const s = String(x ?? ''); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"' : s; }; download(`${k.name} ${Dash.view === 'score' ? 'scores' : 'minutes'}.csv`, [head, ...Dash.rows.map((r) => [r.name, ...lessons.map((l) => val(r, l) ?? ''), avg(r) ?? ''])].map((r) => r.map(esc).join(',')).join('\n'), 'text/csv'); };
  const table = h('table', { class: 'gb' }, h('caption', { class: 'sr' }, `${Dash.view === 'score' ? 'Scores out of 100' : 'Active minutes'} for ${k.name}`),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Student'), ...lessons.map((l) => h('th', { scope: 'col', title: l.title }, num(l.id))), h('th', { scope: 'col' }, Dash.view === 'score' ? 'Avg' : 'Total'))),
    h('tbody', {}, Dash.rows.map((r) => h('tr', {}, h('th', { scope: 'row' }, h('button', { class: 'linkish', onclick: () => student(panel, k, r) }, r.name || 'Student')), ...lessons.map((l) => { const v = val(r, l); return h('td', { class: band(v) }, v == null ? '' : String(v)); }), h('td', { class: 'avg ' + band(avg(r)) }, avg(r) == null ? '' : String(avg(r)))))));
  panel.replaceChildren(
    h('div', { class: 'codecard' }, h('div', {}, h('span', {}, 'Class code'), h('strong', { class: 'code' }, k.code)), h('div', { class: 'bar' }, h('button', { class: 'btn plain', onclick: async (e) => { try { await navigator.clipboard.writeText(link); e.target.textContent = 'Link copied'; } catch { prompt('Copy this link:', link); } } }, 'Copy join link'), h('button', { class: 'btn plain', onclick: () => { const d = h('div', { class: 'bigcode', role: 'dialog', 'aria-label': 'Class code', tabindex: -1, onclick: () => d.remove(), onkeydown: (e) => e.key === 'Escape' && d.remove() }, h('p', {}, `Go to ${location.host}${location.pathname.replace(/\/$/, '')} and type`), h('strong', {}, k.code), h('p', {}, 'Click anywhere to close')); document.body.append(d); d.focus(); } }, 'Show code full screen'), h('button', { class: 'btn plain', onclick: async () => { if (confirm('Make a new code? The old code stops working. Students already in the class stay in it.')) await Cloud.resetCode(k).catch((e) => alert(e.message)); } }, 'New code'), h('button', { class: 'btn plain', onclick: () => Cloud.archive(k, !k.archived) }, k.archived ? 'Unarchive' : 'Archive'))),
    h('div', { class: 'bar dashbar' }, seg([['score', 'Scores'], ['min', 'Minutes']], Dash.view, (v) => { Dash.view = v; }), seg([[0, 'All'], [1, 'Q1'], [2, 'Q2'], [3, 'Q3'], [4, 'Q4']], Dash.q, (v) => { Dash.q = v; }), h('button', { class: 'btn plain', onclick: csv, disabled: !Dash.rows.length }, 'Download CSV'), h('span', { class: 'quiet' }, `${Dash.rows.length} student${Dash.rows.length === 1 ? '' : 's'}. Updates live.`)),
    Dash.rows.length ? h('div', { class: 'scroll gbwrap', tabindex: 0, role: 'region', 'aria-label': 'Gradebook' }, table) : h('p', {}, 'No students yet. When students join with the code, they’ll appear here.'),
    h('p', { class: 'quiet' }, Dash.view === 'score' ? 'Scores count solved tasks, written answers of 15+ words, and the best quiz score equally. 80+ is shaded green, 50 to 79 yellow, under 50 orange.' : 'Active minutes count only while the lesson is on screen and the student has typed, clicked or scrolled in the last 90 seconds.'));
}
async function student(panel, k, r) {
  if (!Dash.prompts) { Dash.prompts = {}; await Promise.all(L.map((l) => text(`lessons/${l.id}.txt`).then((s) => splitLesson(s).filter((b) => b.kind === 'write').forEach((b) => { const [id, t] = b.arg.split(' | '); Dash.prompts[id] = t; })))); }
  const fmt = (s) => (s ? new Date(s).toLocaleDateString() : '');
  const done = Object.entries(r.lessons || {}).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  const d = h('div', { class: 'studentview' }, h('button', { class: 'btn plain', onclick: () => drawClass(panel) }, 'Back to the gradebook'), h('h2', {}, r.name), h('p', { class: 'quiet' }, `${r.updated?.toDate ? 'Last saved ' + r.updated.toDate().toLocaleString() + '.' : ''}${r.uids.length > 1 ? ` Saved from ${r.uids.length} devices; shown combined.` : ''}`),
    h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': 'Lessons for this student' }, h('table', {}, h('thead', {}, h('tr', {}, ['Lesson', 'Score', 'Tasks', 'Written', 'Quiz', 'Minutes', 'Opened', 'Finished'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, done.map(([id, x]) => h('tr', {}, h('td', {}, `${num(id)} ${byId[id]?.title || ''}`), h('td', {}, String(x.score)), h('td', {}, x.tasks.join(' of ')), h('td', {}, x.writes.join(' of ')), h('td', {}, x.quiz.join(' of ')), h('td', {}, String(x.min)), h('td', {}, fmt(x.opened)), h('td', {}, fmt(x.finished))))))),
    h('h3', {}, 'Written answers'), ...(Object.keys(r.answers || {}).length ? Object.entries(r.answers).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([id, t]) => h('div', { class: 'answer' }, h('h4', {}, `${num(id.slice(0, 3))}: ${Dash.prompts[id] || id}`), h('p', {}, t))) : [h('p', {}, 'None yet.')]),
    h('button', { class: 'btn plain danger', onclick: async () => { if (confirm(`Remove ${r.name} from ${k.name}? Their work in this class is deleted from the dashboard. They keep their own copy and could join again with the class code, so make a new code if you need to keep them out.`)) { await Cloud.removeStudent(k.id, r.uids); drawClass(panel); } } }, 'Remove from class'));
  panel.replaceChildren(d); d.querySelector('h2').scrollIntoView();
}
if (!Cloud.on()) document.addEventListener('DOMContentLoaded', () => { const f = [...document.querySelectorAll('footer p')].find((p) => p.textContent.includes('unless you join')); if (f) f.textContent = 'Practice data is simulated. Your work stays in this browser.'; });
