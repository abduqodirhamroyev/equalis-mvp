// Equalis — o'qituvchi darslari, bo'laklab yuklash, video savollari, testlar,
// ko'rish monitoringi, guruhlar, hisob maxfiyligi.
'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const T = require('./thresholds');
const M = require('./monitor');
const { sniff } = require('./filecheck');
const bkt = require('./bkt');

const MB = 1024 * 1024;
const CHUNK = 4 * MB;
const KINDS = {
  video: { max: 500 * MB, types: ['mp4', 'webm'] },
  sign: { max: 500 * MB, types: ['mp4', 'webm'] },
  audio: { max: 100 * MB, types: ['mp3', 'm4a', 'mp4', 'wav', 'ogg', 'webm'] },
  vtt: { max: 2 * MB, types: ['vtt'] },
  doc: { max: 100 * MB, types: ['pdf', 'doc', 'docx'] },
  qaudio: { max: 20 * MB, types: ['mp3', 'm4a', 'mp4', 'wav', 'ogg', 'webm'] }
};
const SINGLE = { video: 'video', sign: 'sign_video', audio: 'audio_desc', vtt: 'vtt' };
const NEEDS = ['subtitles', 'sign', 'audio', 'simple', 'calm', 'contrast'];

module.exports = function learning(app, db, h) {
  const { str, intOrNull, requireUser, requireAdmin, UPLOAD_DIR, removeUpload, youtubeId, rateLimited } = h;
  for (const d of ['lesson', 'partial']) fs.mkdirSync(path.join(UPLOAD_DIR, d), { recursive: true });

  // ------------------------------------------------------------------ Baza
  const addCol = (t, c, def) => { if (!db.prepare(`SELECT 1 FROM pragma_table_info('${t}') WHERE name = ?`).get(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
  addCol('users', 'approved', 'INTEGER NOT NULL DEFAULT 0');
  addCol('users', 'needs', "TEXT NOT NULL DEFAULT '[]'");
  addCol('users', 'guardian_name', 'TEXT');
  addCol('users', 'guardian_consent_at', 'TEXT');
  addCol('lessons', 'owner_id', 'INTEGER REFERENCES users(id) ON DELETE SET NULL');
  addCol('lessons', 'status', "TEXT NOT NULL DEFAULT 'published'");
  addCol('lessons', 'hidden', 'INTEGER NOT NULL DEFAULT 0');
  addCol('lessons', 'chapter', "TEXT NOT NULL DEFAULT ''");
  addCol('lessons', 'duration', 'REAL');
  addCol('lessons', 'sign_video', 'TEXT');
  addCol('lessons', 'audio_desc', 'TEXT');
  addCol('lessons', 'vtt', 'TEXT');
  addCol('lessons', 'simple_text', 'TEXT');
  addCol('materials', 'owner_id', 'INTEGER REFERENCES users(id) ON DELETE SET NULL');
  db.exec(`
  CREATE VIEW IF NOT EXISTS live_lessons AS SELECT * FROM lessons WHERE status = 'published' AND hidden = 0;
  CREATE TABLE IF NOT EXISTS uploads (
    id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS lesson_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT, lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    file TEXT NOT NULL, file_name TEXT NOT NULL, file_size INTEGER NOT NULL, file_type TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS lesson_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('video','test')), at_sec REAL, text TEXT NOT NULL,
    options TEXT NOT NULL, correct INTEGER NOT NULL, audio TEXT);
  CREATE TABLE IF NOT EXISTS question_answers (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES lesson_questions(id) ON DELETE CASCADE,
    choice INTEGER, correct INTEGER, tries INTEGER NOT NULL DEFAULT 0,
    explained INTEGER NOT NULL DEFAULT 0, later INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, question_id));
  CREATE TABLE IF NOT EXISTS lesson_tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE, score INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS lesson_watch (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    ranges TEXT NOT NULL DEFAULT '[]', hidden_sec REAL NOT NULL DEFAULT 0,
    budget REAL NOT NULL DEFAULT 3, last_at INTEGER NOT NULL, PRIMARY KEY (user_id, lesson_id));
  CREATE TABLE IF NOT EXISTS rewatch (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    bucket INTEGER NOT NULL, sec REAL NOT NULL DEFAULT 0, PRIMARY KEY (user_id, lesson_id, bucket));
  CREATE TABLE IF NOT EXISTS groups_t (
    id INTEGER PRIMARY KEY AUTOINCREMENT, teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL, code TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS group_members (
    group_id INTEGER NOT NULL REFERENCES groups_t(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (group_id, user_id));
  CREATE TABLE IF NOT EXISTS taxonomy (
    id INTEGER PRIMARY KEY AUTOINCREMENT, grade INTEGER NOT NULL, subject TEXT NOT NULL, chapter TEXT NOT NULL DEFAULT '',
    UNIQUE (grade, subject, chapter));
  CREATE TABLE IF NOT EXISTS answer_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE, question_id INTEGER,
    correct INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE INDEX IF NOT EXISTS idx_al ON answer_log(lesson_id, id);
  CREATE INDEX IF NOT EXISTS idx_lq ON lesson_questions(lesson_id);
  `);

  const err = (res, code, e) => res.status(code).json({ error: e });
  const role = (r) => (req, res, next) => !req.user ? err(res, 401, 'auth_required') : req.user.role !== r ? err(res, 403, 'forbidden') : next();
  const student = role('student'), teacher = role('teacher');
  const approved = [teacher, (req, res, next) => req.user.approved ? next() : err(res, 403, 'not_approved')];

  // ------------------------------------------------------------------ Fayllar
  function lessonPaths(l) {
    return [l.video, l.sign_video, l.audio_desc, l.vtt,
      ...db.prepare('SELECT file FROM lesson_files WHERE lesson_id = ?').all(l.id).map(x => x.file),
      ...db.prepare('SELECT audio FROM lesson_questions WHERE lesson_id = ? AND audio IS NOT NULL').all(l.id).map(x => x.audio)].filter(Boolean);
  }
  function deleteLesson(l) {
    const files = lessonPaths(l);
    db.prepare('DELETE FROM lessons WHERE id = ?').run(l.id);
    files.forEach(removeUpload);
  }
  const sendUpload = (res, rel, name) => {
    if (name) res.attachment(name);
    res.sendFile(rel, { root: UPLOAD_DIR, dotfiles: 'allow', headers: { 'Cache-Control': 'private, max-age=3600' } }, (e) => { if (e && !res.headersSent) res.status(404).end(); });
  };

  // ------------------------------------------------------------------ Bo'laklab yuklash
  const partial = (id) => path.join(UPLOAD_DIR, 'partial', id);
  const received = (id) => { try { return fs.statSync(partial(id)).size; } catch (e) { return 0; } };
  function cleanPartials() {
    for (const u of db.prepare("SELECT id FROM uploads WHERE created_at < datetime('now','-2 days')").all()) { fs.rmSync(partial(u.id), { force: true }); db.prepare('DELETE FROM uploads WHERE id = ?').run(u.id); }
  }
  cleanPartials(); setInterval(cleanPartials, 6 * 3600 * 1000).unref();

  app.post('/api/uploads', approved, (req, res) => {
    const k = KINDS[req.body.kind]; const size = intOrNull(req.body.size); const name = str(req.body.name, 200);
    if (!k || !name || !(size > 0)) return err(res, 400, 'bad_request');
    if (size > k.max) return err(res, 413, 'file_too_large');
    if (db.prepare('SELECT COUNT(*) c FROM uploads WHERE user_id = ?').get(req.user.id).c >= 20) return err(res, 429, 'too_many_uploads');
    const id = crypto.randomBytes(16).toString('hex');
    db.prepare('INSERT INTO uploads (id, user_id, kind, name, size) VALUES (?, ?, ?, ?, ?)').run(id, req.user.id, req.body.kind, name, size);
    res.json({ id, received: 0, chunk: CHUNK });
  });
  const myUpload = (req) => db.prepare('SELECT * FROM uploads WHERE id = ? AND user_id = ?').get(String(req.params.id), req.user.id);
  app.get('/api/uploads/:id', approved, (req, res) => {
    const u = myUpload(req); if (!u) return err(res, 404, 'not_found');
    res.json({ id: u.id, received: received(u.id), size: u.size, chunk: CHUNK });
  });
  app.put('/api/uploads/:id', approved, express.raw({ type: () => true, limit: CHUNK + 1024 }), (req, res) => {
    const u = myUpload(req); if (!u) return err(res, 404, 'not_found');
    const have = received(u.id);
    if (intOrNull(req.query.offset) !== have) return res.status(409).json({ error: 'bad_offset', received: have });
    if (!Buffer.isBuffer(req.body) || !req.body.length) return err(res, 400, 'bad_request');
    if (have + req.body.length > u.size) return err(res, 413, 'file_too_large');
    fs.appendFileSync(partial(u.id), req.body);
    res.json({ received: have + req.body.length });
  });
  // Tugagan yuklashni tekshirib, doimiy joyga ko'chiradi
  function takeUpload(req, kinds) {
    const u = db.prepare('SELECT * FROM uploads WHERE id = ? AND user_id = ?').get(String(req.body.upload_id || ''), req.user.id);
    if (!u || !kinds.includes(u.kind)) return { error: 'not_found' };
    if (received(u.id) !== u.size) return { error: 'upload_incomplete' };
    const type = sniff(partial(u.id));
    db.prepare('DELETE FROM uploads WHERE id = ?').run(u.id);
    if (!KINDS[u.kind].types.includes(type)) { fs.rmSync(partial(u.id), { force: true }); return { error: 'bad_file_type' }; }
    const rel = 'lesson/' + crypto.randomBytes(12).toString('hex') + '.' + type;
    fs.renameSync(partial(u.id), path.join(UPLOAD_DIR, rel));
    return { rel, type, name: u.name, size: u.size, kind: u.kind };
  }

  // ------------------------------------------------------------------ O'qituvchi: darslar
  const own = (req, res) => {
    const l = db.prepare('SELECT * FROM lessons WHERE id = ? AND owner_id = ?').get(req.params.id, req.user.id);
    if (!l) err(res, 404, 'not_found');
    return l;
  };
  const qRow = (q) => ({ id: q.id, kind: q.kind, at_sec: q.at_sec, text: q.text, options: JSON.parse(q.options), has_audio: !!q.audio });
  const questions = (id) => db.prepare('SELECT * FROM lesson_questions WHERE lesson_id = ? ORDER BY kind DESC, at_sec, id').all(id);
  const files = (id) => db.prepare('SELECT id, file_name, file_size, file_type FROM lesson_files WHERE lesson_id = ?').all(id);

  function checklist(l) {
    const qs = questions(l.id); const tests = qs.filter(q => q.kind === 'test').length;
    const item = (key, ok, required) => ({ key, ok: !!ok, required: !!required });
    return [
      item('video', l.video || l.youtube_id, true),
      item('vtt', l.vtt), item('sign', l.sign_video), item('audio', l.audio_desc), item('simple', l.simple_text),
      item('doc', files(l.id).length), item('questions', qs.some(q => q.kind === 'video')),
      item('test', tests >= 3, tests > 0 && tests < 3) // boshlangan test 3–5 savollik bo'lishi shart
    ];
  }
  function findCourse(grade, subject) {
    const rows = db.prepare("SELECT * FROM courses WHERE category = 'school' AND grade = ?").all(grade);
    const key = subject.toLowerCase();
    const c = rows.find(x => (x.subject || '').toLowerCase() === key || x.title_uz.toLowerCase() === key);
    if (c) return c.id;
    return db.prepare("INSERT INTO courses (category, grade, subject, title_uz) VALUES ('school', ?, ?, ?)").run(grade, subject, subject).lastInsertRowid;
  }
  function lessonFields(b) {
    const f = { grade: intOrNull(b.grade), subject: str(b.subject, 100), chapter: str(b.chapter, 200), title: str(b.title, 300), desc: str(b.desc), simple: str(b.simple_text, 30000) };
    if (!(f.grade >= 1 && f.grade <= 11) || !f.subject || !f.chapter || !f.title) return null;
    return f;
  }
  app.get('/api/teacher/lessons', teacher, (req, res) => res.json(db.prepare(`SELECT l.id, l.title_uz, l.chapter, l.status, l.hidden, l.created_at, c.grade, c.title_uz subject, c.published course_published
    FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.owner_id = ? ORDER BY l.id DESC`).all(req.user.id)));
  app.get('/api/taxonomy', requireUserOrAdmin, (req, res) => {
    const rows = db.prepare('SELECT grade, subject, chapter FROM taxonomy').all();
    const live = db.prepare("SELECT DISTINCT c.grade, c.title_uz subject, l.chapter FROM courses c LEFT JOIN live_lessons l ON l.course_id = c.id WHERE c.category = 'school' AND c.published = 1").all();
    res.json([...rows, ...live.map(x => ({ ...x, chapter: x.chapter || '' }))]);
  });
  function requireUserOrAdmin(req, res, next) { return req.user || req.isAdmin ? next() : err(res, 401, 'auth_required'); }

  app.post('/api/teacher/lessons', approved, (req, res) => {
    const f = lessonFields(req.body); if (!f) return err(res, 400, 'lesson_fields_required');
    const cid = findCourse(f.grade, f.subject);
    const pos = db.prepare('SELECT COALESCE(MAX(position),0)+1 p FROM lessons WHERE course_id = ?').get(cid).p;
    const id = db.prepare("INSERT INTO lessons (course_id, title_uz, desc_uz, chapter, simple_text, video, position, owner_id, status) VALUES (?, ?, ?, ?, ?, '', ?, ?, 'draft')")
      .run(cid, f.title, f.desc, f.chapter, f.simple, pos, req.user.id).lastInsertRowid;
    res.json({ id });
  });
  app.get('/api/teacher/lessons/:id', teacher, (req, res) => {
    const l = own(req, res); if (!l) return;
    const c = db.prepare('SELECT grade, title_uz, subject FROM courses WHERE id = ?').get(l.course_id);
    res.json({ id: l.id, title: l.title_uz, desc: l.desc_uz || '', chapter: l.chapter, simple_text: l.simple_text || '', status: l.status, hidden: l.hidden, grade: c.grade, subject: c.subject || c.title_uz,
      duration: l.duration, youtube_id: l.youtube_id, has: { video: !!l.video, sign: !!l.sign_video, audio: !!l.audio_desc, vtt: !!l.vtt },
      files: files(l.id), questions: questions(l.id).map(q => ({ ...qRow(q), correct: q.correct })), checklist: checklist(l) });
  });
  app.put('/api/teacher/lessons/:id', approved, (req, res) => {
    const l = own(req, res); if (!l) return;
    const f = lessonFields(req.body); if (!f) return err(res, 400, 'lesson_fields_required');
    db.prepare('UPDATE lessons SET course_id=?, title_uz=?, desc_uz=?, chapter=?, simple_text=? WHERE id=?').run(findCourse(f.grade, f.subject), f.title, f.desc, f.chapter, f.simple, l.id);
    res.json({ ok: true });
  });
  app.delete('/api/teacher/lessons/:id', teacher, (req, res) => { const l = own(req, res); if (!l) return; deleteLesson(l); res.json({ ok: true }); });

  app.post('/api/teacher/lessons/:id/files', approved, (req, res) => {
    const l = own(req, res); if (!l) return;
    if (req.body.rights !== true) return err(res, 400, 'rights_required');
    if (req.body.youtube_url) {
      const id = youtubeId(str(req.body.youtube_url, 500)); if (!id) return err(res, 400, 'bad_youtube_url');
      db.prepare("UPDATE lessons SET youtube_id=?, video='', video_size=0, duration=NULL WHERE id=?").run(id, l.id);
      removeUpload(l.video); resetWatch(l.id); return res.json({ ok: true });
    }
    const u = takeUpload(req, ['video', 'sign', 'audio', 'vtt', 'doc']);
    if (u.error) return err(res, 400, u.error);
    if (u.kind === 'doc') db.prepare('INSERT INTO lesson_files (lesson_id, file, file_name, file_size, file_type) VALUES (?, ?, ?, ?, ?)').run(l.id, u.rel, u.name, u.size, u.type);
    else {
      const col = SINGLE[u.kind];
      db.prepare(`UPDATE lessons SET ${col} = ? WHERE id = ?`).run(u.rel, l.id);
      if (l[col]) removeUpload(l[col]);
      if (u.kind === 'video') {
        const d = Number(req.body.duration);
        db.prepare('UPDATE lessons SET youtube_id = NULL, video_size = ?, duration = ? WHERE id = ?').run(u.size, d > 0 && d < 86400 ? d : null, l.id);
        if (l.video || l.youtube_id) resetWatch(l.id);
      }
    }
    res.json({ ok: true });
  });
  // Video almashtirilsa, eski videoning ko'rilgan oraliqlari yangi videoga o'tmaydi
  function resetWatch(id) { for (const t of ['lesson_watch', 'rewatch', 'progress']) db.prepare(`DELETE FROM ${t} WHERE lesson_id = ?`).run(id); }
  app.delete('/api/teacher/lessons/:id/files/:what', approved, (req, res) => {
    const l = own(req, res); if (!l) return;
    const col = SINGLE[req.params.what];
    if (col && col !== 'video') { db.prepare(`UPDATE lessons SET ${col} = NULL WHERE id = ?`).run(l.id); removeUpload(l[col]); }
    else {
      const f = db.prepare('SELECT * FROM lesson_files WHERE id = ? AND lesson_id = ?').get(req.params.what, l.id);
      if (!f) return err(res, 404, 'not_found');
      db.prepare('DELETE FROM lesson_files WHERE id = ?').run(f.id); removeUpload(f.file);
    }
    res.json({ ok: true });
  });

  app.post('/api/teacher/lessons/:id/questions', approved, (req, res) => {
    const l = own(req, res); if (!l) return;
    const b = req.body; const kind = b.kind === 'test' ? 'test' : 'video';
    const text = str(b.text, 1000); const opts = (Array.isArray(b.options) ? b.options : []).map(o => str(o, 300)).filter(Boolean);
    const correct = intOrNull(b.correct); const at = kind === 'video' ? Number(b.at_sec) : null;
    if (!text || opts.length < 2 || opts.length > 4 || correct == null || correct < 0 || correct >= opts.length) return err(res, 400, 'question_invalid');
    if (kind === 'video' && (b.at_sec === '' || b.at_sec == null || !(at >= 1) || (l.duration && at > l.duration))) return err(res, 400, 'bad_time');
    if (kind === 'test' && questions(l.id).filter(q => q.kind === 'test').length >= 5) return err(res, 400, 'test_full');
    let audio = null;
    if (b.upload_id) { if (b.rights !== true) return err(res, 400, 'rights_required'); const u = takeUpload(req, ['qaudio']); if (u.error) return err(res, 400, u.error); audio = u.rel; }
    res.json({ id: db.prepare('INSERT INTO lesson_questions (lesson_id, kind, at_sec, text, options, correct, audio) VALUES (?, ?, ?, ?, ?, ?, ?)').run(l.id, kind, at, text, JSON.stringify(opts), correct, audio).lastInsertRowid });
  });
  app.delete('/api/teacher/questions/:id', approved, (req, res) => {
    const q = db.prepare('SELECT q.*, l.status FROM lesson_questions q JOIN lessons l ON l.id = q.lesson_id WHERE q.id = ? AND l.owner_id = ?').get(req.params.id, req.user.id);
    if (!q) return err(res, 404, 'not_found');
    db.prepare('DELETE FROM lesson_questions WHERE id = ?').run(q.id); removeUpload(q.audio); res.json({ ok: true });
  });
  app.post('/api/teacher/lessons/:id/status', approved, (req, res) => {
    const l = own(req, res); if (!l) return;
    if (req.body.status === 'draft') { db.prepare("UPDATE lessons SET status='draft' WHERE id=?").run(l.id); return res.json({ ok: true }); }
    const missing = checklist(l).filter(x => !x.ok);
    if (missing.some(x => x.required)) return res.status(400).json({ error: missing.some(x => x.key === 'video') ? 'video_required' : 'test_count', missing });
    if (missing.length && req.body.confirm_missing !== true) return res.status(409).json({ error: 'missing_items', missing });
    db.prepare("UPDATE lessons SET status='published' WHERE id=?").run(l.id);
    res.json({ ok: true });
  });

  // Darsliklar (sinf bo'yicha umumiy ro'yxat)
  app.get('/api/teacher/materials', teacher, (req, res) => res.json(db.prepare('SELECT * FROM materials WHERE owner_id = ? ORDER BY id DESC').all(req.user.id)));
  app.post('/api/teacher/materials', approved, (req, res) => {
    const title = str(req.body.title, 300), grade = intOrNull(req.body.grade);
    if (!title || !(grade >= 1 && grade <= 11)) return err(res, 400, 'title_required');
    if (req.body.rights !== true) return err(res, 400, 'rights_required');
    const u = takeUpload(req, ['doc']); if (u.error) return err(res, 400, u.error);
    res.json({ id: db.prepare("INSERT INTO materials (title_uz, grade, subject, file, file_name, file_size, file_type, audience, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?, 'all', ?)")
      .run(title, grade, str(req.body.subject, 100), u.rel, u.name, u.size, u.type, req.user.id).lastInsertRowid });
  });
  app.delete('/api/teacher/materials/:id', teacher, (req, res) => {
    const m = db.prepare('SELECT * FROM materials WHERE id = ? AND owner_id = ?').get(req.params.id, req.user.id);
    if (!m) return err(res, 404, 'not_found');
    db.prepare('DELETE FROM materials WHERE id = ?').run(m.id); removeUpload(m.file); res.json({ ok: true });
  });

  // ------------------------------------------------------------------ Darsni ko'rish
  function access(req, id) {
    const l = db.prepare('SELECT l.*, c.published cp FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?').get(id);
    if (!l) return null;
    if (req.isAdmin || (req.user && l.owner_id === req.user.id)) return l;
    return l.status === 'published' && !l.hidden && l.cp ? l : null;
  }
  // Dars sahifasi uchun ma'lumot. To'g'ri javoblar hech qachon yuborilmaydi.
  function lessonView(req, id) {
    const l = access(req, id); if (!l) return null;
    const base = {}; for (const k of ['id', 'course_id', 'title_uz', 'title_ru', 'title_en', 'desc_uz', 'desc_ru', 'desc_en', 'chapter']) base[k] = l[k];
    if (!req.user && !req.isAdmin) return { ...base, locked: true, progress: { percent: 0, last_position: 0 } };
    const u = (k) => `/api/lessons/${l.id}/media/${k}`;
    const uid = req.user ? req.user.id : 0;
    const p = db.prepare('SELECT percent, last_position FROM progress WHERE user_id = ? AND lesson_id = ?').get(uid, l.id);
    if (req.user && req.user.role === 'student') watchRow(uid, l);
    const ans = Object.fromEntries(db.prepare('SELECT a.* FROM question_answers a JOIN lesson_questions q ON q.id = a.question_id WHERE a.user_id = ? AND q.lesson_id = ?').all(uid, l.id).map(a => [a.question_id, a]));
    const test = db.prepare('SELECT score FROM lesson_tests WHERE user_id = ? AND lesson_id = ? ORDER BY id DESC LIMIT 1').get(uid, l.id);
    return { ...base, status: l.status, hidden: l.hidden, simple_text: l.simple_text || '', youtube_id: l.youtube_id, duration: l.duration,
      video_url: l.video ? u('video') : null, sign_url: l.sign_video ? u('sign') : null, audio_url: l.audio_desc ? u('audio') : null, vtt_url: l.vtt ? u('vtt') : null,
      files: files(l.id),
      questions: questions(l.id).map(q => ({ ...qRow(q), answered: q.kind === 'video' && ans[q.id] && ans[q.id].choice != null ? { choice: ans[q.id].choice, correct: !!ans[q.id].correct } : null })),
      test: test ? { score: test.score, level: M.testLevel(test.score) } : null,
      progress: p || { percent: 0, last_position: 0 } };
  }
  app.get('/api/lessons/:id/media/:kind', requireUserOrAdmin, (req, res) => {
    const l = access(req, req.params.id); const col = SINGLE[req.params.kind];
    if (!l || !col || !l[col]) return res.status(404).end();
    sendUpload(res, l[col]);
  });
  app.get('/api/lesson-files/:id', requireUserOrAdmin, (req, res) => {
    const f = db.prepare('SELECT * FROM lesson_files WHERE id = ?').get(req.params.id);
    if (!f || !access(req, f.lesson_id)) return res.status(404).end();
    sendUpload(res, f.file, f.file_name);
  });
  app.get('/api/questions/:id/audio', requireUserOrAdmin, (req, res) => {
    const q = db.prepare('SELECT * FROM lesson_questions WHERE id = ?').get(req.params.id);
    if (!q || !q.audio || !access(req, q.lesson_id)) return res.status(404).end();
    sendUpload(res, q.audio);
  });

  // pyBKT uchun javoblar tarixi (har bir urinish ketma-ket saqlanadi)
  const logAnswer = db.prepare('INSERT INTO answer_log (user_id, lesson_id, question_id, correct) VALUES (?, ?, ?, ?)');
  // ------------------------------------------------------------------ Ko'rish monitoringi
  function watchRow(uid, l) {
    let w = db.prepare('SELECT * FROM lesson_watch WHERE user_id = ? AND lesson_id = ?').get(uid, l.id);
    if (!w) {
      // Eski (100 bo'lakli) progressni yangi oraliqlarga o'tkazish
      const old = db.prepare('SELECT segments FROM progress WHERE user_id = ? AND lesson_id = ?').get(uid, l.id);
      const r = old && l.duration ? M.merge([...old.segments].map((ch, i) => ch === '1' ? [i * l.duration / 100, (i + 1) * l.duration / 100] : [0, 0])) : [];
      if (old && !l.duration) return { pendingOld: old.segments, ranges: '[]', hidden_sec: 0, budget: 3, last_at: Date.now(), fresh: true };
      db.prepare('INSERT INTO lesson_watch (user_id, lesson_id, ranges, last_at) VALUES (?, ?, ?, ?)').run(uid, l.id, JSON.stringify(r), Date.now());
      w = db.prepare('SELECT * FROM lesson_watch WHERE user_id = ? AND lesson_id = ?').get(uid, l.id);
    }
    return w;
  }
  app.post('/api/watch', student, (req, res) => {
    const l = access(req, intOrNull(req.body.lesson_id)); if (!l) return err(res, 404, 'not_found');
    let d = l.duration;
    if (!d) { // YouTube yoki eski dars: davomiylik birinchi haqiqiy ko'rishda aniqlanadi
      d = Number(req.body.duration); if (!(d > 1 && d < 86400)) return err(res, 400, 'bad_request');
      db.prepare('UPDATE lessons SET duration = ? WHERE id = ?').run(d, l.id); l.duration = d;
    }
    const list = Array.isArray(req.body.intervals) ? req.body.intervals.slice(0, 500) : [];
    const out = db.transaction(() => {
      const w = watchRow(req.user.id, l);
      const now = Date.now();
      // Server vaqt byudjeti: real vaqtda ulgurib bo'lmaydigan "ko'rish" qabul qilinmaydi
      let budget = Math.min(1800, w.budget + (now - w.last_at) / 1000 * T.MAX_RATE * 1.05);
      let ranges = JSON.parse(w.ranges), hidden = w.hidden_sec;
      const addRe = db.prepare('INSERT INTO rewatch (user_id, lesson_id, bucket, sec) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, lesson_id, bucket) DO UPDATE SET sec = sec + excluded.sec');
      for (const it of list) {
        if (!Array.isArray(it)) continue;
        const a = Math.max(0, Number(it[0])); let b = Math.min(d, Number(it[1]));
        if (!(b > a)) continue;
        b = Math.min(b, a + budget); if (!(b > a)) break;
        budget -= b - a; if (it[2]) hidden += b - a;
        for (const [x, y] of M.overlap(ranges, [a, b])) {
          const B = T.REWATCH_BUCKET_SEC;
          for (let k = Math.floor(x / B); k * B < y; k++) addRe.run(req.user.id, l.id, k, Math.min(y, (k + 1) * B) - Math.max(x, k * B));
        }
        ranges = M.merge([...ranges, [a, b]]);
      }
      const pct = M.percent(ranges, d), pos = Math.min(d, Math.max(0, Number(req.body.position) || 0));
      db.prepare('UPDATE lesson_watch SET ranges = ?, hidden_sec = ?, budget = ?, last_at = ? WHERE user_id = ? AND lesson_id = ?').run(JSON.stringify(ranges), hidden, budget, now, req.user.id, l.id);
      const seg = Array.from({ length: 100 }, (_, i) => M.total(M.overlap(ranges, [i * d / 100, (i + 1) * d / 100])) >= d / 200 ? '1' : '0').join('');
      db.prepare(`INSERT INTO progress (user_id, lesson_id, segments, percent, last_position, updated_at) VALUES (?, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(user_id, lesson_id) DO UPDATE SET segments=excluded.segments, percent=excluded.percent, last_position=excluded.last_position, updated_at=excluded.updated_at`).run(req.user.id, l.id, seg, pct, pos);
      return { percent: pct };
    })();
    res.json(out);
  });

  app.post('/api/questions/:id/answer', student, (req, res) => {
    const q = db.prepare("SELECT * FROM lesson_questions WHERE id = ? AND kind = 'video'").get(req.params.id);
    if (!q || !access(req, q.lesson_id)) return err(res, 404, 'not_found');
    const act = req.body.action;
    if (act === 'explain' || act === 'later') {
      const c = act === 'explain' ? 'explained' : 'later';
      db.prepare(`INSERT INTO question_answers (user_id, question_id, ${c}) VALUES (?, ?, 1) ON CONFLICT(user_id, question_id) DO UPDATE SET ${c} = ${c} + 1, updated_at = datetime('now')`).run(req.user.id, q.id);
      return res.json({ ok: true });
    }
    const ch = intOrNull(req.body.choice);
    if (ch == null || ch < 0 || ch >= JSON.parse(q.options).length) return err(res, 400, 'bad_request');
    const ok = ch === q.correct ? 1 : 0;
    db.prepare(`INSERT INTO question_answers (user_id, question_id, choice, correct, tries) VALUES (?, ?, ?, ?, 1)
      ON CONFLICT(user_id, question_id) DO UPDATE SET choice=excluded.choice, correct=excluded.correct, tries=tries+1, updated_at=datetime('now')`).run(req.user.id, q.id, ch, ok);
    logAnswer.run(req.user.id, q.lesson_id, q.id, ok);
    res.json({ correct: !!ok });
  });
  app.post('/api/lessons/:id/test', student, (req, res) => {
    const l = access(req, req.params.id); if (!l) return err(res, 404, 'not_found');
    const qs = questions(l.id).filter(q => q.kind === 'test'); if (!qs.length) return err(res, 400, 'no_quiz');
    const a = req.body.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    if (qs.some(q => intOrNull(a[q.id]) == null)) return err(res, 400, 'answer_all');
    const right = qs.filter(q => intOrNull(a[q.id]) === q.correct).length, score = Math.round(right / qs.length * 100);
    db.prepare('INSERT INTO lesson_tests (user_id, lesson_id, score) VALUES (?, ?, ?)').run(req.user.id, l.id, score);
    for (const q of qs) logAnswer.run(req.user.id, l.id, q.id, intOrNull(a[q.id]) === q.correct ? 1 : 0);
    res.json({ score, right, total: qs.length, level: M.testLevel(score) });
  });

  // O'quvchining barcha darslari bo'yicha holati (eng yangisi birinchi)
  function studentLessons(uid) {
    const rows = db.prepare(`SELECT l.id, l.title_uz, l.title_ru, l.title_en, l.chapter, c.grade, c.category, c.title_uz course_uz, c.title_ru course_ru, c.title_en course_en, COALESCE(p.percent,0) percent, COALESCE(w.hidden_sec,0) hidden_sec,
        (SELECT COUNT(*) FROM lesson_questions q WHERE q.lesson_id = l.id AND q.kind='video') total,
        (SELECT COUNT(*) FROM question_answers a JOIN lesson_questions q ON q.id = a.question_id WHERE q.lesson_id = l.id AND a.user_id = u.id AND a.choice IS NOT NULL) answered,
        (SELECT COUNT(*) FROM question_answers a JOIN lesson_questions q ON q.id = a.question_id WHERE q.lesson_id = l.id AND a.user_id = u.id AND a.correct = 1) correct,
        (SELECT score FROM lesson_tests t WHERE t.lesson_id = l.id AND t.user_id = u.id ORDER BY t.id DESC LIMIT 1) test,
        MAX(COALESCE(p.updated_at,''), COALESCE((SELECT MAX(a.updated_at) FROM question_answers a JOIN lesson_questions q ON q.id=a.question_id WHERE q.lesson_id=l.id AND a.user_id=u.id),''),
            COALESCE((SELECT MAX(created_at) FROM lesson_tests t WHERE t.lesson_id=l.id AND t.user_id=u.id),'')) last_at
      FROM users u JOIN live_lessons l JOIN courses c ON c.id = l.course_id AND c.published = 1
      LEFT JOIN progress p ON p.user_id = u.id AND p.lesson_id = l.id LEFT JOIN lesson_watch w ON w.user_id = u.id AND w.lesson_id = l.id
      WHERE u.id = ?`).all(uid).filter(r => r.last_at);
    rows.sort((a, b) => a.last_at < b.last_at ? 1 : a.last_at > b.last_at ? -1 : b.id - a.id);
    return rows.map(r => ({ ...r, hidden_sec: Math.round(r.hidden_sec), state: M.lessonState(r), testLevel: M.testLevel(r.test) }));
  }
  // ------------------------------------------------------------------ Yulduzlar (mavjud natijalardan hisoblanadi, alohida saqlanmaydi)
  const bestTest = db.prepare('SELECT MAX(score) s FROM lesson_tests WHERE user_id = ? AND lesson_id = ?');
  const hasTest = db.prepare("SELECT COUNT(*) n FROM lesson_questions WHERE lesson_id = ? AND kind = 'test'");
  const lessonStars = (uid, r) => { const p = M.stars({ percent: r.percent, total: r.total, correct: r.correct, hasTest: hasTest.get(r.id).n > 0, best: bestTest.get(uid, r.id).s }); return { id: r.id, parts: p, stars: M.starCount(p), max: M.starMax(p) }; };
  const userStars = (uid) => studentLessons(uid).map(r => lessonStars(uid, r));
  const groupStars = (gid) => db.prepare('SELECT user_id FROM group_members WHERE group_id = ?').all(gid).reduce((a, m) => a + userStars(m.user_id).reduce((x, l) => x + l.stars, 0), 0);
  app.get('/api/me/stars', student, (req, res) => {
    const uid = req.user.id, lessons = userStars(uid), has = (sql) => !!db.prepare(sql).get(uid);
    res.json({
      total: lessons.reduce((a, l) => a + l.stars, 0), lessons,
      badges: {
        full: lessons.some(l => l.max > 1 && l.stars === l.max),
        retry: has('SELECT 1 FROM question_answers WHERE user_id = ? AND correct = 1 AND tries > 1 LIMIT 1'),
        asked: has('SELECT 1 FROM question_answers WHERE user_id = ? AND explained > 0 LIMIT 1'),
        days: db.prepare('SELECT COUNT(DISTINCT date(created_at)) n FROM answer_log WHERE user_id = ?').get(uid).n >= T.BADGE_DAYS
      },
      groups: db.prepare('SELECT g.id, g.name FROM group_members m JOIN groups_t g ON g.id = m.group_id WHERE m.user_id = ?').all(uid).map(g => { const n = groupStars(g.id); return { ...g, stars: n, goal: M.groupGoal(n) }; })
    });
  });

  app.get('/api/me/learning', student, (req, res) => {
    const ls = studentLessons(req.user.id);
    const subj = {};
    for (const l of ls) { const k = l.course_uz + '|' + l.grade; const s = subj[k] = subj[k] || { course_uz: l.course_uz, course_ru: l.course_ru, course_en: l.course_en, grade: l.grade, n: 0, sum: 0, tests: [] }; s.n++; s.sum += l.percent; if (l.test != null) s.tests.push(l.test); }
    res.json({
      continue: ls.find(l => l.percent < 90) || null,
      subjects: Object.values(subj).map(s => ({ ...s, watched: Math.round(s.sum / s.n), test: s.tests.length ? Math.round(s.tests.reduce((a, b) => a + b, 0) / s.tests.length) : null })),
      repeat: ls.filter(l => l.state === 'not_understood' || (l.testLevel && l.testLevel !== 'mastered')),
      groups: db.prepare('SELECT g.id, g.name, t.name teacher FROM group_members m JOIN groups_t g ON g.id = m.group_id JOIN users t ON t.id = g.teacher_id WHERE m.user_id = ?').all(req.user.id)
    });
  });

  // ------------------------------------------------------------------ Guruhlar
  const ownGroup = (req, res) => { const g = db.prepare('SELECT * FROM groups_t WHERE id = ? AND teacher_id = ?').get(req.params.id, req.user.id); if (!g) err(res, 403, 'forbidden'); return g; };
  const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; return Array.from(crypto.randomBytes(8), b => A[b % A.length]).join(''); };
  app.get('/api/groups', teacher, (req, res) => res.json(db.prepare('SELECT g.*, (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) members FROM groups_t g WHERE teacher_id = ? ORDER BY id DESC').all(req.user.id)));
  app.post('/api/groups', approved, (req, res) => {
    const name = str(req.body.name, 100); if (name.length < 2) return err(res, 400, 'fields_required');
    const code = newCode(); const id = db.prepare('INSERT INTO groups_t (teacher_id, name, code) VALUES (?, ?, ?)').run(req.user.id, name, code).lastInsertRowid;
    res.json({ id, code });
  });
  app.post('/api/groups/join', student, (req, res) => {
    const g = db.prepare('SELECT * FROM groups_t WHERE code = ?').get(str(req.body.code, 20).toUpperCase().replace(/[\s-]/g, ''));
    if (!g) return rateLimited('g:' + req.user.id) ? err(res, 429, 'too_many_attempts') : err(res, 404, 'group_not_found');
    db.prepare('INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)').run(g.id, req.user.id);
    // Kodni kiritish — o'quvchining roziligi: o'qituvchi vazifa va izoh yubora oladi
    db.prepare("INSERT INTO links (observer_id, student_id, status) VALUES (?, ?, 'approved') ON CONFLICT(observer_id, student_id) DO UPDATE SET status='approved'").run(g.teacher_id, req.user.id);
    res.json({ ok: true, name: g.name });
  });
  function leave(g, uid) {
    db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').run(g.id, uid);
    if (!db.prepare('SELECT 1 FROM group_members m JOIN groups_t x ON x.id = m.group_id WHERE x.teacher_id = ? AND m.user_id = ?').get(g.teacher_id, uid))
      db.prepare('DELETE FROM links WHERE observer_id = ? AND student_id = ?').run(g.teacher_id, uid);
  }
  app.delete('/api/groups/:id/leave', student, (req, res) => { const g = db.prepare('SELECT * FROM groups_t WHERE id = ?').get(req.params.id); if (g) leave(g, req.user.id); res.json({ ok: true }); });
  app.delete('/api/groups/:id/members/:uid', teacher, (req, res) => { const g = ownGroup(req, res); if (!g) return; leave(g, intOrNull(req.params.uid)); res.json({ ok: true }); });
  app.delete('/api/groups/:id', teacher, (req, res) => {
    const g = ownGroup(req, res); if (!g) return;
    for (const m of db.prepare('SELECT user_id FROM group_members WHERE group_id = ?').all(g.id)) leave(g, m.user_id);
    db.prepare('DELETE FROM groups_t WHERE id = ?').run(g.id); res.json({ ok: true });
  });
  // Mavzuni bilish ehtimoli (pyBKT). O'qituvchi faqat o'z guruhi a'zolarining natijasini oladi.
  app.get('/api/groups/:id/mastery', teacher, async (req, res) => {
    const g = ownGroup(req, res); if (!g) return;
    const ids = db.prepare('SELECT user_id id FROM group_members WHERE group_id = ?').all(g.id).map(x => x.id);
    const rows = db.prepare(`SELECT user_id user, lesson_id skill, correct FROM answer_log WHERE lesson_id IN
      (SELECT DISTINCT a.lesson_id FROM answer_log a JOIN group_members m ON m.user_id = a.user_id WHERE m.group_id = ?) ORDER BY id`).all(g.id);
    const r = await bkt.mastery(rows);
    if (!r) return res.json({ available: false, skills: {} });
    const skills = {};
    for (const [k, v] of Object.entries(r)) skills[k] = { fitted: v.fitted, users: Object.fromEntries(ids.filter(i => v.users[i] != null).map(i => [i, Math.round(v.users[i] * 100)])) };
    res.json({ available: true, skills });
  });
  app.get('/api/groups/:id/report', teacher, (req, res) => {
    const g = ownGroup(req, res); if (!g) return;
    const members = db.prepare('SELECT u.id, u.name FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? ORDER BY u.name').all(g.id)
      .map(u => { const lessons = studentLessons(u.id); return { ...u, lessons, help: M.needsHelp(lessons.map(l => l.state)) }; });
    const spots = db.prepare(`SELECT r.lesson_id, l.title_uz, l.title_ru, l.title_en, r.bucket, COUNT(*) students FROM rewatch r JOIN group_members m ON m.user_id = r.user_id AND m.group_id = ? JOIN live_lessons l ON l.id = r.lesson_id
      WHERE r.sec >= ? GROUP BY r.lesson_id, r.bucket HAVING COUNT(*) >= ? ORDER BY students DESC, r.lesson_id, r.bucket LIMIT 30`).all(g.id, T.REWATCH_MIN_SEC, T.REWATCH_MIN_STUDENTS)
      .map(s => ({ ...s, from: s.bucket * T.REWATCH_BUCKET_SEC, to: (s.bucket + 1) * T.REWATCH_BUCKET_SEC }));
    const stars = groupStars(g.id);
    res.json({ id: g.id, name: g.name, code: g.code, members, spots, stars, goal: M.groupGoal(stars) });
  });

  // ------------------------------------------------------------------ Hisob
  app.put('/api/me/needs', requireUser, (req, res) => {
    const n = (Array.isArray(req.body.needs) ? req.body.needs : []).filter(x => NEEDS.includes(x));
    db.prepare('UPDATE users SET needs = ? WHERE id = ?').run(JSON.stringify([...new Set(n)]), req.user.id); res.json({ needs: n });
  });
  function deleteUser(uid) {
    h.cleanupUserFiles(uid);
    for (const l of db.prepare("SELECT * FROM lessons WHERE owner_id = ? AND status = 'draft'").all(uid)) deleteLesson(l);
    for (const u of db.prepare('SELECT id FROM uploads WHERE user_id = ?').all(uid)) fs.rmSync(partial(u.id), { force: true });
    db.prepare('DELETE FROM users WHERE id = ?').run(uid);
  }
  app.delete('/api/me', requireUser, (req, res) => {
    const u = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (typeof req.body.password !== 'string' || !bcrypt.compareSync(req.body.password, u.password_hash)) return err(res, rateLimited('d:' + req.user.id) ? 429 : 403, 'invalid_credentials');
    deleteUser(req.user.id); res.clearCookie('eq_session'); res.json({ ok: true });
  });

  // ------------------------------------------------------------------ Admin
  app.post('/api/admin/users/:id/approve', requireAdmin, (req, res) => {
    db.prepare("UPDATE users SET approved = ? WHERE id = ? AND role = 'teacher'").run(req.body.approved ? 1 : 0, req.params.id); res.json({ ok: true });
  });
  app.get('/api/admin/teacher-lessons', requireAdmin, (req, res) => res.json(db.prepare(`SELECT l.id, l.title_uz, l.chapter, l.status, l.hidden, l.created_at, c.grade, c.title_uz subject, c.category, u.name teacher
    FROM lessons l JOIN courses c ON c.id = l.course_id LEFT JOIN users u ON u.id = l.owner_id ORDER BY l.id DESC`).all()));
  app.post('/api/admin/lessons/:id/hidden', requireAdmin, (req, res) => { db.prepare('UPDATE lessons SET hidden = ? WHERE id = ?').run(req.body.hidden ? 1 : 0, req.params.id); res.json({ ok: true }); });
  app.get('/api/admin/taxonomy', requireAdmin, (req, res) => res.json(db.prepare('SELECT * FROM taxonomy ORDER BY grade, subject, chapter').all()));
  app.post('/api/admin/taxonomy', requireAdmin, (req, res) => {
    const grade = intOrNull(req.body.grade), subject = str(req.body.subject, 100);
    if (!(grade >= 1 && grade <= 11) || !subject) return err(res, 400, 'grade_required');
    db.prepare('INSERT OR IGNORE INTO taxonomy (grade, subject, chapter) VALUES (?, ?, ?)').run(grade, subject, str(req.body.chapter, 200)); res.json({ ok: true });
  });
  app.delete('/api/admin/taxonomy/:id', requireAdmin, (req, res) => { db.prepare('DELETE FROM taxonomy WHERE id = ?').run(req.params.id); res.json({ ok: true }); });

  if (process.env.SEED !== '0') require('./seed')(db, findCourse);
  return { lessonView, deleteLesson, deleteUser, studentLessons, needsHelp: M.needsHelp };
};
