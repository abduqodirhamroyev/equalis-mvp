// Equalis — rollar (o'quvchi / o'qituvchi), bog'lanishlar, karyera,
// yakuniy tekshiruv, sertifikatlar, takliflar va izohlar.
'use strict';
const crypto = require('crypto');

module.exports = function portal(app, db, h) {
  const { str, intOrNull, requireUser, requireAdmin, courseProgress } = h;

  // -------------------------------------------------------------------------
  // Jadvallar va migratsiyalar
  // -------------------------------------------------------------------------
  const hasCol = (t, c) => !!db.prepare(`SELECT 1 FROM pragma_table_info('${t}') WHERE name = ?`).get(c);
  if (!hasCol('users', 'role')) db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'");
  if (!hasCol('materials', 'audience')) db.exec("ALTER TABLE materials ADD COLUMN audience TEXT NOT NULL DEFAULT 'all'");

  db.exec(`
  CREATE TABLE IF NOT EXISTS links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    observer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (observer_id, student_id)
  );
  CREATE TABLE IF NOT EXISTS vacancies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title_uz TEXT NOT NULL, title_ru TEXT, title_en TEXT,
    desc_uz TEXT, desc_ru TEXT, desc_en TEXT,
    specialty TEXT NOT NULL,
    company TEXT NOT NULL,
    location TEXT,
    employment TEXT NOT NULL DEFAULT 'full',
    salary TEXT,
    accessibility TEXT,
    contact TEXT,
    deadline TEXT,
    published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vacancy_id INTEGER NOT NULL REFERENCES vacancies(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    phone TEXT, message TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (vacancy_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    q_uz TEXT NOT NULL, q_ru TEXT, q_en TEXT,
    options TEXT NOT NULL,
    correct INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    score INTEGER NOT NULL, passed INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS certificates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    issued_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, course_id)
  );
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('proposal','note')),
    student_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL, body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `);

  const PASS_PERCENT = 70;
  const DONE = 90; // dars kamida 90% ko'rilgan bo'lsa yakunlangan hisoblanadi
  const ROLES = ['student', 'teacher'];
  const EMPLOYMENT = ['full', 'part', 'remote', 'intern'];

  const role = (...r) => (req, res, next) => (req.user && r.includes(req.user.role)) ? next() : res.status(403).json({ error: 'forbidden' });
  const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  // Kuzatuvchi (ota-ona/o'qituvchi) uchun bog'lanish so'rovi
  function createLink(observerId, studentEmail) {
    const email = String(studentEmail || '').trim().toLowerCase();
    if (!isEmail(email)) return { error: 'email_invalid' };
    const s = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email);
    if (!s) return { error: 'student_not_found' };
    if (s.role !== 'student') return { error: 'not_student' };
    if (s.id === observerId) return { error: 'not_student' };
    const ex = db.prepare('SELECT * FROM links WHERE observer_id = ? AND student_id = ?').get(observerId, s.id);
    if (ex) {
      if (ex.status === 'rejected') { db.prepare("UPDATE links SET status = 'pending', created_at = datetime('now') WHERE id = ?").run(ex.id); return { ok: true, status: 'pending' }; }
      return { error: 'already_linked' };
    }
    db.prepare('INSERT INTO links (observer_id, student_id) VALUES (?, ?)').run(observerId, s.id);
    return { ok: true, status: 'pending' };
  }

  function canView(observerId, studentId) {
    return !!db.prepare("SELECT 1 FROM links WHERE observer_id = ? AND student_id = ? AND status = 'approved'").get(observerId, studentId);
  }

  function completion(userId, courseId) {
    const lessons = db.prepare('SELECT id FROM live_lessons WHERE course_id = ?').all(courseId);
    const total = lessons.length;
    const done = total ? db.prepare(`SELECT COUNT(*) c FROM progress p JOIN live_lessons l ON l.id = p.lesson_id WHERE p.user_id = ? AND l.course_id = ? AND p.percent >= ?`).get(userId, courseId, DONE).c : 0;
    const qCount = db.prepare('SELECT COUNT(*) c FROM quiz_questions WHERE course_id = ?').get(courseId).c;
    const best = db.prepare('SELECT MAX(score) s, MAX(passed) p FROM quiz_attempts WHERE user_id = ? AND course_id = ?').get(userId, courseId);
    const cert = db.prepare('SELECT code, issued_at FROM certificates WHERE user_id = ? AND course_id = ?').get(userId, courseId);
    const allWatched = total > 0 && done === total;
    return {
      total, done, allWatched, hasQuiz: qCount > 0, questions: qCount,
      passed: !!(best && best.p), bestScore: best && best.s != null ? best.s : null,
      passPercent: PASS_PERCENT, certificate: cert || null,
      eligible: allWatched && (qCount === 0 || !!(best && best.p))
    };
  }

  function issueCertificate(userId, courseId) {
    const ex = db.prepare('SELECT code, issued_at FROM certificates WHERE user_id = ? AND course_id = ?').get(userId, courseId);
    if (ex) return ex;
    const code = 'EQ-' + crypto.randomBytes(5).toString('hex').toUpperCase();
    db.prepare('INSERT INTO certificates (code, user_id, course_id) VALUES (?, ?, ?)').run(code, userId, courseId);
    return db.prepare('SELECT code, issued_at FROM certificates WHERE code = ?').get(code);
  }

  function certList(userId) {
    return db.prepare(`SELECT ce.code, ce.issued_at, c.id course_id, c.title_uz, c.title_ru, c.title_en, c.category, c.grade
      FROM certificates ce JOIN courses c ON c.id = ce.course_id WHERE ce.user_id = ? ORDER BY ce.issued_at DESC`).all(userId);
  }

  function studentOverview(studentId) {
    const st = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(studentId);
    const courseIds = db.prepare('SELECT DISTINCT l.course_id id FROM progress p JOIN lessons l ON l.id = p.lesson_id WHERE p.user_id = ?').all(studentId);
    const courses = courseIds.map(({ id }) => {
      const c = db.prepare('SELECT id, title_uz, title_ru, title_en, category, grade, subject FROM courses WHERE id = ?').get(id);
      if (!c) return null;
      return { ...c, progress: courseProgress(studentId, id), completion: completion(studentId, id) };
    }).filter(Boolean);
    const completedLessons = db.prepare(`SELECT l.id, l.title_uz, l.title_ru, l.title_en, c.title_uz course_uz, c.title_ru course_ru, c.title_en course_en, p.updated_at
      FROM progress p JOIN lessons l ON l.id = p.lesson_id JOIN courses c ON c.id = l.course_id
      WHERE p.user_id = ? AND p.percent >= ? ORDER BY p.updated_at DESC LIMIT 100`).all(studentId, DONE);
    const lastActive = db.prepare('SELECT MAX(updated_at) t FROM progress WHERE user_id = ?').get(studentId).t;
    const notes = db.prepare(`SELECT n.id, n.title, n.body, n.created_at, u.name author FROM notes n JOIN users u ON u.id = n.author_id
      WHERE n.kind = 'note' AND n.student_id = ? ORDER BY n.created_at DESC`).all(studentId);
    return { student: st, courses, completedLessons, certificates: certList(studentId), lastActive, notes, lessons: h.studentLessons(studentId) };
  }

  // -------------------------------------------------------------------------
  // Bog'lanishlar (ota-ona / o'qituvchi ↔ o'quvchi)
  // -------------------------------------------------------------------------
  app.post('/api/links', requireUser, role('teacher'), (req, res) => {
    const r = createLink(req.user.id, req.body.email);
    if (r.error) return res.status(r.error === 'student_not_found' ? 404 : 400).json({ error: r.error });
    res.json(r);
  });

  app.get('/api/links', requireUser, role('teacher'), (req, res) => {
    const rows = db.prepare(`SELECT k.id, k.status, k.created_at, u.id student_id, u.name, u.email FROM links k JOIN users u ON u.id = k.student_id
      WHERE k.observer_id = ? ORDER BY k.created_at DESC`).all(req.user.id);
    res.json(rows.map(r => {
      if (r.status !== 'approved') return { id: r.id, status: r.status, email: r.email, created_at: r.created_at };
      const ids = db.prepare('SELECT DISTINCT l.course_id id FROM progress p JOIN lessons l ON l.id = p.lesson_id WHERE p.user_id = ?').all(r.student_id);
      const comps = ids.map(({ id }) => completion(r.student_id, id));
      const avg = ids.length ? Math.round(ids.reduce((a, { id }) => a + courseProgress(r.student_id, id).percent, 0) / ids.length) : 0;
      return { ...r, courses: ids.length, completedCourses: comps.filter(c => c.allWatched).length, avgProgress: avg,
        certificates: db.prepare('SELECT COUNT(*) c FROM certificates WHERE user_id = ?').get(r.student_id).c,
        lessonsDone: db.prepare('SELECT COUNT(*) c FROM progress WHERE user_id = ? AND percent >= ?').get(r.student_id, DONE).c,
        lastActive: db.prepare('SELECT MAX(updated_at) t FROM progress WHERE user_id = ?').get(r.student_id).t };
    }));
  });

  app.delete('/api/links/:id', requireUser, (req, res) => {
    const k = db.prepare('SELECT * FROM links WHERE id = ? AND (observer_id = ? OR student_id = ?)').get(req.params.id, req.user.id, req.user.id);
    if (k) {
      db.prepare('DELETE FROM group_members WHERE user_id = ? AND group_id IN (SELECT id FROM groups_t WHERE teacher_id = ?)').run(k.student_id, k.observer_id);
      db.prepare('DELETE FROM links WHERE id = ?').run(k.id);
    }
    res.json({ ok: true });
  });

  app.get('/api/me/link-requests', requireUser, role('student'), (req, res) => {
    res.json(db.prepare(`SELECT k.id, k.status, k.created_at, u.name, u.email, u.role FROM links k JOIN users u ON u.id = k.observer_id
      WHERE k.student_id = ? AND k.status != 'rejected' ORDER BY k.created_at DESC`).all(req.user.id));
  });

  app.post('/api/me/link-requests/:id', requireUser, role('student'), (req, res) => {
    const st = req.body.approve ? 'approved' : 'rejected';
    db.prepare('UPDATE links SET status = ? WHERE id = ? AND student_id = ?').run(st, req.params.id, req.user.id);
    res.json({ ok: true, status: st });
  });

  app.get('/api/students/:id/overview', requireUser, role('teacher'), (req, res) => {
    const sid = intOrNull(req.params.id);
    if (!sid || !canView(req.user.id, sid)) return res.status(403).json({ error: 'forbidden' });
    res.json(studentOverview(sid));
  });

  // -------------------------------------------------------------------------
  // Yakuniy tekshiruv va sertifikatlar
  // -------------------------------------------------------------------------
  app.get('/api/courses/:id/completion', requireUser, role('student'), (req, res) => {
    if (!db.prepare('SELECT 1 FROM courses WHERE id = ?').get(req.params.id)) return res.status(404).json({ error: 'not_found' });
    res.json(completion(req.user.id, +req.params.id));
  });

  app.get('/api/courses/:id/quiz', requireUser, role('student'), (req, res) => {
    const c = db.prepare('SELECT id, title_uz, title_ru, title_en FROM courses WHERE id = ? AND published = 1').get(req.params.id);
    if (!c) return res.status(404).json({ error: 'not_found' });
    const comp = completion(req.user.id, c.id);
    if (!comp.allWatched) return res.status(403).json({ error: 'lessons_not_finished' });
    const qs = db.prepare('SELECT id, q_uz, q_ru, q_en, options FROM quiz_questions WHERE course_id = ? ORDER BY position, id').all(c.id)
      .map(q => ({ id: q.id, q_uz: q.q_uz, q_ru: q.q_ru, q_en: q.q_en, options: JSON.parse(q.options) }));
    res.json({ course: c, questions: qs, completion: comp });
  });

  app.post('/api/courses/:id/quiz', requireUser, role('student'), (req, res) => {
    const cid = intOrNull(req.params.id);
    const comp = completion(req.user.id, cid);
    if (!comp.allWatched) return res.status(403).json({ error: 'lessons_not_finished' });
    const qs = db.prepare('SELECT id, correct FROM quiz_questions WHERE course_id = ?').all(cid);
    if (!qs.length) return res.status(400).json({ error: 'no_quiz' });
    const ans = req.body.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const right = qs.filter(q => intOrNull(ans[q.id]) === q.correct).length;
    const score = Math.round(right / qs.length * 100);
    const passed = score >= PASS_PERCENT ? 1 : 0;
    db.prepare('INSERT INTO quiz_attempts (user_id, course_id, score, passed) VALUES (?, ?, ?, ?)').run(req.user.id, cid, score, passed);
    const result = { score, passed: !!passed, right, total: qs.length, passPercent: PASS_PERCENT };
    if (passed) result.certificate = issueCertificate(req.user.id, cid);
    res.json(result);
  });

  app.post('/api/courses/:id/certificate', requireUser, role('student'), (req, res) => {
    const cid = intOrNull(req.params.id);
    const comp = completion(req.user.id, cid);
    if (!comp.eligible) return res.status(403).json({ error: comp.allWatched ? 'quiz_required' : 'lessons_not_finished' });
    res.json(issueCertificate(req.user.id, cid));
  });

  app.get('/api/me/certificates', requireUser, (req, res) => res.json(certList(req.user.id)));

  // Ommaviy tekshirish: sertifikat haqiqiyligi kod orqali
  app.get('/api/certificates/:code', (req, res) => {
    const r = db.prepare(`SELECT ce.code, ce.issued_at, u.name, c.title_uz, c.title_ru, c.title_en, c.category, c.grade,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) lessons
      FROM certificates ce JOIN users u ON u.id = ce.user_id JOIN courses c ON c.id = ce.course_id WHERE ce.code = ?`).get(String(req.params.code).toUpperCase());
    if (!r) return res.status(404).json({ error: 'not_found' });
    res.json(r);
  });

  app.get('/api/me/overview', requireUser, role('student'), (req, res) => {
    const o = studentOverview(req.user.id);
    res.json(o);
  });

  // -------------------------------------------------------------------------
  // Karyera: vakansiyalar va arizalar
  // -------------------------------------------------------------------------
  app.get('/api/vacancies', (req, res) => {
    const where = ['published = 1']; const p = [];
    if (req.query.specialty) { where.push('specialty = ?'); p.push(String(req.query.specialty)); }
    if (EMPLOYMENT.includes(req.query.type)) { where.push('employment = ?'); p.push(req.query.type); }
    res.json(db.prepare(`SELECT * FROM vacancies WHERE ${where.join(' AND ')} ORDER BY created_at DESC`).all(...p));
  });

  app.get('/api/specialties', (req, res) => {
    res.json(db.prepare('SELECT specialty, COUNT(*) c FROM vacancies WHERE published = 1 GROUP BY specialty ORDER BY specialty').all());
  });

  app.get('/api/vacancies/:id', (req, res) => {
    const v = db.prepare('SELECT * FROM vacancies WHERE id = ? AND published = 1').get(req.params.id);
    if (!v) return res.status(404).json({ error: 'not_found' });
    let myApplication = null;
    if (req.user && req.user.role === 'student') myApplication = db.prepare('SELECT status, created_at FROM applications WHERE vacancy_id = ? AND user_id = ?').get(v.id, req.user.id) || null;
    res.json({ ...v, myApplication });
  });

  app.post('/api/vacancies/:id/apply', requireUser, role('student'), (req, res) => {
    const v = db.prepare('SELECT id FROM vacancies WHERE id = ? AND published = 1').get(req.params.id);
    if (!v) return res.status(404).json({ error: 'not_found' });
    const phone = str(req.body.phone, 40), message = str(req.body.message, 3000);
    if (phone.length < 5) return res.status(400).json({ error: 'phone_required' });
    try {
      db.prepare('INSERT INTO applications (vacancy_id, user_id, phone, message) VALUES (?, ?, ?, ?)').run(v.id, req.user.id, phone, message);
    } catch (e) { return res.status(409).json({ error: 'already_applied' }); }
    res.json({ ok: true });
  });

  app.get('/api/me/applications', requireUser, role('student'), (req, res) => {
    res.json(db.prepare(`SELECT a.id, a.status, a.created_at, v.id vacancy_id, v.title_uz, v.title_ru, v.title_en, v.company
      FROM applications a JOIN vacancies v ON v.id = a.vacancy_id WHERE a.user_id = ? ORDER BY a.created_at DESC`).all(req.user.id));
  });

  // -------------------------------------------------------------------------
  // O'qituvchi: takliflar va qo'llab-quvvatlash izohlari
  // -------------------------------------------------------------------------
  app.post('/api/notes', requireUser, role('teacher'), (req, res) => {
    const kind = req.body.kind === 'note' ? 'note' : 'proposal';
    const title = str(req.body.title, 200), body = str(req.body.body, 5000);
    if (title.length < 2 || body.length < 2) return res.status(400).json({ error: 'fields_required' });
    let sid = null;
    if (kind === 'note') {
      sid = intOrNull(req.body.student_id);
      if (!sid || !canView(req.user.id, sid)) return res.status(403).json({ error: 'forbidden' });
    }
    const info = db.prepare('INSERT INTO notes (author_id, kind, student_id, title, body) VALUES (?, ?, ?, ?, ?)').run(req.user.id, kind, sid, title, body);
    res.json({ id: info.lastInsertRowid });
  });

  app.get('/api/notes/mine', requireUser, role('teacher'), (req, res) => {
    res.json(db.prepare(`SELECT n.id, n.kind, n.title, n.body, n.status, n.created_at, u.name student FROM notes n LEFT JOIN users u ON u.id = n.student_id
      WHERE n.author_id = ? ORDER BY n.created_at DESC`).all(req.user.id));
  });

  app.get('/api/me/notes', requireUser, role('student'), (req, res) => {
    res.json(db.prepare(`SELECT n.id, n.title, n.body, n.created_at, u.name author FROM notes n JOIN users u ON u.id = n.author_id
      WHERE n.kind = 'note' AND n.student_id = ? ORDER BY n.created_at DESC`).all(req.user.id));
  });

  // Ota-onalar va o'qituvchilar uchun materiallar (admin "auditoriya" bilan belgilaydi)
  app.get('/api/resources', requireUser, role('teacher'), (req, res) => {
    res.json(db.prepare("SELECT * FROM materials WHERE audience = 'teachers' ORDER BY created_at DESC").all());
  });

  // -------------------------------------------------------------------------
  // Admin
  // -------------------------------------------------------------------------
  function vacancyFields(b) {
    return {
      title_uz: str(b.title_uz, 200), title_ru: str(b.title_ru, 200), title_en: str(b.title_en, 200),
      desc_uz: str(b.desc_uz), desc_ru: str(b.desc_ru), desc_en: str(b.desc_en),
      specialty: str(b.specialty, 100), company: str(b.company, 200), location: str(b.location, 200),
      employment: EMPLOYMENT.includes(b.employment) ? b.employment : 'full',
      salary: str(b.salary, 100), accessibility: str(b.accessibility, 1000), contact: str(b.contact, 300),
      deadline: /^\d{4}-\d{2}-\d{2}$/.test(b.deadline || '') ? b.deadline : null,
      published: b.published === '0' || b.published === 0 || b.published === false ? 0 : 1
    };
  }
  const VCOLS = ['title_uz','title_ru','title_en','desc_uz','desc_ru','desc_en','specialty','company','location','employment','salary','accessibility','contact','deadline','published'];

  app.get('/api/admin/vacancies', requireAdmin, (req, res) => {
    res.json(db.prepare(`SELECT v.*, (SELECT COUNT(*) FROM applications a WHERE a.vacancy_id = v.id) apps,
      (SELECT COUNT(*) FROM applications a WHERE a.vacancy_id = v.id AND a.status = 'new') new_apps FROM vacancies v ORDER BY v.created_at DESC`).all());
  });
  app.post('/api/admin/vacancies', requireAdmin, (req, res) => {
    const f = vacancyFields(req.body);
    if (!f.title_uz || !f.specialty || !f.company) return res.status(400).json({ error: 'vacancy_fields_required' });
    const info = db.prepare(`INSERT INTO vacancies (${VCOLS.join(',')}) VALUES (${VCOLS.map(() => '?').join(',')})`).run(...VCOLS.map(k => f[k]));
    res.json({ id: info.lastInsertRowid });
  });
  app.put('/api/admin/vacancies/:id', requireAdmin, (req, res) => {
    const f = vacancyFields(req.body);
    if (!f.title_uz || !f.specialty || !f.company) return res.status(400).json({ error: 'vacancy_fields_required' });
    db.prepare(`UPDATE vacancies SET ${VCOLS.map(k => k + '=?').join(',')} WHERE id = ?`).run(...VCOLS.map(k => f[k]), req.params.id);
    res.json({ ok: true });
  });
  app.delete('/api/admin/vacancies/:id', requireAdmin, (req, res) => {
    db.prepare('DELETE FROM vacancies WHERE id = ?').run(req.params.id); res.json({ ok: true });
  });
  app.get('/api/admin/vacancies/:id/applications', requireAdmin, (req, res) => {
    res.json(db.prepare(`SELECT a.*, u.name, u.email FROM applications a JOIN users u ON u.id = a.user_id WHERE a.vacancy_id = ? ORDER BY a.created_at DESC`).all(req.params.id));
  });
  app.post('/api/admin/applications/:id/status', requireAdmin, (req, res) => {
    const st = ['new', 'reviewed', 'accepted', 'rejected'].includes(req.body.status) ? req.body.status : 'reviewed';
    db.prepare('UPDATE applications SET status = ? WHERE id = ?').run(st, req.params.id); res.json({ ok: true });
  });

  // Yakuniy test savollari
  function questionFields(b) {
    const opts = Array.isArray(b.options) ? b.options.slice(0, 6).map(o => ({ uz: str(o && o.uz, 300), ru: str(o && o.ru, 300), en: str(o && o.en, 300) })).filter(o => o.uz) : [];
    return { q_uz: str(b.q_uz, 1000), q_ru: str(b.q_ru, 1000), q_en: str(b.q_en, 1000), options: opts, correct: intOrNull(b.correct) };
  }
  app.get('/api/admin/courses/:id/quiz', requireAdmin, (req, res) => {
    res.json(db.prepare('SELECT * FROM quiz_questions WHERE course_id = ? ORDER BY position, id').all(req.params.id).map(q => ({ ...q, options: JSON.parse(q.options) })));
  });
  app.post('/api/admin/courses/:id/quiz', requireAdmin, (req, res) => {
    if (!db.prepare('SELECT 1 FROM courses WHERE id = ?').get(req.params.id)) return res.status(404).json({ error: 'not_found' });
    const f = questionFields(req.body);
    if (!f.q_uz || f.options.length < 2 || f.correct == null || f.correct < 0 || f.correct >= f.options.length) return res.status(400).json({ error: 'question_invalid' });
    const pos = db.prepare('SELECT COALESCE(MAX(position),0)+1 p FROM quiz_questions WHERE course_id = ?').get(req.params.id).p;
    const info = db.prepare('INSERT INTO quiz_questions (course_id, q_uz, q_ru, q_en, options, correct, position) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(req.params.id, f.q_uz, f.q_ru, f.q_en, JSON.stringify(f.options), f.correct, pos);
    res.json({ id: info.lastInsertRowid });
  });
  app.delete('/api/admin/quiz/:id', requireAdmin, (req, res) => {
    db.prepare('DELETE FROM quiz_questions WHERE id = ?').run(req.params.id); res.json({ ok: true });
  });

  app.get('/api/admin/notes', requireAdmin, (req, res) => {
    res.json(db.prepare(`SELECT n.*, a.name author, a.email author_email, s.name student FROM notes n JOIN users a ON a.id = n.author_id
      LEFT JOIN users s ON s.id = n.student_id ORDER BY n.created_at DESC`).all());
  });
  app.post('/api/admin/notes/:id/status', requireAdmin, (req, res) => {
    const st = ['new', 'reviewed', 'accepted', 'rejected'].includes(req.body.status) ? req.body.status : 'reviewed';
    db.prepare('UPDATE notes SET status = ? WHERE id = ?').run(st, req.params.id); res.json({ ok: true });
  });
  app.get('/api/admin/certificates', requireAdmin, (req, res) => {
    res.json(db.prepare(`SELECT ce.code, ce.issued_at, u.name, u.email, c.title_uz course FROM certificates ce JOIN users u ON u.id = ce.user_id
      JOIN courses c ON c.id = ce.course_id ORDER BY ce.issued_at DESC`).all());
  });
  app.get('/api/admin/users/:id/links', requireAdmin, (req, res) => {
    res.json(db.prepare(`SELECT k.status, k.created_at, o.name observer, o.email observer_email, o.role observer_role, s.name student, s.email student_email
      FROM links k JOIN users o ON o.id = k.observer_id JOIN users s ON s.id = k.student_id WHERE k.observer_id = ? OR k.student_id = ?`).all(req.params.id, req.params.id));
  });

  return { createLink, ROLES };
};
