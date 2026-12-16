// Equalis — namunaviy darslar. Har biri bazaga faqat bir marta qo'shiladi: admin o'chirsa, qayta paydo bo'lmaydi.
'use strict';
const LESSONS = [{
  key: 'ingliz-tobe-5', grade: 5, subject: 'Ingliz tili', chapter: "To be fe'li", title: "To be fe'llari: am, is, are", youtube: 'oGKvKuqTHnw', duration: 187.6,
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
}, {
  key: 'ingliz-pronouns-5', grade: 5, subject: 'Ingliz tili', chapter: 'Olmoshlar', title: 'Olmoshlar: I, you, he, she, it, we, they', youtube: 'uNuHLwjCNoE', duration: 194.6, ai: 1,
  about: "Ingliz tilidagi kishilik olmoshlari",
  simple: "Olmosh otning o'rniga ishlatiladi.\n\nBirinchi shaxs: gapiruvchi o'zi haqida aytadi. I, we.\nMisol: We are going to the park.\n\nIkkinchi shaxs: gapiruvchi tinglovchiga aytadi. You.\nMisol: Are you both coming to the party?\n\nUchinchi shaxs: gapiruvchi boshqa odam yoki narsa haqida aytadi. He, she, it, they.\nMisol: She is reading a book. Bu yerda She so'zi Sneha ismining o'rnida.\nMisol: Look at the dog! It is so cute. Bu yerda It so'zi dog so'zining o'rnida.",
  questions: [
    ['video', 60, "Birinchi shaxs (FIRST PERSON) olmoshlari qaysilar?", ['I, we', 'He, she', 'You'], 0],
    ['video', 92, "Tinglovchining o'ziga murojaat qilganda qaysi olmosh ishlatiladi?", ['They', 'You', 'It'], 1],
    ['video', 147, "'She is reading a book' gapida She kimning o'rnida kelgan?", ['Ram', 'My parents', 'Sneha'], 2],
    ['test', null, "Qaysi qatorda faqat uchinchi shaxs olmoshlari bor?", ['I, we, you', 'He, she, it, they', 'You, he, I'], 1],
    ['test', null, "'My parents' o'rniga qaysi olmosh ishlatiladi?", ['They', 'She', 'It'], 0],
    ['test', null, "Look at the dog! ___ is so cute.", ['We', 'They', 'It'], 2],
    ['test', null, "Ram went to the store. ___ went to the store.", ['He', 'She', 'You'], 0]
  ]
}, {
  key: 'ingliz-articles-5', grade: 5, subject: 'Ingliz tili', chapter: 'Artikllar', title: 'Artikllar: a, an, the', youtube: 'mqZpeKFXhcQ', duration: 290.8, ai: 1,
  about: "Ingliz tilidagi artikllar",
  simple: "Artikl ot oldida turadi. Artikllar ikki xil bo'ladi.\n\nThe: aniq narsa haqida gapirganda ishlatiladi.\nMisol: the sun, the moon, the Amazon River, the Himalayas, the United States.\n\nA va an: noaniq, bitta narsa haqida gapirganda ishlatiladi.\nA undosh tovush oldida keladi: a book, a car, a university, a bike.\nAn unli tovush oldida keladi: an apple, an elephant, an umbrella.\nSo'z boshidagi h o'qilmasa ham an ishlatiladi.",
  questions: [
    ['video', 86, "'sun', 'moon', 'sky' so'zlari oldida qaysi artikl ishlatiladi?", ['a', 'the', 'an'], 1],
    ['video', 222, "Undosh tovush bilan boshlangan so'z oldida qaysi artikl keladi?", ['a', 'an', 'the'], 0],
    ['video', 246, "'apple', 'elephant', 'umbrella' oldida qaysi artikl ishlatiladi?", ['a', 'the', 'an'], 2],
    ['test', null, "Noaniq artikllar (Indefinite Articles) qaysilar?", ['The', 'A va an', 'Faqat an'], 1],
    ['test', null, "I saw ___ cat outside.", ['a', 'an', 'the'], 0],
    ['test', null, "Videoda 'university' so'zi qaysi artikl bilan berilgan?", ['an university', 'a university'], 1],
    ['test', null, "Daryo, dengiz va tog' nomlari bilan qaysi artikl ishlatiladi?", ['a', 'an', 'the'], 2]
  ]
}, {
  key: 'ingliz-these-those-5', grade: 5, subject: 'Ingliz tili', chapter: "Ko'rsatish olmoshlari", title: "These va those: bular va anavilar", youtube: 'u17Nql0fHHU', duration: 167, ai: 1,
  about: "These va those so'zlarining farqi",
  simple: "These va those ikki yoki undan ko'p narsa haqida gapirganda ishlatiladi.\n\nThese: narsalar yaqinda. These are books. These are apples.\nThose: narsalar uzoqda. Those are trees. Those are houses.\n\nTakrorlash:\nThis: bitta narsa, yaqinda.\nThat: bitta narsa, uzoqda.\nThese: ko'p narsa, yaqinda.\nThose: ko'p narsa, uzoqda.",
  questions: [
    ['video', 56, "These qachon ishlatiladi?", ["Ko'p narsa yaqinda bo'lsa", "Bitta narsa uzoqda bo'lsa", "Ko'p narsa uzoqda bo'lsa"], 0],
    ['video', 92, "Uzoqdagi daraxtlar haqida qanday aytiladi?", ['These are trees.', 'Those are trees.', 'This is a tree.'], 1],
    ['video', 121, "Bitta narsa yaqinda bo'lsa, qaysi so'z ishlatiladi?", ['That', 'Those', 'This'], 2],
    ['test', null, "Those qanday narsalar haqida aytiladi?", ["Ikki yoki undan ko'p, uzoqda", 'Bitta, yaqinda', "Ikki yoki undan ko'p, yaqinda"], 0],
    ['test', null, "Olmalar yoningizda turibdi. Qanday aytasiz?", ['Those are apples.', 'These are apples.', 'That is an apple.'], 1],
    ['test', null, "Bitta daraxt uzoqda. Qanday aytasiz?", ['These are trees.', 'This is a tree.', 'That is a tree.'], 2]
  ]
}, {
  key: 'ingliz-some-any-5', grade: 5, subject: 'Ingliz tili', chapter: 'Some va any', title: 'Some va any', youtube: 'UE6I8l9Akww', duration: 214.5, ai: 1,
  about: "Some va any so'zlarining farqi",
  simple: "Some va any narsaning miqdori yoki soni haqida gapirganda ishlatiladi.\n\nSome ko'pincha darak gapda keladi. I have some books. We need some water.\n\nAny ko'pincha inkor va so'roq gapda keladi. I don't have any money. Are there any apples?\n\nIstisno: biror narsa taklif qilganda yoki so'raganda some ishlatish mumkin. Would you like some tea?",
  questions: [
    ['video', 68, "'She bought ___ apples.' Bu darak gapda qaysi so'z keladi?", ['any', 'some'], 1],
    ['video', 112, "Any ko'pincha qaysi gaplarda ishlatiladi?", ["Inkor va so'roq gaplarda", 'Faqat darak gaplarda'], 0],
    ['video', 172, "Choy taklif qilganda videoda qaysi gap berilgan?", ['Would you like any tea?', 'Would you like some tea?'], 1],
    ['test', null, "I have ___ friends at school.", ['some', 'any'], 0],
    ['test', null, "Do you have ___ questions?", ['some', 'any'], 1],
    ['test', null, "There isn't ___ sugar left.", ['any', 'some'], 0]
  ]
}, {
  key: 'ingliz-can-could-5', grade: 5, subject: 'Ingliz tili', chapter: "Modal fe'llar", title: 'Can va could', youtube: 'bBWA2ry0Ibc', duration: 171.4, ai: 1,
  about: "Can va could modal fe'llarining farqi",
  simple: "Can va could modal fe'llardir.\n\nCan: hozir qila olish yoki imkoniyat. I can swim. She can write English. Oddiy iltimosda ham ishlatiladi: Can you help me?\n\nCould: o'tmishda qila olish. I could swim when I was young. Ehtimol: It could rain tomorrow. Muloyim iltimos: Could you please help me?",
  questions: [
    ['video', 67, "Hozir suza olishingizni qanday aytasiz?", ['I can swim.', 'I could swim.'], 0],
    ['video', 98, "'I could swim when I was young' gapida could nimani bildiradi?", ['Hozirgi qobiliyatni', "O'tmishdagi qobiliyatni", 'Taqiqni'], 1],
    ['video', 130, "Qaysi iltimos muloyimroq?", ['Can you help me?', 'Could you please help me?'], 1],
    ['test', null, "He ___ drive a car. (hozir hayday oladi)", ['can', 'could'], 0],
    ['test', null, "She ___ read when she was five.", ['can', 'could'], 1],
    ['test', null, "'It could rain tomorrow' gapida could nimani bildiradi?", ["Ehtimolni", 'Iltimosni', "O'tmishni"], 0]
  ]
}];
const aiDesc = L => `${L.about} imo-ishora tilida (hind imo-ishora tili, ISL) va inglizcha yozuvlar bilan tushuntiriladi.\nVideo manbasi: Inclusive Mentoring Academy, YouTube. Savollar sun'iy intellekt yordamida tuzilgan va video kadrlari bilan solishtirilgan.`;
const OWN = { key: 'modda-savollari', title: 'Tabiatshunoslik faniga kirish', questions: [
  [57, 'Qattiq moddaga misol qaysi?', ['Suv', 'Tosh', 'Havo'], 1],
  [81, 'Suyuq modda qaysi shaklni oladi?', ['Idish shaklini', 'Doim bitta shaklni', 'Shar shaklini'], 0],
  [109, 'Gazsimon moddaga misol qaysi?', ['Kitob', 'Sut', 'Havo'], 2]] };
