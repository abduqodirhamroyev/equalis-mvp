// Equalis — inklyuziv ta'lim platformasi (MVP)
// Node.js + Express + SQLite (better-sqlite3)
'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
const { sniff } = require('./filecheck');

// ---------------------------------------------------------------------------
// Sozlamalar
// ---------------------------------------------------------------------------
const PORT = process.env.PORT || 3000;
// Railway Volume ulangan bo'lsa, u avtomatik ishlatiladi (qayta deploy'da ma'lumot o'chmaydi)
const DATA_DIR = path.resolve(process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const ADMIN_LOGIN = (process.env.ADMIN_LOGIN || '').trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

const MB = 1024 * 1024;
const LIMITS = {
  video: 500 * MB,     // videodarslar: 500 MB gacha
  material: 100 * MB,  // o'quv qo'llanmalar
  image: 10 * MB,      // muqova rasmlari
  game: 50 * MB        // HTML o'yin fayli
};

for (const sub of ['videos', 'materials', 'covers', 'games', 'tmp']) {
  fs.mkdirSync(path.join(UPLOAD_DIR, sub), { recursive: true });
}

// ---------------------------------------------------------------------------
// Ma'lumotlar bazasi
// ---------------------------------------------------------------------------
const db = new Database(path.join(DATA_DIR, 'equalis.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  blocked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS admin (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  login TEXT NOT NULL,
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK (category IN ('school','it')),
  grade INTEGER,
  subject TEXT,
  title_uz TEXT NOT NULL, title_ru TEXT, title_en TEXT,
  desc_uz TEXT, desc_ru TEXT, desc_en TEXT,
  cover TEXT,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS lessons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title_uz TEXT NOT NULL, title_ru TEXT, title_en TEXT,
  desc_uz TEXT, desc_ru TEXT, desc_en TEXT,
  video TEXT NOT NULL,
  video_size INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_uz TEXT NOT NULL, title_ru TEXT, title_en TEXT,
  desc_uz TEXT, desc_ru TEXT, desc_en TEXT,
  grade INTEGER,
  subject TEXT,
  file TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  file_type TEXT NOT NULL,
  downloads INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_uz TEXT NOT NULL, title_ru TEXT, title_en TEXT,
  desc_uz TEXT, desc_ru TEXT, desc_en TEXT,
  url TEXT,
  file TEXT,
  cover TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  segments TEXT NOT NULL,
  percent INTEGER NOT NULL DEFAULT 0,
  last_position REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, lesson_id)
);
`);

// Admin hisobini yaratish / yangilash (parol bazada faqat hash ko'rinishida saqlanadi)
(function ensureAdmin() {
  // Login va parol faqat muhit o'zgaruvchilaridan olinadi; kodda standart parol yo'q
  const row = db.prepare('SELECT * FROM admin WHERE id = 1').get();
  if (!ADMIN_LOGIN || !ADMIN_PASSWORD) {
    if (!row) console.warn("DIQQAT: admin yaratilmadi. ADMIN_LOGIN va ADMIN_PASSWORD o'zgaruvchilarini kiriting.");
    return;
  }
  if (ADMIN_PASSWORD.length < 8) { console.warn("DIQQAT: ADMIN_PASSWORD kamida 8 belgi bo'lsin. Admin yangilanmadi."); return; }
  if (!row) db.prepare('INSERT INTO admin (id, login, password_hash) VALUES (1, ?, ?)').run(ADMIN_LOGIN, bcrypt.hashSync(ADMIN_PASSWORD, 10));
  else if (row.login !== ADMIN_LOGIN || !bcrypt.compareSync(ADMIN_PASSWORD, row.password_hash)) {
    db.prepare('UPDATE admin SET login = ?, password_hash = ? WHERE id = 1').run(ADMIN_LOGIN, bcrypt.hashSync(ADMIN_PASSWORD, 10));
    db.prepare('DELETE FROM sessions WHERE is_admin = 1').run();
  }
})();

// Eski bazalar uchun migratsiya: YouTube darslari ustuni
if (!db.prepare("SELECT 1 FROM pragma_table_info('lessons') WHERE name = 'youtube_id'").get()) {
  db.exec('ALTER TABLE lessons ADD COLUMN youtube_id TEXT');
}

// YouTube havolasidan video ID ni ajratib olish (watch, youtu.be, shorts, embed, live)
function youtubeId(input) {
  const s = String(input || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  let u;
  try { u = new URL(s); } catch (e) { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (['youtube.com', 'youtube-nocookie.com', 'music.youtube.com'].includes(host)) {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/);
      if (m) id = m[1];
    }
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

let portalApi = null;
let tasksApi = null;
let learningApi = null;
const SEGMENTS = 100; // video 100 ta bo'lakka bo'linadi — har bir bo'lak 1%

// ---------------------------------------------------------------------------
// Yordamchi funksiyalar
// ---------------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Railway proksisi ortida haqiqiy IP va HTTPS aniqlanadi
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use((req, res, next) => { if (!req.body) req.body = {}; next(); });

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// CSRF himoyasi: o'zgartiruvchi so'rovlar faqat shu saytning o'zidan qabul qilinadi
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const site = req.get('sec-fetch-site'), origin = req.get('origin');
  let bad = !!site && site !== 'same-origin' && site !== 'none';
  if (origin) { try { bad = bad || ![req.get('host'), req.get('x-forwarded-host')].includes(new URL(origin).host); } catch (e) { bad = true; } }
  return bad ? res.status(403).json({ error: 'csrf' }) : next();
});

function newToken() { return crypto.randomBytes(32).toString('hex'); }

function setSession(res, token) {
  res.cookie('eq_session', token, {
    httpOnly: true, sameSite: 'lax', maxAge: 30 * 24 * 3600 * 1000,
    secure: res.req.secure
  });
}

app.use((req, res, next) => {
  const token = req.cookies.eq_session;
  req.user = null; req.isAdmin = false;
  if (token) {
    const s = db.prepare('SELECT * FROM sessions WHERE token = ? AND created_at > datetime(\'now\',\'-30 days\')').get(token);
    if (s) {
      if (s.is_admin) req.isAdmin = true;
      else if (s.user_id) {
        const u = db.prepare('SELECT id, name, email, role, blocked, approved, needs, created_at FROM users WHERE id = ?').get(s.user_id);
        if (u && !u.blocked) { u.needs = JSON.parse(u.needs || '[]'); req.user = u; }
      }
    }
  }
  next();
});

const requireUser = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'auth_required' });
const requireAdmin = (req, res, next) => req.isAdmin ? next() : res.status(401).json({ error: 'admin_required' });

const str = (v, max = 5000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const intOrNull = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; };

function i18nFields(body) {
  return {
    title_uz: str(body.title_uz, 300), title_ru: str(body.title_ru, 300), title_en: str(body.title_en, 300),
    desc_uz: str(body.desc_uz), desc_ru: str(body.desc_ru), desc_en: str(body.desc_en)
  };
}

function removeUpload(rel) {
  if (!rel) return;
  const p = path.join(UPLOAD_DIR, rel);
  if (p.startsWith(UPLOAD_DIR)) fs.rm(p, { force: true }, () => {});
}

function percentOf(segments) {
  let c = 0;
  for (const ch of segments) if (ch === '1') c++;
  return Math.round((c / SEGMENTS) * 100);
}

// Login urinishlarini cheklash (oddiy, xotirada)
const attempts = new Map();
const recent = (key) => (attempts.get(key) || []).filter(t => Date.now() - t < 15 * 60 * 1000);
const tooMany = (key) => recent(key).length >= 10;
// Faqat muvaffaqiyatsiz urinish yoziladi
function rateLimited(key) { const a = recent(key); a.push(Date.now()); attempts.set(key, a); return a.length > 10; }
setInterval(() => { for (const k of attempts.keys()) if (!recent(k).length) attempts.delete(k); }, 10 * 60 * 1000).unref();

// ---------------------------------------------------------------------------
// Fayl yuklash (multer)
// ---------------------------------------------------------------------------
function makeUploader(sub, maxSize, allowedExt) {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(UPLOAD_DIR, sub)),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, Date.now() + '-' + crypto.randomBytes(6).toString('hex') + ext);
    }
  });
  return multer({
    storage,
    limits: { fileSize: maxSize, files: 2 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (file.fieldname === 'cover') {
        return ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? cb(null, true) : cb(new Error('bad_image_type'));
      }
      allowedExt.includes(ext) ? cb(null, true) : cb(new Error('bad_file_type'));
    }
  });
}

// Muqova rasmi har doim "covers" papkasiga ko'chiriladi
function moveCover(file) {
  if (!file) return null;
  const dest = path.join(UPLOAD_DIR, 'covers', path.basename(file.path));
  if (file.path !== dest) fs.renameSync(file.path, dest);
  if (file.size > LIMITS.image) { fs.rmSync(dest, { force: true }); throw new Error('image_too_large'); }
  return 'covers/' + path.basename(dest);
}

const uploadVideo = makeUploader('videos', LIMITS.video, ['.mp4', '.webm']);
const uploadMaterial = makeUploader('materials', LIMITS.material, ['.pdf', '.doc', '.docx']);
const uploadGame = makeUploader('games', LIMITS.game, ['.html', '.htm']);
const uploadCover = makeUploader('covers', LIMITS.image, []);

function handleUpload(mw) {
  return (req, res, next) => mw(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'file_too_large' });
    return res.status(400).json({ error: err.message || 'upload_error' });
  });
}

// ---------------------------------------------------------------------------
// Autentifikatsiya (o'quvchilar)
// ---------------------------------------------------------------------------
app.post('/api/auth/register', (req, res) => {
  const name = str(req.body.name, 120);
  const email = str(req.body.email, 200).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (name.length < 2) return res.status(400).json({ error: 'name_required' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'email_invalid' });
  if (password.length < 8) return res.status(400).json({ error: 'password_short' });
  // Voyaga yetmagan o'quvchi uchun ota-ona yoki vasiy roziligi qayd etiladi
  const minor = req.body.minor === true || req.body.minor === 'on';
  const guardian = str(req.body.guardian_name, 120);
  if (req.body.role !== 'teacher' && minor && (guardian.length < 2 || !req.body.guardian_consent)) return res.status(400).json({ error: 'guardian_required' });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return res.status(409).json({ error: 'email_taken' });
  const role = ['student', 'teacher'].includes(req.body.role) ? req.body.role : 'student';
  const childEmail = role === 'teacher' ? str(req.body.student_email, 200).toLowerCase() : '';
  if (childEmail) {
    if (childEmail === email) return res.status(400).json({ error: 'not_student' });
    const s = db.prepare('SELECT role FROM users WHERE email = ?').get(childEmail);
    if (!s) return res.status(404).json({ error: 'student_not_found' });
    if (s.role !== 'student') return res.status(400).json({ error: 'not_student' });
  }
  const info = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(name, email, bcrypt.hashSync(password, 10), role);
  if (role === 'student' && minor) db.prepare("UPDATE users SET guardian_name = ?, guardian_consent_at = datetime('now') WHERE id = ?").run(guardian, info.lastInsertRowid);
  let link = null;
  if (childEmail) link = portalApi.createLink(info.lastInsertRowid, childEmail);
  const token = newToken();
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, info.lastInsertRowid);
  setSession(res, token);
  res.json({ ok: true, role, link });
});

app.post('/api/auth/login', (req, res) => {
  const email = str(req.body.email, 200).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (tooMany('u:' + req.ip + email)) return res.status(429).json({ error: 'too_many_attempts' });
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!u || !bcrypt.compareSync(password, u.password_hash)) rateLimited('u:' + req.ip + email);
  if (!u || !bcrypt.compareSync(password, u.password_hash)) return res.status(401).json({ error: 'invalid_credentials' });
  if (u.blocked) return res.status(403).json({ error: 'blocked' });
  // Har bir portal o'z hisob turiga ega: noto'g'ri tabdan kirilsa, ogohlantiramiz
  if (['student', 'teacher'].includes(req.body.role) && req.body.role !== u.role) return res.status(409).json({ error: 'wrong_role', role: u.role });
  const token = newToken();
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, u.id);
  setSession(res, token);
  res.json({ ok: true, role: u.role });
});

app.post('/api/auth/logout', (req, res) => {
  if (req.cookies.eq_session) db.prepare('DELETE FROM sessions WHERE token = ?').run(req.cookies.eq_session);
  res.clearCookie('eq_session');
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => res.json({ user: req.user, isAdmin: req.isAdmin }));

// ---------------------------------------------------------------------------
// Ommaviy API
// ---------------------------------------------------------------------------
app.get('/api/stats', (req, res) => {
  res.json({
    courses: db.prepare('SELECT COUNT(*) c FROM courses WHERE published = 1').get().c,
    lessons: db.prepare('SELECT COUNT(*) c FROM live_lessons l JOIN courses c ON c.id = l.course_id WHERE c.published = 1').get().c,
    materials: db.prepare('SELECT COUNT(*) c FROM materials').get().c,
    games: db.prepare('SELECT COUNT(*) c FROM games').get().c
  });
});

// Bosh sahifa lavhasi: o'z darsimizdan kesilgan qisqa video (admin yuklaydi). Yo'q bo'lsa, namuna YouTube darsi chiqadi
const HERO = { title: 'Tabiatshunoslik faniga kirish', from: 36 };
const heroFile = () => ['hero.mp4', 'hero.webm'].find(f => fs.existsSync(path.join(UPLOAD_DIR, f)));
const ownHero = () => heroFile() && db.prepare(`SELECT l.*, c.grade, c.subject, q.id qid, q.at_sec, q.text, q.options, q.correct FROM live_lessons l
  JOIN courses c ON c.id = l.course_id AND c.published = 1 JOIN lesson_questions q ON q.lesson_id = l.id AND q.kind = 'video'
  WHERE l.title_uz = ? AND l.video <> '' ORDER BY l.id, q.at_sec LIMIT 1`).get(HERO.title);
app.put('/api/admin/hero', requireAdmin, express.raw({ type: ['video/mp4', 'video/webm'], limit: '15mb' }), (req, res) => {
  const b = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const ext = b.slice(4, 8).toString('latin1') === 'ftyp' ? 'mp4' : b.length > 4 && b.readUInt32BE(0) === 0x1A45DFA3 ? 'webm' : null;
  if (!ext) return res.status(400).json({ error: 'bad_file_type' });
  for (const f of ['hero.mp4', 'hero.webm']) fs.rmSync(path.join(UPLOAD_DIR, f), { force: true });
  fs.writeFileSync(path.join(UPLOAD_DIR, 'hero.' + ext), b); res.json({ ok: true, size: b.length });
});
app.delete('/api/admin/hero', requireAdmin, (req, res) => { for (const f of ['hero.mp4', 'hero.webm']) fs.rmSync(path.join(UPLOAD_DIR, f), { force: true }); res.json({ ok: true }); });
app.get('/api/home/video', (req, res) => { const f = heroFile(); if (!f) return res.status(404).end(); res.sendFile(f, { root: UPLOAD_DIR, dotfiles: 'allow', maxAge: '1h' }, (e) => { if (e && !res.headersSent) res.status(404).end(); }); });

// Bosh sahifa: namuna dars, undagi birinchi savol (javobsiz) va darsi bor kurslar
const featured = () => ownHero() || db.prepare(`SELECT l.*, c.grade, c.subject, q.id qid, q.at_sec, q.text, q.options, q.correct FROM live_lessons l
  JOIN courses c ON c.id = l.course_id AND c.published = 1 JOIN lesson_questions q ON q.lesson_id = l.id AND q.kind = 'video'
  WHERE l.youtube_id IS NOT NULL AND l.youtube_id <> '' ORDER BY l.id, q.at_sec LIMIT 1`).get();
app.get('/api/home', (req, res) => {
  const n = (sql) => db.prepare(sql).get().c;
  const f = featured();
  res.json({
    lesson: f ? { id: f.id, title_uz: f.title_uz, title_ru: f.title_ru, title_en: f.title_en, desc_uz: f.desc_uz, youtube_id: f.youtube_id, ...(f.title_uz === HERO.title && heroFile() ? { clip: '/api/home/video?v=' + Math.round(fs.statSync(path.join(UPLOAD_DIR, heroFile())).mtimeMs), clip_from: HERO.from } : {}), duration: f.duration, grade: f.grade, subject: f.subject,
      question: { at_sec: f.at_sec, text: f.text, options: JSON.parse(f.options) },
      marks: db.prepare("SELECT at_sec FROM lesson_questions WHERE lesson_id = ? AND kind = 'video' ORDER BY at_sec").all(f.id).map(x => x.at_sec),
      tests: db.prepare("SELECT COUNT(*) c FROM lesson_questions WHERE lesson_id = ? AND kind = 'test'").get(f.id).c } : null,
    courses: db.prepare(`SELECT id, category, grade, subject, title_uz, title_ru, title_en, cover, (SELECT COUNT(*) FROM live_lessons l WHERE l.course_id = courses.id) lessons
      FROM courses WHERE published = 1 ORDER BY category DESC, grade, id`).all().filter(c => c.lessons),
    games: db.prepare('SELECT id, title_uz, title_ru, title_en, url, cover FROM games ORDER BY id LIMIT 4').all(),
    games_total: n('SELECT COUNT(*) c FROM games'), materials: n("SELECT COUNT(*) c FROM materials WHERE audience IN ('all','students')"),
    vacancies: n('SELECT COUNT(*) c FROM vacancies WHERE published = 1')
  });
});
// Faqat namuna savol tekshiriladi, natija saqlanmaydi
app.post('/api/home/answer', (req, res) => { const f = featured(); f ? res.json({ correct: Number(req.body.choice) === f.correct }) : res.status(404).json({ error: 'not_found' }); });

function courseProgress(userId, courseId) {
  const total = db.prepare('SELECT COUNT(*) c FROM live_lessons WHERE course_id = ?').get(courseId).c;
  if (!userId || !total) return { total, percent: 0, completed: 0 };
  const rows = db.prepare(`SELECT p.percent FROM progress p JOIN live_lessons l ON l.id = p.lesson_id
                           WHERE p.user_id = ? AND l.course_id = ?`).all(userId, courseId);
  const sum = rows.reduce((a, r) => a + r.percent, 0);
  return { total, percent: Math.round(sum / total), completed: rows.filter(r => r.percent >= 90).length };
}

app.get('/api/courses', (req, res) => {
  const where = ['published = 1']; const params = [];
  if (['school', 'it'].includes(req.query.category)) { where.push('category = ?'); params.push(req.query.category); }
  const grade = intOrNull(req.query.grade);
  if (grade) { where.push('grade = ?'); params.push(grade); }
  const rows = db.prepare(`SELECT * FROM courses WHERE ${where.join(' AND ')} ORDER BY grade, created_at DESC`).all(...params);
  res.json(rows.map(c => ({ ...c, progress: courseProgress(req.user && req.user.id, c.id) })));
});

app.get('/api/grades', (req, res) => {
  const rows = db.prepare(`SELECT grade, COUNT(*) c FROM courses WHERE category = 'school' AND published = 1 AND grade IS NOT NULL AND EXISTS (SELECT 1 FROM live_lessons l WHERE l.course_id = courses.id) GROUP BY grade`).all();
  res.json(rows);
});

app.get('/api/courses/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM courses WHERE id = ? AND published = 1').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'not_found' });
  const lessons = db.prepare('SELECT id, course_id, title_uz, title_ru, title_en, desc_uz, desc_ru, desc_en, chapter, video_size, youtube_id, position FROM live_lessons WHERE course_id = ? ORDER BY (SELECT MIN(x.position) FROM live_lessons x WHERE x.course_id = live_lessons.course_id AND x.chapter = live_lessons.chapter), chapter, position, id').all(c.id);
  const prog = req.user ? db.prepare('SELECT lesson_id, percent, last_position FROM progress WHERE user_id = ?').all(req.user.id) : [];
  const map = Object.fromEntries(prog.map(p => [p.lesson_id, p]));
  res.json({
    ...c,
    progress: courseProgress(req.user && req.user.id, c.id),
    lessons: lessons.map(l => ({ ...l, percent: map[l.id] ? map[l.id].percent : 0, last_position: map[l.id] ? map[l.id].last_position : 0 }))
  });
});

app.get('/api/lessons/:id', (req, res) => {
  const l = learningApi.lessonView(req, req.params.id);
  l ? res.json(l) : res.status(404).json({ error: 'not_found' });
});

app.get('/api/me/progress', requireUser, (req, res) => {
  const courseIds = db.prepare(`SELECT DISTINCT l.course_id id FROM progress p JOIN lessons l ON l.id = p.lesson_id WHERE p.user_id = ?`).all(req.user.id);
  const courses = courseIds.map(({ id }) => {
    const c = db.prepare('SELECT * FROM courses WHERE id = ?').get(id);
    return c ? { ...c, progress: courseProgress(req.user.id, id) } : null;
  }).filter(Boolean);
  res.json({ courses });
});

app.get('/api/materials', (req, res) => {
  const where = []; const params = [];
  const grade = intOrNull(req.query.grade);
  if (grade) { where.push('grade = ?'); params.push(grade); }
  if (req.query.type && ['pdf', 'doc', 'docx'].includes(req.query.type)) { where.push('file_type = ?'); params.push(req.query.type); }
  where.push("audience IN ('all','students')");
  const sql = 'SELECT * FROM materials' + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/materials/:id/download', (req, res) => {
  if (!req.user && !req.isAdmin) return res.redirect('/#/login');
  const m = db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.id);
  if (!m || (m.audience === 'teachers' && !req.isAdmin && req.user.role !== 'teacher')) return res.status(404).send('Not found');
  db.prepare('UPDATE materials SET downloads = downloads + 1 WHERE id = ?').run(m.id);
  res.download(m.file, m.file_name, { root: UPLOAD_DIR, dotfiles: 'allow' }, (e) => { if (e && !res.headersSent) res.status(404).end(); });
});

app.get('/api/games', (req, res) => {
  res.json(db.prepare('SELECT * FROM games ORDER BY created_at DESC').all()
    .map(g => ({ ...g, play_url: g.file ? '/media/' + g.file : g.url })));
});
app.get('/api/games/:id', (req, res) => {
  const g = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
  if (!g) return res.status(404).json({ error: 'not_found' });
  res.json({ ...g, play_url: g.file ? '/media/' + g.file : g.url });
});

// ---------------------------------------------------------------------------
// Admin API
// ---------------------------------------------------------------------------
app.post('/api/admin/login', (req, res) => {
  if (tooMany('a:' + req.ip)) return res.status(429).json({ error: 'too_many_attempts' });
  const a = db.prepare('SELECT * FROM admin WHERE id = 1').get();
  const login = str(req.body.login, 100);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!a || login !== a.login || !bcrypt.compareSync(password, a.password_hash)) {
    rateLimited('a:' + req.ip);
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  const token = newToken();
  db.prepare('INSERT INTO sessions (token, is_admin) VALUES (?, 1)').run(token);
  setSession(res, token);
  res.json({ ok: true });
});

app.post('/api/admin/password', requireAdmin, (req, res) => {
  const a = db.prepare('SELECT * FROM admin WHERE id = 1').get();
  const { current, next } = req.body;
  if (typeof current !== 'string' || !bcrypt.compareSync(current, a.password_hash)) return res.status(401).json({ error: 'invalid_credentials' });
  if (typeof next !== 'string' || next.length < 8) return res.status(400).json({ error: 'password_short' });
  db.prepare('UPDATE admin SET password_hash = ? WHERE id = 1').run(bcrypt.hashSync(next, 10));
  db.prepare('DELETE FROM sessions WHERE is_admin = 1 AND token != ?').run(req.cookies.eq_session);
  res.json({ ok: true });
});

function dirSize(dir) {
  let total = 0;
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    total += f.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const one = (sql) => db.prepare(sql).get().c;
  res.json({
    users: one('SELECT COUNT(*) c FROM users'),
    active_learners: one('SELECT COUNT(DISTINCT user_id) c FROM progress'),
    courses: one('SELECT COUNT(*) c FROM courses'),
    lessons: one('SELECT COUNT(*) c FROM lessons'),
    materials: one('SELECT COUNT(*) c FROM materials'),
    games: one('SELECT COUNT(*) c FROM games'),
    students: one("SELECT COUNT(*) c FROM users WHERE role = 'student'"),
    teachers: one("SELECT COUNT(*) c FROM users WHERE role = 'teacher'"),
    vacancies: one('SELECT COUNT(*) c FROM vacancies'),
    applications_new: one("SELECT COUNT(*) c FROM applications WHERE status = 'new'"),
    certificates: one('SELECT COUNT(*) c FROM certificates'),
    notes_new: one("SELECT COUNT(*) c FROM notes WHERE status = 'new'"),
    assignments: one('SELECT COUNT(*) c FROM assignments'),
    downloads: db.prepare('SELECT COALESCE(SUM(downloads),0) c FROM materials').get().c,
    avg_progress: db.prepare('SELECT COALESCE(ROUND(AVG(percent)),0) c FROM progress').get().c,
    storage_bytes: dirSize(UPLOAD_DIR),
    recent_users: db.prepare('SELECT id, name, email, role, created_at FROM users ORDER BY id DESC LIMIT 5').all()
  });
});

// --- Kurslar
app.get('/api/admin/courses', requireAdmin, (req, res) => {
  res.json(db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) lesson_count
                       FROM courses c ORDER BY c.category, c.grade, c.created_at DESC`).all());
});

