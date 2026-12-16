'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { start } = require('./helper'); const M = require('../monitor');
let S, T1, T2, A, B, lesson, vq, tq;
const F = { grade: 5, subject: 'Matematika', chapter: 'Kasrlar', title: 'Oddiy kasr', desc: 'd' };
test.before(async () => { S = await start(4101); T1 = S.client(); T2 = S.client(); A = S.client(); B = S.client(); await T1.reg('t1', 'teacher'); await T2.reg('t2', 'teacher'); await A.reg('aa', 'student'); await B.reg('bb', 'student'); });
test.after(() => S.stop());

test('monitoring holatlari a-e va yordam belgisi', () => {
  const s = (percent, total, answered, correct) => M.lessonState({ percent, total, answered, correct });
  assert.equal(s(70, 4, 4, 3), 'mastered'); assert.equal(s(90, 4, 4, 1), 'not_understood'); assert.equal(s(90, 4, 1, 1), 'low_data'); assert.equal(s(90, 4, 2, 2), 'mastered');
  assert.equal(s(30, 4, 4, 4), 'knows'); assert.equal(s(30, 4, 3, 3), 'incomplete'); assert.equal(s(69, 0, 0, 0), 'incomplete'); assert.equal(s(100, 0, 0, 0), 'low_data');
  assert.equal(M.needsHelp(['not_understood', 'not_understood']), true); assert.equal(M.needsHelp(['not_understood', 'mastered', 'not_understood']), false);
  assert.deepEqual([80, 79, 50, 49].map(M.testLevel), ['mastered', 'partial', 'partial', 'help']);
  assert.equal(M.percent(M.merge([[0, 10], [5, 10], [90, 100]]), 100), 20);
});
test('tasdiqlanmagan o\'qituvchi dars joylay olmaydi', async () => {
  assert.equal((await T1('POST', '/api/teacher/lessons', F)).status, 403); assert.equal((await T1('POST', '/api/uploads', { kind: 'doc', name: 'a.pdf', size: 5 })).status, 403);
  await S.approveAll(); lesson = (await T1('POST', '/api/teacher/lessons', F)).data.id; assert.ok(lesson);
});
test('fayl turi ichidan tekshiriladi, huquq belgisi majburiy, yuklash davom etadi', async () => {
  const u = `/api/teacher/lessons/${lesson}/files`;
  const fake = await T1.upload(Buffer.from('MZ bu pdf emas'), 'doc'); assert.equal((await T1('POST', u, { upload_id: fake, rights: true })).data.error, 'bad_file_type');
  const docx = await T1.upload('darslik.docx', 'doc'); assert.equal((await T1('POST', u, { upload_id: docx })).data.error, 'rights_required'); assert.equal((await T1('POST', u, { upload_id: docx, rights: true })).status, 200);
  const b = require('fs').readFileSync(__dirname + '/fixtures/lesson.webm'); const id = (await T1('POST', '/api/uploads', { kind: 'video', name: 'v.webm', size: b.length })).data.id;
  await T1('PUT', `/api/uploads/${id}?offset=0`, b.subarray(0, 1000)); assert.equal((await T1('GET', '/api/uploads/' + id)).data.received, 1000);
  assert.equal((await T1('PUT', `/api/uploads/${id}?offset=0`, b.subarray(0, 1000))).status, 409); assert.equal((await T1('POST', u, { upload_id: id, rights: true })).data.error, 'upload_incomplete');
  assert.equal((await T2('GET', '/api/uploads/' + id)).status, 404);
  await T1('PUT', `/api/uploads/${id}?offset=1000`, b.subarray(1000)); assert.equal((await T1('POST', u, { upload_id: id, rights: true, duration: 100 })).status, 200);
  assert.equal((await T1('POST', '/api/uploads', { kind: 'video', name: 'v.mp4', size: 501 * 1048576 })).status, 413);
});
test('qoralama ko\'rinmaydi; yetishmaganlar ko\'rsatiladi; javob kaliti yuborilmaydi', async () => {
  const q = (kind, at_sec) => T1('POST', `/api/teacher/lessons/${lesson}/questions`, { kind, at_sec, text: 'S?', options: ['x', 'y'], correct: 1 });
  vq = (await q('video', 50)).data.id; tq = [(await q('test')).data.id]; assert.equal((await q('video', 500)).data.error, 'bad_time');
  assert.equal((await A('GET', '/api/lessons/' + lesson)).status, 404);
  const st = (b) => T1('POST', `/api/teacher/lessons/${lesson}/status`, { status: 'published', ...b });
  assert.equal((await st({ confirm_missing: true })).data.error, 'test_count'); tq.push((await q('test')).data.id, (await q('test')).data.id);
  const m = await st(); assert.equal(m.status, 409); assert.deepEqual(m.data.missing.map(x => x.key), ['vtt', 'sign', 'audio', 'simple']); assert.equal((await st({ confirm_missing: true })).status, 200);
  const l = await A('GET', '/api/lessons/' + lesson); assert.equal(l.status, 200); assert.ok(l.data.questions.length === 4 && l.data.questions.every(x => !('correct' in x)));
});
test('mehmon video va darslikni ololmaydi', async () => {
  const g = S.client(); assert.equal((await g('GET', '/api/lessons/' + lesson)).data.locked, true); assert.equal((await g('GET', `/api/lessons/${lesson}/media/video`)).status, 401); assert.equal((await g('GET', '/api/lesson-files/1')).status, 401);
  assert.equal((await A('GET', `/api/lessons/${lesson}/media/video`)).status, 200); const f = require('fs').readdirSync(S.dir + '/uploads/lesson')[0];
  for (const p of ['/media/lesson/', '/media//lesson/', '/media/covers/..%2flesson/', '/media/%6cesson/']) assert.ok((await A('GET', p + f)).status >= 400, p);
});
test('surish va soxta vaqt foizni oshirmaydi', async () => {
  const w = (intervals, position = 99) => A('POST', '/api/watch', { lesson_id: lesson, intervals, position, duration: 100 });
  assert.equal((await w([], 99)).data.percent, 0); assert.ok((await w([[0, 100, 0]])).data.percent < 15);
  const p = (await w([])).data.percent; await w([[0, 1, 0]]); assert.equal((await w([[0, 1, 0]])).data.percent, p);
  assert.equal((await A('POST', '/api/progress', { lesson_id: lesson, segments: '1'.repeat(100) })).status, 404);
});
test('javob va test serverda tekshiriladi', async () => {
  assert.equal((await A('POST', `/api/questions/${vq}/answer`, { choice: 0 })).data.correct, false); assert.equal((await A('POST', `/api/questions/${vq}/answer`, { choice: 1 })).data.correct, true);
  const r = await A('POST', `/api/lessons/${lesson}/test`, { answers: { [tq[0]]: 1, [tq[1]]: 1, [tq[2]]: 0 } }); assert.equal(r.data.score, 67); assert.equal(r.data.level, 'partial');
  assert.equal((await A('GET', '/api/me/learning')).data.repeat.length, 1);
});
test('talaba /teacher ga, o\'qituvchi boshqa guruhga kira olmaydi', async () => {
  const p = await A('GET', '/teacher'); assert.equal(p.status, 302); assert.equal(p.headers.get('location'), '/student');
  for (const u of ['/api/teacher/lessons', '/api/groups', '/api/teacher/lessons/' + lesson, '/api/teacher/materials']) assert.equal((await A('GET', u)).status, 403);
  assert.equal((await A('POST', '/api/teacher/lessons', F)).status, 403); assert.equal((await A('GET', '/api/admin/users')).status, 401); assert.equal((await T1('GET', '/api/admin/users')).status, 401);
  const g = (await T1('POST', '/api/groups', { name: '5-A' })).data; assert.equal((await A('POST', '/api/groups/join', { code: g.code.toLowerCase() })).status, 200); assert.equal((await B('POST', '/api/groups/join', { code: 'XXXXXXXX' })).status, 404);
  const rep = await T1('GET', `/api/groups/${g.id}/report`); assert.equal(rep.data.members.length, 1); assert.equal(rep.data.members[0].lessons[0].state, 'knows');
  const aid = rep.data.members[0].id;
  const bk = (await T1('GET', `/api/groups/${g.id}/mastery`)).data; if (bk.available) { const p = bk.skills[lesson].users[aid]; assert.ok(p > 0 && p < 100); assert.equal(bk.skills[lesson].fitted, false); } else assert.equal(process.env.PYTHON, undefined, 'pyBKT ishlashi kerak edi');
  assert.equal((await T2('GET', `/api/groups/${g.id}/mastery`)).status, 403); assert.equal((await T2('GET', `/api/groups/${g.id}/report`)).status, 403); assert.equal((await T2('GET', `/api/students/${aid}/overview`)).status, 403); assert.equal((await T2('GET', '/api/teacher/lessons/' + lesson)).status, 404);
  assert.equal((await T1('GET', `/api/students/${aid}/overview`)).status, 200); await T1('DELETE', `/api/groups/${g.id}/members/${aid}`); assert.equal((await T1('GET', `/api/students/${aid}/overview`)).status, 403);
});
test('yulduzlar: xato kamaytirmaydi, test eng yaxshi natija bo\'yicha, guruhda kimniki ekani ko\'rinmaydi', async () => {
  assert.deepEqual(M.stars({ percent: 70, total: 2, correct: 2, hasTest: true, best: 80 }), { watch: true, answers: true, test: true });
  assert.deepEqual(M.stars({ percent: 69, total: 0, correct: 0, hasTest: false, best: null }), { watch: false, answers: null, test: null });
  assert.deepEqual([0, 9, 10, 23].map(M.groupGoal), [10, 10, 20, 30]);
  const st = async () => (await A('GET', '/api/me/stars')).data; let s = await st(); const me = s.lessons.find(l => l.id === lesson);
  assert.deepEqual(me.parts, { watch: false, answers: true, test: false }); assert.equal(s.badges.retry, true); assert.equal(s.badges.asked, false); assert.equal(s.badges.days, false);
  await A('POST', `/api/lessons/${lesson}/test`, { answers: Object.fromEntries(tq.map(q => [q, 1])) }); s = await st(); assert.equal(s.total, 2);
  await A('POST', `/api/lessons/${lesson}/test`, { answers: Object.fromEntries(tq.map(q => [q, 0])) }); assert.equal((await st()).total, 2);
  const g = (await T1('POST', '/api/groups', { name: '5-B' })).data; await A('POST', '/api/groups/join', { code: g.code }); await B('POST', '/api/groups/join', { code: g.code });
  const b = (await B('GET', '/api/me/stars')).data; assert.equal(b.total, 0); assert.deepEqual(b.groups.find(x => x.id === g.id), { id: g.id, name: '5-B', stars: 2, goal: 10 });
  const rep = (await T1('GET', `/api/groups/${g.id}/report`)).data; assert.equal(rep.stars, 2); assert.equal((await T1('GET', '/api/me/stars')).status, 403); assert.equal((await S.client()('GET', '/api/me/stars')).status, 401);
});
test('CSRF, kirish cheklovi, rozilik, admin yashirishi, hisobni o\'chirish', async () => {
  assert.equal((await A('PUT', '/api/me/needs', { needs: ['sign'] }, { origin: 'https://evil.example' })).status, 403); assert.deepEqual((await A('PUT', '/api/me/needs', { needs: ['sign', 'diagnosis'] })).data.needs, ['sign']);
  const x = S.client(); let last; for (let i = 0; i < 11; i++) last = await x('POST', '/api/auth/login', { email: 'bb@test.uz', password: 'xato' }); assert.equal(last.status, 429);
  assert.equal((await x('POST', '/api/auth/register', { name: 'cc', email: 'c@test.uz', password: 'parol-123', role: 'student', minor: 'on' })).data.error, 'guardian_required');
  await S.admin('POST', `/api/admin/lessons/${lesson}/hidden`, { hidden: true }); assert.equal((await A('GET', '/api/lessons/' + lesson)).status, 404); await S.admin('POST', `/api/admin/lessons/${lesson}/hidden`, { hidden: false });
  assert.equal((await B('DELETE', '/api/me', { password: 'xato' })).status, 403); assert.equal((await B('DELETE', '/api/me', { password: 'parol-123' })).status, 200); assert.equal((await B('GET', '/api/me')).data.user, null);
  assert.equal((await S.client()('POST', '/api/admin/login', { login: 'Abduqodir', password: 'eski' })).status, 401);
});

