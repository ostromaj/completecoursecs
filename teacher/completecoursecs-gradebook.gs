/**
 * CompleteCourseCS gradebook
 * Paste this into Extensions > Apps Script in a Google Sheet, then deploy it as a web app.
 * Students' "Send to my teacher" buttons visit this web app with their results.
 * It keeps four tabs up to date: Gradebook, Minutes, Submissions and Written answers.
 */
var TABS = {
  subs: ['Last sent', 'Student', 'School email', 'Class', 'Lesson', 'Lesson title', 'Score (out of 100)', 'Tasks solved', 'Written answers', 'Quiz best', 'Active minutes', 'First opened', 'Finished', 'Times sent'],
  answers: ['Last sent', 'Student', 'School email', 'Lesson', 'Prompt', 'Answer']
};

function doGet(e) {
  var raw = e && e.parameter && e.parameter.d;
  if (!raw) { setup_(); return page_('Gradebook connected', 'This spreadsheet is ready to receive student work. You can close this tab.'); }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse(raw);
    var n = record_(d, email_());
    return page_('Sent to your teacher', 'Received ' + n + ' lesson' + (n === 1 ? '' : 's') + ' for ' + clean_(d.name) + ' at ' + new Date().toLocaleTimeString() + '. You can close this tab and go back to CompleteCourseCS.');
  } catch (err) {
    return page_('Not sent', 'Something went wrong, so nothing was saved: ' + String(err && err.message || err) + '. Go back and press Send again. If it keeps happening, tell your teacher.');
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

function record_(d, email) {
  if (!d || d.v !== 1 || !Array.isArray(d.lessons)) throw new Error('This link was not made by CompleteCourseCS');
  var name = clean_(d.name), cls = clean_(d.cls), now = new Date();
  if (!name && !email) throw new Error('No student name was included');
  if (d.lessons.length > 60) throw new Error('Too many lessons in one send');
  var ss = SpreadsheetApp.getActive(), subs = sheet_(ss, 'Submissions', TABS.subs);
  var key = function (who, mail, lesson) { return (mail || who).toLowerCase() + '|' + lesson; };
  var rows = subs.getLastRow() > 1 ? subs.getRange(2, 1, subs.getLastRow() - 1, TABS.subs.length).getValues() : [];
  var index = {};
  rows.forEach(function (r, i) { index[key(r[1], r[2], r[4])] = i; });
  d.lessons.forEach(function (l) {
    var id = clean_(l.id); if (!/^\d-\d$/.test(id)) return;
    var pair = function (p) { return Array.isArray(p) ? (num_(p[0]) + ' of ' + num_(p[1])) : ''; };
    var row = [now, name, email, cls, id.replace('-', '.'), clean_(l.title), Math.max(0, Math.min(100, num_(l.score))), pair(l.tasks), pair(l.writes), pair(l.quiz), Math.max(0, num_(l.min)), date_(l.opened), date_(l.finished), 1];
    var k = key(name, email, row[4]);
    if (k in index) { row[13] = num_(rows[index[k]][13]) + 1; rows[index[k]] = row; } else { index[k] = rows.length; rows.push(row); }
  });
  if (rows.length) subs.getRange(2, 1, rows.length, TABS.subs.length).setValues(rows);
  if (d.answers) {
    var ans = sheet_(ss, 'Written answers', TABS.answers);
    var arows = ans.getLastRow() > 1 ? ans.getRange(2, 1, ans.getLastRow() - 1, TABS.answers.length).getValues() : [], aindex = {};
    arows.forEach(function (r, i) { aindex[(r[2] || r[1]).toLowerCase() + '|' + r[4]] = i; });
    Object.keys(d.answers).slice(0, 80).forEach(function (pid) {
      var p = clean_(pid); if (!/^\d-\dw\d+$/.test(p)) return;
      var r = [now, name, email, p.slice(0, 3).replace('-', '.'), p, String(d.answers[pid]).slice(0, 2000)];
      var k = (email || name).toLowerCase() + '|' + p;
      if (k in aindex) arows[aindex[k]] = r; else { aindex[k] = arows.length; arows.push(r); }
    });
    if (arows.length) ans.getRange(2, 1, arows.length, TABS.answers.length).setValues(arows);
  }
  rebuild_(ss, rows);
  return d.lessons.length;
}

function rebuild_(ss, rows) {
  var students = {}, lessons = {};
  rows.forEach(function (r) { var who = r[2] ? (r[1] || r[2]) + ' (' + r[2] + ')' : r[1]; students[who] = students[who] || {}; students[who][r[4]] = r; lessons[r[4]] = true; });
  var names = Object.keys(students).sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
  var cols = Object.keys(lessons).sort(function (a, b) { return parseFloat(a) - parseFloat(b) || (a < b ? -1 : 1); });
  [['Gradebook', 6, 'Average'], ['Minutes', 10, 'Total']].forEach(function (spec) {
    var grid = [['Student'].concat(cols.map(function (c) { return 'Lesson ' + c; })).concat([spec[2]])];
    names.forEach(function (n) {
      var vals = cols.map(function (c) { return students[n][c] ? students[n][c][spec[1]] : ''; });
      var filled = vals.filter(function (v) { return v !== ''; });
      var sum = filled.reduce(function (a, b) { return a + Number(b); }, 0);
      grid.push([n].concat(vals).concat([filled.length ? (spec[0] === 'Gradebook' ? Math.round(sum / filled.length) : sum) : '']));
    });
    var sh = ss.getSheetByName(spec[0]) || ss.insertSheet(spec[0]);
    sh.clearContents();
    sh.getRange(1, 1, grid.length, grid[0].length).setValues(grid);
    sh.getRange(1, 1, 1, grid[0].length).setFontWeight('bold');
    sh.setFrozenRows(1); sh.setFrozenColumns(1);
  });
}

function setup_() {
  var ss = SpreadsheetApp.getActive();
  ['Gradebook', 'Minutes'].forEach(function (n) { if (!ss.getSheetByName(n)) ss.insertSheet(n).getRange(1, 1).setValue('Student'); });
  sheet_(ss, 'Submissions', TABS.subs); sheet_(ss, 'Written answers', TABS.answers);
}
function sheet_(ss, name, head) {
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function email_() { try { return Session.getActiveUser().getEmail() || ''; } catch (e) { return ''; } }
function clean_(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/^[=+\-@]+/, '').trim().slice(0, 120); }
function num_(x) { var n = Number(x); return isFinite(n) ? n : 0; }
function date_(s) { var t = Date.parse(s); return isFinite(t) ? new Date(t) : ''; }
function page_(title, text) {
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  return HtmlService.createHtmlOutput('<div style="font:18px/1.5 system-ui,sans-serif;max-width:34rem;margin:3rem auto;padding:0 1rem;color:#16193b"><h1 style="font-size:1.6rem">' + esc(title) + '</h1><p>' + esc(text) + '</p></div>').setTitle(title);
}
function onOpen() { SpreadsheetApp.getUi().createMenu('CompleteCourseCS').addItem('Rebuild Gradebook and Minutes', 'rebuildMenu').addToUi(); }
function rebuildMenu() {
  var ss = SpreadsheetApp.getActive(), subs = sheet_(ss, 'Submissions', TABS.subs);
  rebuild_(ss, subs.getLastRow() > 1 ? subs.getRange(2, 1, subs.getLastRow() - 1, TABS.subs.length).getValues() : []);
}