app.post('/api/admin/courses', requireAdmin, handleUpload(uploadCover.single('cover')), (req, res) => {
  const f = i18nFields(req.body);
  const category = req.body.category === 'it' ? 'it' : 'school';
  const grade = category === 'school' ? intOrNull(req.body.grade) : null;
  if (!f.title_uz) { if (req.file) removeUpload('covers/' + req.file.filename); return res.status(400).json({ error: 'title_required' }); }
  if (category === 'school' && !(grade >= 1 && grade <= 11)) { if (req.file) removeUpload('covers/' + req.file.filename); return res.status(400).json({ error: 'grade_required' }); }
  let cover = null;
  try { cover = moveCover(req.file); } catch (e) { return res.status(400).json({ error: e.message }); }
  const info = db.prepare(`INSERT INTO courses (category, grade, subject, title_uz, title_ru, title_en, desc_uz, desc_ru, desc_en, cover, published)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(category, grade, str(req.body.subject, 100), f.title_uz, f.title_ru, f.title_en, f.desc_uz, f.desc_ru, f.desc_en, cover, req.body.published === '0' ? 0 : 1);
  res.json({ id: info.lastInsertRowid });
});

app.put('/api/admin/courses/:id', requireAdmin, handleUpload(uploadCover.single('cover')), (req, res) => {
  const c = db.prepare('SELECT * FROM courses WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'not_found' });
  const f = i18nFields(req.body);
  if (!f.title_uz) return res.status(400).json({ error: 'title_required' });
  const category = req.body.category === 'it' ? 'it' : 'school';
  const grade = category === 'school' ? intOrNull(req.body.grade) : null;
  if (category === 'school' && !(grade >= 1 && grade <= 11)) return res.status(400).json({ error: 'grade_required' });
  let cover = c.cover;
  if (req.file) {
    try { cover = moveCover(req.file); } catch (e) { return res.status(400).json({ error: e.message }); }
    removeUpload(c.cover);
  }
  db.prepare(`UPDATE courses SET category=?, grade=?, subject=?, title_uz=?, title_ru=?, title_en=?, desc_uz=?, desc_ru=?, desc_en=?, cover=?, published=? WHERE id=?`)
    .run(category, grade, str(req.body.subject, 100), f.title_uz, f.title_ru, f.title_en, f.desc_uz, f.desc_ru, f.desc_en, cover, req.body.published === '0' ? 0 : 1, c.id);
  res.json({ ok: true });
});

app.delete('/api/admin/courses/:id', requireAdmin, (req, res) => {
  const c = db.prepare('SELECT * FROM courses WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'not_found' });
  for (const l of db.prepare('SELECT * FROM lessons WHERE course_id = ?').all(c.id)) learningApi.deleteLesson(l);
  removeUpload(c.cover);
  db.prepare('DELETE FROM courses WHERE id = ?').run(c.id);
  res.json({ ok: true });
});

// --- Videodarslar (150 MB gacha)
app.get('/api/admin/courses/:id/lessons', requireAdmin, (req, res) => {
  res.json(db.prepare('SELECT * FROM lessons WHERE course_id = ? ORDER BY position, id').all(req.params.id));
});

// Dars manbai: yuklangan video fayl YOKI YouTube havolasi
app.post('/api/admin/courses/:id/lessons', requireAdmin, handleUpload(uploadVideo.single('video')), (req, res) => {
  const cleanup = () => { if (req.file) removeUpload('videos/' + req.file.filename); };
  const c = db.prepare('SELECT * FROM courses WHERE id = ?').get(req.params.id);
  if (!c) { cleanup(); return res.status(404).json({ error: 'not_found' }); }
  const f = i18nFields(req.body);
  if (!f.title_uz) { cleanup(); return res.status(400).json({ error: 'title_required' }); }
  const ytRaw = str(req.body.youtube_url, 500);
  const ytId = ytRaw ? youtubeId(ytRaw) : null;
  if (ytRaw && !ytId) { cleanup(); return res.status(400).json({ error: 'bad_youtube_url' }); }
  if (!req.file && !ytId) return res.status(400).json({ error: 'video_required' });
  if (req.file && !['mp4', 'webm'].includes(sniff(req.file.path))) { cleanup(); return res.status(400).json({ error: 'bad_file_type' }); }
  if (req.file && ytId) { cleanup(); return res.status(400).json({ error: 'one_source_only' }); }
  const pos = db.prepare('SELECT COALESCE(MAX(position), 0) + 1 p FROM lessons WHERE course_id = ?').get(c.id).p;
  const info = db.prepare(`INSERT INTO lessons (course_id, title_uz, title_ru, title_en, desc_uz, desc_ru, desc_en, video, video_size, youtube_id, position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(c.id, f.title_uz, f.title_ru, f.title_en, f.desc_uz, f.desc_ru, f.desc_en,
      req.file ? 'videos/' + req.file.filename : '', req.file ? req.file.size : 0, ytId, pos);
  res.json({ id: info.lastInsertRowid });
});

app.put('/api/admin/lessons/:id', requireAdmin, (req, res) => {
  const l = db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.id);
  if (!l) return res.status(404).json({ error: 'not_found' });
  const f = i18nFields(req.body);
  if (!f.title_uz) return res.status(400).json({ error: 'title_required' });
  const pos = intOrNull(req.body.position);
  db.prepare('UPDATE lessons SET title_uz=?, title_ru=?, title_en=?, desc_uz=?, desc_ru=?, desc_en=?, position=? WHERE id=?')
    .run(f.title_uz, f.title_ru, f.title_en, f.desc_uz, f.desc_ru, f.desc_en, pos == null ? l.position : pos, l.id);
  res.json({ ok: true });
});

app.delete('/api/admin/lessons/:id', requireAdmin, (req, res) => {
  const l = db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.id);
  if (!l) return res.status(404).json({ error: 'not_found' });
  learningApi.deleteLesson(l);
  res.json({ ok: true });
});