test('bosh sahifa: namuna savol javobsiz beriladi, javob serverda tekshiriladi', async () => {
  const c = S.client(), h = (await c('GET', '/api/home')).data;
  assert.ok(Array.isArray(h.courses) && Array.isArray(h.games));
  if (h.lesson) { assert.equal('correct' in h.lesson.question, false); const r = await Promise.all(h.lesson.question.options.map((_, i) => c('POST', '/api/home/answer', { choice: i }))); assert.equal(r.filter(x => x.data.correct).length, 1); }
  else assert.equal((await c('POST', '/api/home/answer', { choice: 0 })).status, 404);
});

test('namuna darslarning hamma matni rus va ingliz tiliga tarjima qilingan', () => {
  const vm = require('vm'), fs2 = require('fs'), p2 = require('path'); const g = { localStorage: { getItem: () => null, setItem() {} }, document: { documentElement: {} } }; g.window = g; vm.createContext(g);
  for (const f of ['i18n', 'i18n-learn', 'i18n-content']) vm.runInContext(fs2.readFileSync(p2.join(__dirname, '../public/js', f + '.js'), 'utf8'), g);
  const all = [], EN = /^[\x00-\x7F]*$/, uzWords = /\b(qaysi|qanday|nima|nechta|qachon|uchun|bilan|bo'l|narsa|zamon|gap|faqat|va|misol|olmosh|artikl|yaqinda|uzoqda)/i;
  for (const L of require('../seed').LESSONS) all.push(L.subject, L.chapter, L.title, ...L.simple.split('\n').filter(Boolean), ...L.questions.flatMap(q => [q[2], ...q[3]]));
  const miss = all.filter(s => !g.tcHas(s)); assert.deepEqual(miss.filter(s => uzWords.test(s) || !EN.test(s)), []);
  const left = [...new Set(miss)]; if (process.env.SHOW) console.log(left);
  g.LANG = 'ru'; assert.equal(g.tf({ title_uz: "O\u02bbqish fani" }, 'title'), 'Чтение'); assert.equal(g.nLessons(3), '3 урока');
});

test('bosh sahifa lavhasi: faqat admin yuklaydi, fayl turi tekshiriladi', async () => {
  const put = (c, b, type) => c('PUT', '/api/admin/hero', b, { 'content-type': type });
  const webm = require('fs').readFileSync(__dirname + '/fixtures/lesson.webm');
  assert.equal((await put(S.client(), webm, 'video/webm')).status, 401); assert.equal((await put(S.admin, Buffer.from('MZ yolgon fayl'), 'video/mp4')).status, 400);
  assert.equal((await S.client()('GET', '/api/home/video')).status, 404); assert.equal((await put(S.admin, webm, 'video/webm')).status, 200); assert.equal((await S.client()('GET', '/api/home/video')).status, 200);
  assert.equal((await S.admin('DELETE', '/api/admin/hero')).status, 200); assert.equal((await S.client()('GET', '/api/home/video')).status, 404);
});
