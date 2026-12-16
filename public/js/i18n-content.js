// Equalis — dars mazmuni tarjimasi. Bazada matn o'zbekcha saqlanadi; bu yerda uning ruscha va inglizchasi.
// Yangi qator: "o'zbekcha matn": ["ruscha", "inglizcha"]. Tarjimasi yo'q matn o'zbekcha chiqaveradi.
(function () {
  'use strict';
  const D = {
    // O'zimiz suratga olgan dars
    "Tabiatshunoslik faniga kirish": ["Введение в природоведение", "Introduction to nature studies"],
    "Qattiq moddaga misol qaysi?": ["Что из этого твёрдое вещество?", "Which one is a solid?"], "Suv": ["Вода", "Water"], "Tosh": ["Камень", "Stone"], "Havo": ["Воздух", "Air"],
    "Suyuq modda qaysi shaklni oladi?": ["Какую форму принимает жидкость?", "What shape does a liquid take?"], "Idish shaklini": ["Форму сосуда", "The shape of its container"], "Doim bitta shaklni": ["Всегда одну форму", "Always the same shape"], "Shar shaklini": ["Форму шара", "The shape of a ball"],
    "Gazsimon moddaga misol qaysi?": ["Что из этого газ?", "Which one is a gas?"], "Kitob": ["Книга", "Book"], "Sut": ["Молоко", "Milk"],
    // Fanlar
    "Matematika": ["Математика", "Mathematics"], "Algebra": ["Алгебра", "Algebra"], "Geometriya": ["Геометрия", "Geometry"],
    "Ona tili": ["Родной язык", "Uzbek language"], "O'zbek tili": ["Узбекский язык", "Uzbek language"], "Adabiyot": ["Литература", "Literature"], "O'qish": ["Чтение", "Reading"], "O'qish savodxonligi": ["Читательская грамотность", "Reading literacy"], "Ona tili va o'qish savodxonligi": ["Родной язык и чтение", "Uzbek language and reading"], "Alifbe": ["Азбука", "Alphabet"],
    "Ingliz tili": ["Английский язык", "English"], "Rus tili": ["Русский язык", "Russian"], "Nemis tili": ["Немецкий язык", "German"], "Fransuz tili": ["Французский язык", "French"],
    "Tabiatshunoslik": ["Природоведение", "Nature studies"], "Tabiiy fanlar": ["Естественные науки", "Science"], "Tabiiy fan": ["Естествознание", "Science"], "Biologiya": ["Биология", "Biology"], "Fizika": ["Физика", "Physics"], "Kimyo": ["Химия", "Chemistry"], "Astronomiya": ["Астрономия", "Astronomy"],
    "Tarix": ["История", "History"], "O'zbekiston tarixi": ["История Узбекистана", "History of Uzbekistan"], "Jahon tarixi": ["Всемирная история", "World history"], "Geografiya": ["География", "Geography"], "Huquq": ["Право", "Law"], "Iqtisodiyot": ["Экономика", "Economics"], "Tarbiya": ["Воспитание", "Personal education"],
    "Informatika": ["Информатика", "Computer science"], "IT dasturlash": ["Программирование", "Programming"], "Dasturlash": ["Программирование", "Programming"], "Robototexnika": ["Робототехника", "Robotics"], "Texnologiya": ["Технология", "Technology"],
    "Musiqa": ["Музыка", "Music"], "Musiqa madaniyati": ["Музыка", "Music"], "Tasviriy san'at": ["Изобразительное искусство", "Art"], "Chizmachilik": ["Черчение", "Technical drawing"], "Jismoniy tarbiya": ["Физкультура", "Physical education"],
    // Darslar va boblar
    "Kasrlarni qo'shish va ayirish": ["Сложение и вычитание дробей", "Adding and subtracting fractions"], "Kasrlar": ["Дроби", "Fractions"],
    "O'qish darslaridan surdo tarjimonli o'qish": ["Уроки чтения с сурдопереводом", "Reading lessons with sign language interpretation"],
    "To be fe'llari: am, is, are": ["Глагол to be: am, is, are", "The verb to be: am, is, are"], "To be fe'li": ["Глагол to be", "The verb to be"],
    "Olmoshlar: I, you, he, she, it, we, they": ["Местоимения: I, you, he, she, it, we, they", "Pronouns: I, you, he, she, it, we, they"], "Olmoshlar": ["Местоимения", "Pronouns"],
    "Artikllar: a, an, the": ["Артикли: a, an, the", "Articles: a, an, the"], "Artikllar": ["Артикли", "Articles"],
    "These va those: bular va anavilar": ["These и those: эти и те", "These and those"], "Ko'rsatish olmoshlari": ["Указательные местоимения", "Demonstratives"],
    "Some va any": ["Some и any", "Some and any"], "Can va could": ["Can и could", "Can and could"], "Modal fe'llar": ["Модальные глаголы", "Modal verbs"],
    // Dars tavsifi
    "Namunaviy dars. Ingliz tili grammatikasi imo-ishora tilida (hind imo-ishora tili, ISL) va inglizcha yozuvlar bilan tushuntiriladi.": ["Пример урока. Английская грамматика объясняется на жестовом языке (индийский жестовый язык, ISL) и с английскими надписями.", "Sample lesson. English grammar is explained in sign language (Indian Sign Language, ISL) with English captions on screen."],
    "Video manbasi: Inclusive Mentoring Academy, YouTube. Savollar Gemini yordamida tuzilgan va video bilan solishtirib tekshirilgan.": ["Источник видео: Inclusive Mentoring Academy, YouTube. Вопросы составлены с помощью Gemini и проверены по видео.", "Video source: Inclusive Mentoring Academy, YouTube. The questions were written with Gemini and checked against the video."],
    "Video manbasi: Inclusive Mentoring Academy, YouTube. Savollar sun'iy intellekt yordamida tuzilgan va video kadrlari bilan solishtirilgan.": ["Источник видео: Inclusive Mentoring Academy, YouTube. Вопросы составлены с помощью ИИ и сверены с кадрами видео.", "Video source: Inclusive Mentoring Academy, YouTube. The questions were written with AI and checked against the video frames."],
    "Ingliz tilidagi kishilik olmoshlari imo-ishora tilida (hind imo-ishora tili, ISL) va inglizcha yozuvlar bilan tushuntiriladi.": ["Личные местоимения английского языка объясняются на жестовом языке (индийский жестовый язык, ISL) и с английскими надписями.", "English personal pronouns are explained in sign language (Indian Sign Language, ISL) with English captions on screen."],
    "Ingliz tilidagi artikllar imo-ishora tilida (hind imo-ishora tili, ISL) va inglizcha yozuvlar bilan tushuntiriladi.": ["Английские артикли объясняются на жестовом языке (индийский жестовый язык, ISL) и с английскими надписями.", "English articles are explained in sign language (Indian Sign Language, ISL) with English captions on screen."],
    "These va those so'zlarining farqi imo-ishora tilida (hind imo-ishora tili, ISL) va inglizcha yozuvlar bilan tushuntiriladi.": ["Разница между these и those объясняется на жестовом языке (индийский жестовый язык, ISL) и с английскими надписями.", "The difference between these and those is explained in sign language (Indian Sign Language, ISL) with English captions on screen."],
    "Some va any so'zlarining farqi imo-ishora tilida (hind imo-ishora tili, ISL) va inglizcha yozuvlar bilan tushuntiriladi.": ["Разница между some и any объясняется на жестовом языке (индийский жестовый язык, ISL) и с английскими надписями.", "The difference between some and any is explained in sign language (Indian Sign Language, ISL) with English captions on screen."],
    "Can va could modal fe'llarining farqi imo-ishora tilida (hind imo-ishora tili, ISL) va inglizcha yozuvlar bilan tushuntiriladi.": ["Разница между модальными глаголами can и could объясняется на жестовом языке (индийский жестовый язык, ISL) и с английскими надписями.", "The difference between the modal verbs can and could is explained in sign language (Indian Sign Language, ISL) with English captions on screen."],
    // 1. To be: sodda matn
    "Bu videoda ingliz tilidagi to be fe'llari tushuntirilgan. To be fe'llari hozirgi, o'tgan va kelasi zamonlarda har xil bo'ladi.": ["В этом видео объясняется английский глагол to be. В настоящем, прошедшем и будущем времени у него разные формы.", "This video explains the English verb to be. It has different forms in the present, past and future."],
    "Hozirgi zamon: I am, you are, he is, she is, it is, we are, they are.": ["Настоящее время: I am, you are, he is, she is, it is, we are, they are.", "Present: I am, you are, he is, she is, it is, we are, they are."],
    "O'tgan zamon: I was, you were, he was, she was, it was, we were, they were.": ["Прошедшее время: I was, you were, he was, she was, it was, we were, they were.", "Past: I was, you were, he was, she was, it was, we were, they were."],
    "Kelasi zamon: I will be, you will be, he will be, she will be, it will be, we will be, they will be.": ["Будущее время: I will be, you will be, he will be, she will be, it will be, we will be, they will be.", "Future: I will be, you will be, he will be, she will be, it will be, we will be, they will be."],
    "Bu fe'llarni ko'p mashq qiling.": ["Больше тренируйтесь с этими формами.", "Practise these forms a lot."],
    // 1. To be: savollar
    "Hozirgi zamon (PRESENT) jadvalida 'She' bilan qaysi shakl berilgan?": ["Какая форма стоит рядом с «She» в таблице настоящего времени (PRESENT)?", "Which form goes with 'She' in the PRESENT table?"],
    "O'tgan zamon (PAST) jadvalida 'We' va 'They' bilan qaysi shakl berilgan?": ["Какая форма стоит рядом с «We» и «They» в таблице прошедшего времени (PAST)?", "Which form goes with 'We' and 'They' in the PAST table?"],
    "Kelasi zamon (FUTURE) jadvalida 'I' bilan qaysi shakl berilgan?": ["Какая форма стоит рядом с «I» в таблице будущего времени (FUTURE)?", "Which form goes with 'I' in the FUTURE table?"],
    "Videoda ingliz grammatikasining qaysi mavzusi o'rgatilgan?": ["Какая тема английской грамматики объясняется в видео?", "Which English grammar topic does the video teach?"],
    "Videoda to be fe'llari nechta zamonda ko'rsatilgan?": ["В скольких временах показан глагол to be в видео?", "In how many tenses does the video show the verb to be?"],
    "Ikki zamonda": ["В двух", "In two"], "Uch zamonda": ["В трёх", "In three"], "To'rt zamonda": ["В четырёх", "In four"],
    "O'tgan zamonda (PAST) 'It' bilan qaysi shakl ishlatilgan?": ["Какая форма используется с «It» в прошедшем времени (PAST)?", "Which form is used with 'It' in the PAST?"],
    "Hozirgi zamonda (PRESENT) 'You' bilan qaysi shakl ishlatilgan?": ["Какая форма используется с «You» в настоящем времени (PRESENT)?", "Which form is used with 'You' in the PRESENT?"],
    "Videoda grammatikani yaxshi o'rganish uchun nima qilish kerak deyilgan?": ["Что, по словам из видео, нужно делать, чтобы хорошо выучить грамматику?", "What does the video say you should do to learn grammar well?"],
    "Faqat lug'at yodlash": ["Только учить слова", "Only memorise words"], "Ko'p mashq qilish": ["Много тренироваться", "Practise a lot"], "Faqat tarjima qilish": ["Только переводить", "Only translate"],
    // 2. Olmoshlar
    "Olmosh otning o'rniga ishlatiladi.": ["Местоимение используется вместо существительного.", "A pronoun is used in place of a noun."],
    "Birinchi shaxs: gapiruvchi o'zi haqida aytadi. I, we.": ["Первое лицо: говорящий говорит о себе. I, we.", "First person: the speaker talks about themselves. I, we."],
    "Misol: We are going to the park.": ["Пример: We are going to the park.", "Example: We are going to the park."],
    "Ikkinchi shaxs: gapiruvchi tinglovchiga aytadi. You.": ["Второе лицо: говорящий обращается к слушателю. You.", "Second person: the speaker talks to the listener. You."],
    "Misol: Are you both coming to the party?": ["Пример: Are you both coming to the party?", "Example: Are you both coming to the party?"],
    "Uchinchi shaxs: gapiruvchi boshqa odam yoki narsa haqida aytadi. He, she, it, they.": ["Третье лицо: говорящий говорит о другом человеке или предмете. He, she, it, they.", "Third person: the speaker talks about another person or thing. He, she, it, they."],
    "Misol: She is reading a book. Bu yerda She so'zi Sneha ismining o'rnida.": ["Пример: She is reading a book. Здесь She стоит вместо имени Sneha.", "Example: She is reading a book. Here She stands for the name Sneha."],
    "Misol: Look at the dog! It is so cute. Bu yerda It so'zi dog so'zining o'rnida.": ["Пример: Look at the dog! It is so cute. Здесь It стоит вместо слова dog.", "Example: Look at the dog! It is so cute. Here It stands for the word dog."],
    "Birinchi shaxs (FIRST PERSON) olmoshlari qaysilar?": ["Какие местоимения относятся к первому лицу (FIRST PERSON)?", "Which are the FIRST PERSON pronouns?"],
    "Tinglovchining o'ziga murojaat qilganda qaysi olmosh ishlatiladi?": ["Какое местоимение используется, когда обращаются к самому слушателю?", "Which pronoun do you use when speaking directly to the listener?"],
    "'She is reading a book' gapida She kimning o'rnida kelgan?": ["Кого заменяет She в предложении «She is reading a book»?", "Who does She stand for in 'She is reading a book'?"],
    "Qaysi qatorda faqat uchinchi shaxs olmoshlari bor?": ["В какой строке только местоимения третьего лица?", "Which line has only third person pronouns?"],
    "'My parents' o'rniga qaysi olmosh ishlatiladi?": ["Какое местоимение заменяет «My parents»?", "Which pronoun replaces 'My parents'?"],
    // 3. Artikllar
    "Artikl ot oldida turadi. Artikllar ikki xil bo'ladi.": ["Артикль стоит перед существительным. Артикли бывают двух видов.", "An article comes before a noun. There are two kinds of articles."],
    "The: aniq narsa haqida gapirganda ishlatiladi.": ["The: используется, когда говорят о конкретном предмете.", "The: used when talking about a specific thing."],
    "Misol: the sun, the moon, the Amazon River, the Himalayas, the United States.": ["Примеры: the sun, the moon, the Amazon River, the Himalayas, the United States.", "Examples: the sun, the moon, the Amazon River, the Himalayas, the United States."],
    "A va an: noaniq, bitta narsa haqida gapirganda ishlatiladi.": ["A и an: используются, когда говорят об одном неопределённом предмете.", "A and an: used when talking about one thing that is not specific."],
    "A undosh tovush oldida keladi: a book, a car, a university, a bike.": ["A ставится перед согласным звуком: a book, a car, a university, a bike.", "A comes before a consonant sound: a book, a car, a university, a bike."],
    "An unli tovush oldida keladi: an apple, an elephant, an umbrella.": ["An ставится перед гласным звуком: an apple, an elephant, an umbrella.", "An comes before a vowel sound: an apple, an elephant, an umbrella."],
    "So'z boshidagi h o'qilmasa ham an ishlatiladi.": ["An используется и тогда, когда h в начале слова не читается.", "An is also used when the h at the start of a word is silent."],
    "'sun', 'moon', 'sky' so'zlari oldida qaysi artikl ishlatiladi?": ["Какой артикль ставится перед словами «sun», «moon», «sky»?", "Which article is used before 'sun', 'moon' and 'sky'?"],
    "Undosh tovush bilan boshlangan so'z oldida qaysi artikl keladi?": ["Какой артикль ставится перед словом, которое начинается с согласного звука?", "Which article comes before a word that starts with a consonant sound?"],
    "'apple', 'elephant', 'umbrella' oldida qaysi artikl ishlatiladi?": ["Какой артикль ставится перед «apple», «elephant», «umbrella»?", "Which article is used before 'apple', 'elephant' and 'umbrella'?"],
    "Noaniq artikllar (Indefinite Articles) qaysilar?": ["Какие артикли неопределённые (Indefinite Articles)?", "Which are the indefinite articles?"],
    "A va an": ["A и an", "A and an"], "Faqat an": ["Только an", "Only an"],
    "Videoda 'university' so'zi qaysi artikl bilan berilgan?": ["С каким артиклем дано слово «university» в видео?", "Which article goes with 'university' in the video?"],
    "Daryo, dengiz va tog' nomlari bilan qaysi artikl ishlatiladi?": ["Какой артикль используется с названиями рек, морей и гор?", "Which article is used with the names of rivers, seas and mountains?"],
    // 4. These / those
    "These va those ikki yoki undan ko'p narsa haqida gapirganda ishlatiladi.": ["These и those используются, когда говорят о двух и более предметах.", "These and those are used when talking about two or more things."],
    "These: narsalar yaqinda. These are books. These are apples.": ["These: предметы близко. These are books. These are apples.", "These: the things are near. These are books. These are apples."],
    "Those: narsalar uzoqda. Those are trees. Those are houses.": ["Those: предметы далеко. Those are trees. Those are houses.", "Those: the things are far away. Those are trees. Those are houses."],
    "Takrorlash:": ["Повторим:", "Review:"], "This: bitta narsa, yaqinda.": ["This: один предмет, близко.", "This: one thing, near."], "That: bitta narsa, uzoqda.": ["That: один предмет, далеко.", "That: one thing, far away."], "These: ko'p narsa, yaqinda.": ["These: много предметов, близко.", "These: many things, near."], "Those: ko'p narsa, uzoqda.": ["Those: много предметов, далеко.", "Those: many things, far away."],
    "These qachon ishlatiladi?": ["Когда используется these?", "When do you use these?"],
    "Ko'p narsa yaqinda bo'lsa": ["Когда предметов много и они близко", "When many things are near"], "Bitta narsa uzoqda bo'lsa": ["Когда предмет один и он далеко", "When one thing is far away"], "Ko'p narsa uzoqda bo'lsa": ["Когда предметов много и они далеко", "When many things are far away"],
    "Uzoqdagi daraxtlar haqida qanday aytiladi?": ["Как сказать о деревьях, которые далеко?", "How do you talk about trees that are far away?"],
    "Bitta narsa yaqinda bo'lsa, qaysi so'z ishlatiladi?": ["Какое слово используется, если предмет один и он близко?", "Which word is used for one thing that is near?"],
    "Those qanday narsalar haqida aytiladi?": ["О каких предметах говорят those?", "What things does those refer to?"],
    "Ikki yoki undan ko'p, uzoqda": ["Два и более, далеко", "Two or more, far away"], "Bitta, yaqinda": ["Один, близко", "One, near"], "Ikki yoki undan ko'p, yaqinda": ["Два и более, близко", "Two or more, near"],
    "Olmalar yoningizda turibdi. Qanday aytasiz?": ["Яблоки лежат рядом с вами. Как вы скажете?", "The apples are next to you. What do you say?"],
    "Bitta daraxt uzoqda. Qanday aytasiz?": ["Одно дерево далеко. Как вы скажете?", "One tree is far away. What do you say?"],
    // 5. Some / any
    "Some va any narsaning miqdori yoki soni haqida gapirganda ishlatiladi.": ["Some и any используются, когда говорят о количестве или числе предметов.", "Some and any are used when talking about an amount or a number of things."],
    "Some ko'pincha darak gapda keladi. I have some books. We need some water.": ["Some чаще встречается в утвердительных предложениях. I have some books. We need some water.", "Some is mostly used in positive sentences. I have some books. We need some water."],
    "Any ko'pincha inkor va so'roq gapda keladi. I don't have any money. Are there any apples?": ["Any чаще встречается в отрицаниях и вопросах. I don't have any money. Are there any apples?", "Any is mostly used in negatives and questions. I don't have any money. Are there any apples?"],
    "Istisno: biror narsa taklif qilganda yoki so'raganda some ishlatish mumkin. Would you like some tea?": ["Исключение: когда что-то предлагают или просят, можно использовать some. Would you like some tea?", "Exception: you can use some when offering or asking for something. Would you like some tea?"],
    "'She bought ___ apples.' Bu darak gapda qaysi so'z keladi?": ["«She bought ___ apples.» Какое слово нужно в этом утвердительном предложении?", "'She bought ___ apples.' Which word fits this positive sentence?"],
    "Any ko'pincha qaysi gaplarda ishlatiladi?": ["В каких предложениях чаще используется any?", "In which sentences is any mostly used?"],
    "Inkor va so'roq gaplarda": ["В отрицаниях и вопросах", "In negatives and questions"], "Faqat darak gaplarda": ["Только в утверждениях", "Only in positive sentences"],
    "Choy taklif qilganda videoda qaysi gap berilgan?": ["Какое предложение используется в видео, когда предлагают чай?", "Which sentence does the video use to offer tea?"],
    // 6. Can / could
    "Can va could modal fe'llardir.": ["Can и could — модальные глаголы.", "Can and could are modal verbs."],
    "Can: hozir qila olish yoki imkoniyat. I can swim. She can write English. Oddiy iltimosda ham ishlatiladi: Can you help me?": ["Can: умение или возможность сейчас. I can swim. She can write English. Также используется в простой просьбе: Can you help me?", "Can: ability or possibility now. I can swim. She can write English. Also used for a simple request: Can you help me?"],
    "Could: o'tmishda qila olish. I could swim when I was young. Ehtimol: It could rain tomorrow. Muloyim iltimos: Could you please help me?": ["Could: умение в прошлом. I could swim when I was young. Вероятность: It could rain tomorrow. Вежливая просьба: Could you please help me?", "Could: ability in the past. I could swim when I was young. Possibility: It could rain tomorrow. Polite request: Could you please help me?"],
    "Hozir suza olishingizni qanday aytasiz?": ["Как сказать, что вы умеете плавать сейчас?", "How do you say that you are able to swim now?"],
    "'I could swim when I was young' gapida could nimani bildiradi?": ["Что означает could в предложении «I could swim when I was young»?", "What does could mean in 'I could swim when I was young'?"],
    "Hozirgi qobiliyatni": ["Умение сейчас", "Ability now"], "O'tmishdagi qobiliyatni": ["Умение в прошлом", "Ability in the past"], "Taqiqni": ["Запрет", "A ban"],
    "Qaysi iltimos muloyimroq?": ["Какая просьба вежливее?", "Which request is more polite?"],
    "He ___ drive a car. (hozir hayday oladi)": ["He ___ drive a car. (умеет сейчас)", "He ___ drive a car. (he is able to now)"],
    "'It could rain tomorrow' gapida could nimani bildiradi?": ["Что означает could в предложении «It could rain tomorrow»?", "What does could mean in 'It could rain tomorrow'?"],
    "Ehtimolni": ["Вероятность", "Possibility"], "Iltimosni": ["Просьбу", "A request"], "O'tmishni": ["Прошлое", "The past"]
  };
  const key = (s) => String(s).trim().replace(/[ʻʼ‘’`]/g, "'").toLowerCase();
  const M = new Map(Object.entries(D).map(([k, v]) => [key(k), v]));
  function one(s, i) {
    const k = key(s); let v = M.get(k); if (v) return v[i];
    // "Biologiya fani", "Kimyo faniga kirish" kabi nomlar
    let m = k.match(/^(.+) faniga kirish$/); if (m && (v = M.get(m[1]))) return i ? 'Introduction to ' + (/^(english|russian|german|french|uzbek)/i.test(v[1]) ? v[1] : v[1].toLowerCase()) : 'Введение в предмет «' + v[0] + '»';
    m = k.match(/^(.+) (?:fani|darslari)$/); if (m && (v = M.get(m[1]))) return v[i];
    m = k.match(/^(\d+)-sinf(?:lar)?$/); if (m) return i ? 'Grade ' + m[1] : m[1] + ' класс';
    return null;
  }
  // Kontent matnini tanlangan tilda qaytaradi (butun matn yoki satrma-satr)
  window.tc = (s) => {
    if (!s) return ''; if (LANG === 'uz') return uzq(s);
    const i = LANG === 'ru' ? 0 : 1; const w = one(s, i); if (w) return w;
    return String(s).includes('\n') ? String(s).split('\n').map(l => l.trim() ? one(l, i) || l : l).join('\n') : String(s);
  };
  window.tcHas = (s) => !!one(s, 0) && !!one(s, 1);
  window.gradeName = (g) => LANG === 'uz' ? `${g}-sinf` : LANG === 'ru' ? `${g} класс` : `Grade ${g}`;
  // 1 урок, 2 урока, 5 уроков
  window.nLessons = (n) => {
    if (LANG === 'uz') return `${n} ta dars`; if (LANG === 'en') return `${n} lesson${n === 1 ? '' : 's'}`;
    const a = n % 10, b = n % 100; return `${n} ${a === 1 && b !== 11 ? 'урок' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'урока' : 'уроков'}`;
  };
})();