// --- O'quv qo'llanmalar (faqat PDF, DOC, DOCX)
// Auditoriya: all (hamma), students (o'quvchilar), teachers (o'qituvchilar)
const audienceOf = (a) => ['all', 'students', 'teachers'].includes(a) ? a : 'all';
app.get('/api/admin/materials', requireAdmin, (req, res) => res.json(db.prepare('SELECT * FROM materials ORDER BY created_at DESC').all()));
app.post('/api/admin/materials', requireAdmin, handleUpload(uploadMaterial.single('file')), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'file_required' });
  const f = i18nFields(req.body);
  if (!f.title_uz) { removeUpload('materials/' + req.file.filename); return res.status(400).json({ error: 'title_required' }); }
  const ext = sniff(req.file.path);
  if (!['pdf', 'doc', 'docx'].includes(ext)) { removeUpload('materials/' + req.file.filename); return res.status(400).json({ error: 'bad_file_type' }); }
  const info = db.prepare(`INSERT INTO materials (title_uz, title_ru, title_en, desc_uz, desc_ru, desc_en, grade, subject, file, file_name, file_size, file_type, audience)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(f.title_uz, f.title_ru, f.title_en, f.desc_uz, f.desc_ru, f.desc_en, intOrNull(req.body.grade), str(req.body.subject, 100),
      'materials/' + req.file.filename, req.file.originalname.slice(0, 200), req.file.size, ext, audienceOf(req.body.audience));
  res.json({ id: info.lastInsertRowid });
});

app.put('/api/admin/materials/:id', requireAdmin, (req, res) => {
  const m = db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.id);
  if (!m) return res.status(404).json({ error: 'not_found' });
  const f = i18nFields(req.body);
  if (!f.title_uz) return res.status(400).json({ error: 'title_required' });
  db.prepare('UPDATE materials SET title_uz=?, title_ru=?, title_en=?, desc_uz=?, desc_ru=?, desc_en=?, grade=?, subject=?, audience=? WHERE id=?')
    .run(f.title_uz, f.title_ru, f.title_en, f.desc_uz, f.desc_ru, f.desc_en, intOrNull(req.body.grade), str(req.body.subject, 100), audienceOf(req.body.audience), m.id);
  res.json({ ok: true });
});

app.delete('/api/admin/materials/:id', requireAdmin, (req, res) => {
  const m = db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.id);
  if (!m) return res.status(404).json({ error: 'not_found' });
  removeUpload(m.file);
  db.prepare('DELETE FROM materials WHERE id = ?').run(m.id);
  res.json({ ok: true });
});

// --- Qiziqarli o'yinlar (havola yoki HTML fayl)
app.post('/api/admin/games', requireAdmin, handleUpload(uploadGame.fields([{ name: 'file', maxCount: 1 }, { name: 'cover', maxCount: 1 }])), (req, res) => {
  const file = req.files && req.files.file && req.files.file[0];
  const coverFile = req.files && req.files.cover && req.files.cover[0];
  const f = i18nFields(req.body);
  const url = str(req.body.url, 1000);
  const cleanup = () => { if (file) removeUpload('games/' + file.filename); if (coverFile) fs.rm(coverFile.path, { force: true }, () => {}); };
  if (!f.title_uz) { cleanup(); return res.status(400).json({ error: 'title_required' }); }
  if (!file && !/^https:\/\//i.test(url) && !/^\/games\/[\w-]+\.html$/.test(url)) { cleanup(); return res.status(400).json({ error: 'game_source_required' }); }
  let cover = null;
  try { cover = moveCover(coverFile); } catch (e) { cleanup(); return res.status(400).json({ error: e.message }); }
  const info = db.prepare(`INSERT INTO games (title_uz, title_ru, title_en, desc_uz, desc_ru, desc_en, url, file, cover) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(f.title_uz, f.title_ru, f.title_en, f.desc_uz, f.desc_ru, f.desc_en, file ? null : url, file ? 'games/' + file.filename : null, cover);
  res.json({ id: info.lastInsertRowid });
});

