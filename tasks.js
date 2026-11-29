// Equalis — o'qituvchi ↔ o'quvchi vazifalari va Telegram uslubidagi yozishmalar
// Xabar turlari: matn, ovozli xabar (audio), videoxabar (dumaloq video), fayl (50 MB gacha)
'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

module.exports = function tasks(app, db, h) {
  const { str, intOrNull, requireUser, requireAdmin, UPLOAD_DIR } = h;
  const CHAT_DIR = path.join(UPLOAD_DIR, 'chat');
  fs.mkdirSync(CHAT_DIR, { recursive: true });
  const MAX = 50 * 1024 * 1024;

  db.exec(`
  CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    due_date TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','submitted','returned','accepted')),
    grade INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('text','audio','videonote','file','system')),
    body TEXT,
    file TEXT, file_name TEXT, file_size INTEGER, mime TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_messages_a ON messages(assignment_id, id);
  CREATE TABLE IF NOT EXISTS reads (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    last_id INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, assignment_id)
  );`);

  // Ruxsat etilgan fayl turlari (xavfsizlik uchun bajariladigan fayllar yo'q)
  const EXT = ['.mp4', '.webm', '.mov', '.m4v', '.ogg', '.mkv', '.mp3', '.m4a', '.wav', '.oga', '.opus', '.aac',
    '.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt', '.odt', '.zip'];
  const upload = multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => cb(null, CHAT_DIR),
      filename: (req, file, cb) => cb(null, Date.now() + '-' + crypto.randomBytes(8).toString('hex') + (path.extname(file.originalname).toLowerCase() || '.bin'))
    }),
    limits: { fileSize: MAX, files: 1 },
    fileFilter: (req, file, cb) => EXT.includes(path.extname(file.originalname).toLowerCase()) ? cb(null, true) : cb(new Error('bad_file_type'))
  });
  const handleUpload = (req, res, next) => upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'file_too_large' });
    res.status(400).json({ error: err.message || 'upload_error' });
  });
  const rm = (f) => { if (f) fs.rm(path.join(CHAT_DIR, path.basename(f)), { force: true }, () => {}); };

  const linked = (teacherId, studentId) => !!db.prepare("SELECT 1 FROM links WHERE observer_id = ? AND student_id = ? AND status = 'approved'").get(teacherId, studentId);
  const getA = (id, user) => {
    const a = db.prepare('SELECT * FROM assignments WHERE id = ?').get(id);
    if (!a || !user) return null;
    if (a.teacher_id !== user.id && a.student_id !== user.id) return null;
    return a;
  };
  const sysMsg = (aid, uid, body) => db.prepare("INSERT INTO messages (assignment_id, sender_id, kind, body) VALUES (?, ?, 'system', ?)").run(aid, uid, body);
  const touch = (aid) => db.prepare("UPDATE assignments SET updated_at = datetime('now') WHERE id = ?").run(aid);

  function listFor(user) {
    const col = user.role === 'teacher' ? 'a.teacher_id' : 'a.student_id';
    return db.prepare(`SELECT a.*, t.name teacher_name, s.name student_name,
        (SELECT COUNT(*) FROM messages m WHERE m.assignment_id = a.id AND m.sender_id != ? AND m.id > COALESCE((SELECT last_id FROM reads r WHERE r.user_id = ? AND r.assignment_id = a.id), 0)) unread,
        (SELECT MAX(id) FROM messages m WHERE m.assignment_id = a.id) last_msg
      FROM assignments a JOIN users t ON t.id = a.teacher_id JOIN users s ON s.id = a.student_id
      WHERE ${col} = ? ORDER BY a.updated_at DESC`).all(user.id, user.id, user.id);
  }

  // Vazifalar ro'yxati (o'qituvchi: bergan, o'quvchi: olgan)
  app.get('/api/assignments', requireUser, (req, res) => {
    if (!['teacher', 'student'].includes(req.user.role)) return res.status(403).json({ error: 'forbidden' });
    res.json(listFor(req.user));
  });

  app.get('/api/assignments/unread', requireUser, (req, res) => {
    if (!['teacher', 'student'].includes(req.user.role)) return res.json({ unread: 0 });
    res.json({ unread: listFor(req.user).reduce((a, x) => a + x.unread, 0) });
  });

  // O'qituvchi bir yoki bir nechta o'quvchiga vazifa beradi
  app.post('/api/assignments', requireUser, (req, res) => {
    if (req.user.role !== 'teacher') return res.status(403).json({ error: 'forbidden' });
    const title = str(req.body.title, 200), description = str(req.body.description, 10000);
    const due = /^\d{4}-\d{2}-\d{2}$/.test(req.body.due_date || '') ? req.body.due_date : null;
    const ids = (Array.isArray(req.body.student_ids) ? req.body.student_ids : [req.body.student_ids]).map(intOrNull).filter(Boolean);
    if (title.length < 2) return res.status(400).json({ error: 'fields_required' });
    if (!ids.length) return res.status(400).json({ error: 'choose_student' });
    if (ids.some(sid => !linked(req.user.id, sid))) return res.status(403).json({ error: 'forbidden' });
    const created = [];
    const tx = db.transaction(() => {
      for (const sid of [...new Set(ids)]) {
        const info = db.prepare('INSERT INTO assignments (teacher_id, student_id, title, description, due_date) VALUES (?, ?, ?, ?, ?)').run(req.user.id, sid, title, description, due);
        if (description) db.prepare("INSERT INTO messages (assignment_id, sender_id, kind, body) VALUES (?, ?, 'text', ?)").run(info.lastInsertRowid, req.user.id, description);
        created.push(info.lastInsertRowid);
      }
    });
    tx();
    res.json({ ids: created });
  });

  app.get('/api/assignments/:id', requireUser, (req, res) => {
    const a = getA(req.params.id, req.user);
    if (!a) return res.status(404).json({ error: 'not_found' });
    const t = db.prepare('SELECT id, name FROM users WHERE id = ?').get(a.teacher_id);
    const s = db.prepare('SELECT id, name FROM users WHERE id = ?').get(a.student_id);
    res.json({ ...a, teacher: t, student: s, me: req.user.id });
  });

  // Xabarlar: ?after=ID — faqat yangilari (har 4 soniyada so'raladi)
  app.get('/api/assignments/:id/messages', requireUser, (req, res) => {
    const a = getA(req.params.id, req.user);
    if (!a) return res.status(404).json({ error: 'not_found' });
    const after = intOrNull(req.query.after) || 0;
    const rows = db.prepare(`SELECT m.id, m.sender_id, m.kind, m.body, m.file_name, m.file_size, m.mime, m.created_at, (m.file IS NOT NULL) has_file, u.name sender
      FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.assignment_id = ? AND m.id > ? ORDER BY m.id LIMIT 500`).all(a.id, after);
    const last = rows.length ? rows[rows.length - 1].id : null;
    if (last) db.prepare(`INSERT INTO reads (user_id, assignment_id, last_id) VALUES (?, ?, ?)
      ON CONFLICT(user_id, assignment_id) DO UPDATE SET last_id = MAX(last_id, excluded.last_id)`).run(req.user.id, a.id, last);
    res.json({ messages: rows, status: a.status, grade: a.grade });
  });

  app.post('/api/assignments/:id/messages', requireUser, handleUpload, (req, res) => {
    const a = getA(req.params.id, req.user);
    if (!a) { if (req.file) rm(req.file.filename); return res.status(404).json({ error: 'not_found' }); }
    const body = str(req.body.body, 10000);
    let kind = 'text';
    if (req.file) {
      const k = req.body.kind;
      kind = k === 'audio' || k === 'videonote' ? k : 'file';
    } else if (!body) return res.status(400).json({ error: 'empty_message' });
    const name = req.file ? String(req.file.originalname).slice(0, 200) : null;
    const info = db.prepare('INSERT INTO messages (assignment_id, sender_id, kind, body, file, file_name, file_size, mime) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(a.id, req.user.id, kind, body || null, req.file ? req.file.filename : null, name, req.file ? req.file.size : null, req.file ? String(req.file.mimetype).slice(0, 100) : null);
    touch(a.id);
    res.json({ id: info.lastInsertRowid });
  });

  // Fayllar faqat suhbat ishtirokchilariga (Range so'rovlari bilan — video/audio aylantirish ishlaydi)
  app.get('/api/messages/:id/file', requireUser, (req, res) => {
    const m = db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id);
    if (!m || !m.file) return res.status(404).end();
    if (!getA(m.assignment_id, req.user)) return res.status(403).end();
    const p = path.join(CHAT_DIR, path.basename(m.file));
    if (req.query.download) res.attachment(m.file_name || 'file');
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; media-src 'self'; img-src 'self'");
    res.sendFile(p, { headers: { 'Cache-Control': 'private, max-age=86400' } }, (err) => { if (err && !res.headersSent) res.status(404).end(); });
  });

  // Holat: o'quvchi "topshirdim", o'qituvchi "qabul qilindi" / "qayta ishlash"
  app.post('/api/assignments/:id/status', requireUser, (req, res) => {
    const a = getA(req.params.id, req.user);
    if (!a) return res.status(404).json({ error: 'not_found' });
    const st = req.body.status;
    const isT = a.teacher_id === req.user.id;
    if (!isT && st !== 'submitted') return res.status(403).json({ error: 'forbidden' });
    if (isT && !['accepted', 'returned', 'open'].includes(st)) return res.status(400).json({ error: 'bad_request' });
    let grade = a.grade;
    if (isT && st === 'accepted' && req.body.grade !== undefined && req.body.grade !== '') {
      const g = intOrNull(req.body.grade); if (g == null || g < 0 || g > 100) return res.status(400).json({ error: 'bad_grade' }); grade = g;
    }
    db.prepare("UPDATE assignments SET status = ?, grade = ?, updated_at = datetime('now') WHERE id = ?").run(st, grade, a.id);
    sysMsg(a.id, req.user.id, 'status:' + st + (st === 'accepted' && grade != null ? ':' + grade : ''));
    res.json({ ok: true });
  });

  app.delete('/api/assignments/:id', requireUser, (req, res) => {
    const a = getA(req.params.id, req.user);
    if (!a || a.teacher_id !== req.user.id) return res.status(403).json({ error: 'forbidden' });
    for (const m of db.prepare('SELECT file FROM messages WHERE assignment_id = ? AND file IS NOT NULL').all(a.id)) rm(m.file);
    db.prepare('DELETE FROM assignments WHERE id = ?').run(a.id);
    res.json({ ok: true });
  });

  // Admin: umumiy nazorat (fayl mazmunini emas, faqat statistikani ko'radi)
  app.get('/api/admin/assignments', requireAdmin, (req, res) => {
    res.json(db.prepare(`SELECT a.id, a.title, a.status, a.grade, a.due_date, a.created_at, t.name teacher, s.name student,
      (SELECT COUNT(*) FROM messages m WHERE m.assignment_id = a.id AND m.kind != 'system') messages,
      (SELECT COALESCE(SUM(file_size),0) FROM messages m WHERE m.assignment_id = a.id) bytes
      FROM assignments a JOIN users t ON t.id = a.teacher_id JOIN users s ON s.id = a.student_id ORDER BY a.updated_at DESC`).all());
  });

  // Bog'lanish o'chirilsa ham avvalgi vazifalar saqlanadi; foydalanuvchi o'chirilsa — fayllar ham o'chadi
  return { cleanupUserFiles: (uid) => {
    for (const m of db.prepare('SELECT m.file FROM messages m JOIN assignments a ON a.id = m.assignment_id WHERE (a.teacher_id = ? OR a.student_id = ?) AND m.file IS NOT NULL').all(uid, uid)) rm(m.file);
  } };
};
