// Equalis — namunaviy dars. Bazaga faqat bir marta qo'shiladi: admin o'chirsa, qayta paydo bo'lmaydi.
'use strict';
const KEY = 'ingliz-tobe-5';
const LESSON = {
  grade: 5, subject: 'Ingliz tili', chapter: "To be fe'li", title: "To be fe'llari: am, is, are", youtube: 'oGKvKuqTHnw', duration: 187.6,
  desc: "Namunaviy dars. Ingliz tili grammatikasi imo-ishora tilida (hind imo-ishora tili, ISL) va inglizcha yozuvlar bilan tushuntiriladi.\nVideo manbasi: Inclusive Mentoring Academy, YouTube. Savollar Gemini yordamida tuzilgan va video bilan solishtirib tekshirilgan.",
  simple: "Bu videoda ingliz tilidagi to be fe'llari tushuntirilgan. To be fe'llari hozirgi, o'tgan va kelasi zamonlarda har xil bo'ladi.\n\nHozirgi zamon: I am, you are, he is, she is, it is, we are, they are.\nO'tgan zamon: I was, you were, he was, she was, it was, we were, they were.\nKelasi zamon: I will be, you will be, he will be, she will be, it will be, we will be, they will be.\n\nBu fe'llarni ko'p mashq qiling.",
  questions: [
    ['video', 75, "Hozirgi zamon (PRESENT) jadvalida 'She' bilan qaysi shakl berilgan?", ['She are', 'She is', 'She am'], 1],
    ['video', 115, "O'tgan zamon (PAST) jadvalida 'We' va 'They' bilan qaysi shakl berilgan?", ['We were / They were', 'We was / They was', 'We will be / They will be'], 0],
    ['video', 157, "Kelasi zamon (FUTURE) jadvalida 'I' bilan qaysi shakl berilgan?", ['I am', 'I was', 'I will be'], 2],
    ['test', null, "Videoda ingliz grammatikasining qaysi mavzusi o'rgatilgan?", ['To be verbs', 'Modal verbs', 'Question words'], 0],
    ['test', null, "Videoda to be fe'llari nechta zamonda ko'rsatilgan?", ['Ikki zamonda', 'Uch zamonda', "To'rt zamonda"], 1],
    ['test', null, "O'tgan zamonda (PAST) 'It' bilan qaysi shakl ishlatilgan?", ['It is', 'It were', 'It was'], 2],
    ['test', null, "Hozirgi zamonda (PRESENT) 'You' bilan qaysi shakl ishlatilgan?", ['You are', 'You was', 'You will be'], 0],
    ['test', null, "Videoda grammatikani yaxshi o'rganish uchun nima qilish kerak deyilgan?", ["Faqat lug'at yodlash", "Ko'p mashq qilish", 'Faqat tarjima qilish'], 1]
  ]
};
module.exports = (db, findCourse) => {
  db.exec('CREATE TABLE IF NOT EXISTS seeds (key TEXT PRIMARY KEY)');
  db.transaction(() => {
    if (!db.prepare('INSERT OR IGNORE INTO seeds (key) VALUES (?)').run(KEY).changes) return;
    const L = LESSON; const cid = findCourse(L.grade, L.subject);
    const id = db.prepare("INSERT INTO lessons (course_id, title_uz, desc_uz, chapter, simple_text, video, youtube_id, duration, position, status) VALUES (?, ?, ?, ?, ?, '', ?, ?, 1, 'published')")
      .run(cid, L.title, L.desc, L.chapter, L.simple, L.youtube, L.duration).lastInsertRowid;
    for (const [kind, at, text, options, correct] of L.questions) db.prepare('INSERT INTO lesson_questions (lesson_id, kind, at_sec, text, options, correct) VALUES (?, ?, ?, ?, ?, ?)').run(id, kind, at, text, JSON.stringify(options), correct);
  })();
};