app.delete('/api/admin/games/:id', requireAdmin, (req, res) => {
  const g = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
  if (!g) return res.status(404).json({ error: 'not_found' });
  removeUpload(g.file); removeUpload(g.cover);
  db.prepare('DELETE FROM games WHERE id = ?').run(g.id);
  res.json({ ok: true });
});

// --- Foydalanuvchilar va progress nazorati
app.get('/api/admin/users', requireAdmin, (req, res) => {
  res.json(db.prepare(`SELECT u.id, u.name, u.email, u.role, u.blocked, u.approved, u.guardian_name, u.guardian_consent_at, u.created_at,
      (SELECT COUNT(*) FROM links k WHERE (k.observer_id = u.id OR k.student_id = u.id) AND k.status = 'approved') links,
      (SELECT COUNT(*) FROM progress p WHERE p.user_id = u.id) lessons_started,
      (SELECT COALESCE(ROUND(AVG(percent)),0) FROM progress p WHERE p.user_id = u.id) avg_percent
    FROM users u ORDER BY u.id DESC`).all());
});

app.get('/api/admin/users/:id/progress', requireAdmin, (req, res) => {
  res.json(db.prepare(`SELECT p.percent, p.updated_at, l.title_uz lesson, c.title_uz course
    FROM progress p JOIN lessons l ON l.id = p.lesson_id JOIN courses c ON c.id = l.course_id
    WHERE p.user_id = ? ORDER BY p.updated_at DESC`).all(req.params.id));
});