module.exports = (db, findCourse) => {
  db.exec('CREATE TABLE IF NOT EXISTS seeds (key TEXT PRIMARY KEY)');
  db.transaction(() => {
    // O'zimiz suratga olgan darsga savollar (dars saytda bo'lsa va savoli hali bo'lmasa, bir marta)
    const own = db.prepare("SELECT l.id FROM lessons l WHERE l.title_uz = ? AND l.video <> '' AND NOT EXISTS (SELECT 1 FROM lesson_questions q WHERE q.lesson_id = l.id)").get(OWN.title);
    if (own && db.prepare('INSERT OR IGNORE INTO seeds (key) VALUES (?)').run(OWN.key).changes) for (const [at, text, options, correct] of OWN.questions) db.prepare("INSERT INTO lesson_questions (lesson_id, kind, at_sec, text, options, correct) VALUES (?, 'video', ?, ?, ?, ?)").run(own.id, at, text, JSON.stringify(options), correct);
    for (const L of LESSONS) {
      if (!db.prepare('INSERT OR IGNORE INTO seeds (key) VALUES (?)').run(L.key).changes) continue;
      const cid = findCourse(L.grade, L.subject), pos = db.prepare('SELECT COALESCE(MAX(position),0)+1 p FROM lessons WHERE course_id = ?').get(cid).p;
      const id = db.prepare("INSERT INTO lessons (course_id, title_uz, desc_uz, chapter, simple_text, video, youtube_id, duration, position, status) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, 'published')")
        .run(cid, L.title, L.ai ? aiDesc(L) : L.desc, L.chapter, L.simple, L.youtube, L.duration, pos).lastInsertRowid;
      for (const [kind, at, text, options, correct] of L.questions) db.prepare('INSERT INTO lesson_questions (lesson_id, kind, at_sec, text, options, correct) VALUES (?, ?, ?, ?, ?, ?)').run(id, kind, at, text, JSON.stringify(options), correct);
    }
  })();
};
module.exports.LESSONS = LESSONS;
module.exports.OWN = OWN;
