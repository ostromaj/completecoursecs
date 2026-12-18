// Class links, time tracking, and sending results to a teacher's Google Sheet.
// Nothing leaves this browser unless a student joins a class and presses Send.
const Track = {
  id: null, last: Date.now(), TICK: 15000, IDLE: 90000,
  start(id) { this.id = id; this.last = Date.now(); if (!Store.get('opened', {})[id]) Store.patch('opened', id, new Date().toISOString()); },
  stop() { this.id = null; },
  tick() { // counts a slice of time only when the page is visible and the student did something recently
    if (!this.id || document.visibilityState !== 'visible' || Date.now() - this.last > this.IDLE) return;
    Store.patch('time', this.id, (Store.get('time', {})[this.id] || 0) + this.TICK / 1000);
  },
  finished(id) { if (!Store.get('finished', {})[id]) Store.patch('finished', id, new Date().toISOString()); },
};
['pointerdown', 'keydown', 'scroll', 'input', 'touchstart'].forEach((e) => addEventListener(e, () => { Track.last = Date.now(); }, { passive: true, capture: true }));
setInterval(() => Track.tick(), Track.TICK);

const Klass = {
  URL_RE: /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]{20,}\/exec$/,
  get() { return Store.get('class', null); },
  student() { return Store.get('student', ''); },
  link(url, name) { return `${location.origin}${location.pathname}#/join?c=${encodeURIComponent(url)}&n=${encodeURIComponent(name || '')}`; },
  minutes(id) { return Math.round((Store.get('time', {})[id] || 0) / 60); },
  summary(l) {
    const s = state(l), w = Store.get('writes', {}), t = Store.get('tasks', {});
    const tasks = [l.tasks.filter((i) => t[i]).length, l.tasks.length], writes = [(l.writes || []).filter((i) => words(w[i] || '') >= MIN_WORDS).length, (l.writes || []).length], quiz = [s.q, l.quiz];
    const total = tasks[1] + writes[1] + quiz[1], score = total ? Math.round(100 * (tasks[0] + writes[0] + quiz[0]) / total) : 0;
    return { id: l.id, title: l.title, score, tasks, writes, quiz, min: this.minutes(l.id), opened: Store.get('opened', {})[l.id] || '', finished: Store.get('finished', {})[l.id] || '' };
  },
  payload(lessons, withAnswers) {
    const w = Store.get('writes', {});
    const d = { v: 1, name: this.student(), cls: this.get()?.name || '', sent: new Date().toISOString(), lessons: lessons.map((l) => this.summary(l)) };
    if (withAnswers) d.answers = Object.fromEntries(lessons.flatMap((l) => (l.writes || []).filter((i) => w[i]).map((i) => [i, String(w[i]).slice(0, 1500)])));
    return d;
  },
  // Opens the teacher's script in a new tab. A normal page visit works even when the
  // district limits the script to signed-in school accounts, and it shows a receipt.
  send(lessons, withAnswers) {
    const k = this.get(); if (!k) return { ok: false, msg: 'Join your class first, using the link from your teacher.' };
    if (!this.student()) return { ok: false, msg: 'Add your name on the Progress page first.' };
    let d = this.payload(lessons, withAnswers), q = encodeURIComponent(JSON.stringify(d));
    if (q.length > 7000 && withAnswers) { d = this.payload(lessons, false); q = encodeURIComponent(JSON.stringify(d)); d.note = 'answers too long'; }
    const win = window.open(`${k.url}?d=${q}`, '_blank'); if (win) try { win.opener = null; } catch (e) { /* not needed */ }
    if (win) lessons.forEach((l) => Store.patch('sent', l.id, new Date().toISOString()));
    return { ok: !!win, msg: win ? 'Sent. Check the new tab for your receipt.' : 'Your browser blocked the new tab, so nothing was sent. Allow pop-ups for this site, then press Send again.' };
  },
};
function sendBar(l) {
  const msg = h('p', { class: 'fb', role: 'status' }), when = () => { const s = Store.get('sent', {})[l.id]; return s ? `Last sent ${new Date(s).toLocaleString()}.` : 'Not sent yet.'; };
  const note = h('p', { class: 'quiet' });
  const draw = () => { const k = Klass.get(); note.textContent = k ? `${Klass.student() || 'No name yet'} · ${k.name || 'Your class'} · ${when()} Time on this lesson: about ${Klass.minutes(l.id)} min.` : ''; };
  const btn = h('button', { class: 'btn' }, 'Send this lesson to my teacher');
  btn.onclick = () => { Track.tick(); const r = Klass.send([l], true); msg.className = 'fb ' + (r.ok ? 'yes' : 'no'); msg.textContent = r.msg; draw(); };
  const box = h('section', { class: 'sendbox noprint' }, h('h2', {}, 'Turn it in'), h('p', {}, 'Sends your scores for this lesson, your written answers and the time you spent. You can send again later. The newest one replaces the old one.'), btn, note, msg);
  draw(); return Klass.get() ? box : null;
}
function joinPage() {
  const q = new URLSearchParams(location.hash.split('?')[1] || ''), url = q.get('c') || '', cname = q.get('n') || '';
  const ok = Klass.URL_RE.test(url), name = h('input', { type: 'text', autocomplete: 'name', value: Klass.student(), 'aria-describedby': 'namehelp' }), msg = h('p', { class: 'fb', role: 'status' });
  if (!ok) return h('div', { class: 'wrap' }, h('h1', {}, 'That class link doesn’t work'), h('p', {}, 'Ask your teacher for the class link again. It should start with this website’s address and include #/join.'), h('a', { class: 'btn', href: '#/' }, 'Go to the home page'));
  const save = (e) => { e.preventDefault(); const n = name.value.trim().replace(/\s+/g, ' '); if (n.split(' ').length < 2) { msg.className = 'fb no'; msg.textContent = 'Type your first and last name.'; name.focus(); return; } Store.set('student', n); Store.set('class', { url, name: cname, joined: new Date().toISOString() }); msg.className = 'fb yes'; msg.textContent = `You’re in ${cname || 'the class'}. At the end of each lesson, press "Send this lesson to my teacher."`; history.replaceState(null, '', '#/progress'); setTimeout(route, 1800); };
  return h('div', { class: 'wrap' }, h('h1', {}, cname ? `Join ${cname}` : 'Join your class'), h('p', { class: 'lede' }, 'Your teacher has a spreadsheet for this class. When you join, you can send your lesson scores, written answers and time spent to it.'),
    h('form', { class: 'joinform', onsubmit: save }, h('label', {}, 'Your first and last name', name), h('p', { id: 'namehelp', class: 'quiet' }, 'Use the name your teacher knows you by. It’s saved on this device and sent only when you press Send.'), h('button', { class: 'btn big' }, 'Join the class')), msg);
}
function classPanel() {
  const k = Klass.get(); if (!k) return typeof Cloud !== 'undefined' && Cloud.on() ? null : h('p', { class: 'quiet noprint' }, 'To send your work to a teacher, open the class link they give you.');
  const name = h('input', { type: 'text', value: Klass.student(), 'aria-label': 'Your first and last name' }), msg = h('p', { class: 'fb', role: 'status' });
  return h('section', { class: 'sendbox noprint' }, h('h2', {}, k.name ? `Class: ${k.name}` : 'Your class'),
    h('div', { class: 'bar' }, name, h('button', { class: 'btn plain', onclick: () => { const n = name.value.trim(); if (n.split(/\s+/).length < 2) { msg.className = 'fb no'; msg.textContent = 'Type your first and last name.'; return; } Store.set('student', n); msg.className = 'fb yes'; msg.textContent = 'Name saved.'; } }, 'Save name')),
    h('div', { class: 'bar' }, h('button', { class: 'btn', onclick: () => { Track.tick(); const r = Klass.send(L.filter((l) => state(l).full || Store.get('opened', {})[l.id]), false); msg.className = 'fb ' + (r.ok ? 'yes' : 'no'); msg.textContent = r.ok ? r.msg + ' This sends scores and time for every lesson you’ve started. Written answers are sent from each lesson.' : r.msg; } }, 'Send all my scores'), h('button', { class: 'btn plain', onclick: () => { if (confirm('Leave this class? Your work stays on this device.')) { localStorage.removeItem('ccs.class'); delete Store.mem.class; route(); } } }, 'Leave class')), msg);
}
function setupPanel() {
  const url = h('input', { type: 'url', placeholder: 'https://script.google.com/macros/s/.../exec', 'aria-label': 'Web app URL from Apps Script' }), cname = h('input', { type: 'text', placeholder: 'Period 3', 'aria-label': 'Class name' });
  const out = h('div', { class: 'linkout', hidden: true }), msg = h('p', { class: 'fb', role: 'status' });
  const make = (e) => {
    e.preventDefault(); const u = url.value.trim();
    if (!Klass.URL_RE.test(u)) { msg.className = 'fb no'; msg.textContent = 'That doesn’t look like a web app URL. It should start with https://script.google.com/ and end with /exec. Use the URL from Deploy, then Manage deployments.'; return; }
    const link = Klass.link(u, cname.value.trim()); msg.className = 'fb'; msg.textContent = '';
    out.replaceChildren(h('label', {}, 'Class link for students', h('input', { type: 'text', readonly: true, value: link, onfocus: (ev) => ev.target.select() })), h('div', { class: 'bar' }, h('button', { class: 'btn', type: 'button', onclick: async (ev) => { try { await navigator.clipboard.writeText(link); ev.target.textContent = 'Copied'; } catch { ev.target.textContent = 'Select the link and copy it'; } } }, 'Copy link'), h('a', { class: 'btn plain', href: u, target: '_blank', rel: 'noopener' }, 'Test the connection'))); out.hidden = false;
  };
  return h('section', { class: 'setup' }, h('h2', {}, 'Collect student work in a Google Sheet'), h('div', { class: 'prose', html: md(`Students send their lesson scores, written answers and time spent to a Google Sheet that **you** own. Nothing goes to any other server.

1. Create a new Google Sheet in your school Google account. Name it something like *ML and Data Science, Period 3*.
2. Choose **Extensions**, then **Apps Script**.
3. Delete the code you see. Download the [gradebook script](teacher/completecoursecs-gradebook.gs), open it, and paste all of it in. Press **Save**.
4. Choose **Deploy**, then **New deployment**. Press the gear and choose **Web app**.
5. Set **Execute as** to **Me**. Set **Who has access** to **Anyone within** your district if that option appears, and otherwise **Anyone**. Press **Deploy**, then allow access when Google asks.
6. Copy the **Web app URL** and paste it below with a class name. Then share the class link with students on Canvas.

Press **Test the connection** once. The tab should say the gradebook is connected, and your sheet will gain four new tabs.`) }),
    h('form', { class: 'linkform', onsubmit: make }, h('label', {}, 'Web app URL', url), h('label', {}, 'Class name', cname), h('button', { class: 'btn' }, 'Make the class link')), msg, out,
    h('details', {}, h('summary', {}, 'What’s in the spreadsheet, and what to know'), h('div', { class: 'prose', html: md(`- **Gradebook:** one row per student, one column per lesson, showing a score out of 100. The score counts solved tasks, written answers of 15+ words, and the best quiz score, all equally.
- **Minutes:** the same grid, showing active minutes on each lesson. Time only counts while the lesson is open on screen and the student has typed, clicked or scrolled in the last 90 seconds.
- **Submissions:** every detail, one row per student per lesson, including when they first opened it and when they finished.
- **Written answers:** each answer, ready to read.

**Good to know**
- Students type their own name. Rows match by name, so ask them to use the same name every time. If your district limits the script to school accounts, the sheet also records each student's school email, which you can trust more than a typed name.
- Scores and times come from the student's browser. A determined student could fake them, so treat them as a picture of effort, not as a grade on their own.
- Re-sending a lesson replaces the earlier row, so the sheet always shows the newest work.
- Check with your school before collecting student names this way. It stays in your district Google account, but it's still student data.`) })));
}