app.post('/api/admin/users/:id/block', requireAdmin, (req, res) => {
  const blocked = req.body.blocked ? 1 : 0;
  db.prepare('UPDATE users SET blocked = ? WHERE id = ?').run(blocked, req.params.id);
  if (blocked) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  learningApi.deleteUser(+req.params.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Rollar, karyera, sertifikatlar (portal.js)
// ---------------------------------------------------------------------------
portalApi = require('./portal')(app, db, { str, intOrNull, requireUser, requireAdmin, courseProgress, studentLessons: (id) => learningApi.studentLessons(id) });
// O'qituvchi ↔ o'quvchi vazifalari va yozishmalar (tasks.js)
tasksApi = require('./tasks')(app, db, { str, intOrNull, requireUser, requireAdmin, UPLOAD_DIR });
// O'qituvchi darslari, monitoring va guruhlar (learning.js)
learningApi = require('./learning')(app, db, { str, intOrNull, requireUser, requireAdmin, UPLOAD_DIR, removeUpload, youtubeId, rateLimited, cleanupUserFiles: tasksApi.cleanupUserFiles });

// ---------------------------------------------------------------------------
// Statik fayllar
// ---------------------------------------------------------------------------
// Yuklangan media (video HTTP Range so'rovlari bilan oqim tarzida beriladi)
app.use('/media', (req, res, next) => {
  if (req.path.startsWith('/games/')) {
    // Yuklangan o'yinlar alohida sandbox iframe ichida ishlaydi
    res.setHeader('Content-Security-Policy', "sandbox allow-scripts allow-pointer-lock");
  }
  // Ochiq papkalar faqat shu ikkitasi; video va darsliklar ruxsat tekshiruvi bilan beriladi
  const dir = decodeURIComponent(req.path).split('/')[1];
  if (!['covers', 'games'].includes(dir) || /\.\./.test(decodeURIComponent(req.path))) return res.status(403).end();
  next();
}, express.static(UPLOAD_DIR, { maxAge: '7d', fallthrough: false, dotfiles: 'allow' }));

// Kabinet manzillari: ruxsat serverda tekshiriladi
const INDEX = path.join(__dirname, 'public', 'index.html');
for (const r of ['student', 'teacher']) app.get('/' + r, (req, res) => {
  if (!req.user) return res.redirect('/#/login/' + r);
  if (req.user.role !== r) return res.redirect('/' + req.user.role);
  res.sendFile(INDEX);
});
app.get('/healthz', (req, res) => res.json({ ok: true }));
// O'yinlar sandbox iframe ichida ochiladi: shrift ularga ham yuklanishi uchun
app.use('/fonts', express.static(path.join(__dirname, 'public', 'fonts'), { maxAge: '30d', setHeaders: (r) => r.setHeader('Access-Control-Allow-Origin', '*') }));
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));
app.use((err, req, res, next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.status === 413 ? 'file_too_large' : 'bad_request' });
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

const server = app.listen(PORT, () => console.log(`Equalis ishga tushdi: http://localhost:${PORT}  (admin: /admin)`));
server.requestTimeout = 0;   // katta videolarni yuklashda ulanish uzilmasligi uchun
server.headersTimeout = 120000;
