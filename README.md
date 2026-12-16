# Equalis — inklyuziv ta'lim platformasi (MVP)

Inklyuziv yoshlar uchun ta'lim platformasi: maktab darslari (1–11-sinflar), IT / Texnologiya darslari,
o'quv qo'llanmalar (PDF, DOC, DOCX) va qiziqarli o'yinlar. 3 tilda (o'zbek, rus, ingliz), shrift — Onest (ochiq litsenziya, `public/fonts`).

## Ishga tushirish
Node.js 22 kerak.

```bash
npm install
npm start
```

- Sayt: http://localhost:3000
- Admin panel: http://localhost:3000/admin

## Admin hisobi
Kodda standart login yoki parol yo'q. `env.example` dagi o'zgaruvchilarni kiriting (Railway: Variables bo'limi):

- `ADMIN_LOGIN`
- `ADMIN_PASSWORD` (kamida 8 belgi)

O'zgaruvchi berilgan bo'lsa, har ishga tushishda admin shu qiymatga yangilanadi, shuning uchun parolni ham shu yerda almashtiring.
Parol bazada faqat bcrypt hash ko'rinishida saqlanadi.

## pyBKT
Guruh hisobotida har o'quvchining mavzuni bilish ehtimoli pyBKT (Bayesian Knowledge Tracing) bilan hisoblanadi: `bkt.py`, `bkt.js`.
Mavzuda 200 javob va 20 o'quvchi yig'ilmaguncha model taxminiy boshlang'ich parametrlar bilan ishlaydi, keyin haqiqiy javoblarda o'rgatiladi (`thresholds.js`).
Lokal: `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`, so'ng `PYTHON=.venv/bin/python npm start`. Railway'da `Dockerfile` buni o'zi o'rnatadi.

## Testlar
```
npm install
npx playwright-core install chromium
npm test
```
`test/api.test.js` ruxsatlar, monitoring va fayl tekshiruvini, `test/e2e.test.js` brauzerda o'qituvchi dars joylashi va talaba darsni faqat klaviatura bilan o'tishini tekshiradi.

## Dars joylash va monitoring
- O'qituvchi ro'yxatdan o'tadi, admin Foydalanuvchilar bo'limida tasdiqlaydi. Keyin dars, darslik va guruhni o'zi yaratadi.
- Video (MP4, WEBM, 500 MB gacha) 4 MB li bo'laklarda yuklanadi va uzilsa davom etadi. Fayl turi ichidan tekshiriladi.
- Ko'rilgan oraliqlar bazada saqlanadi: surib o'tilgan joy hisoblanmaydi, qayta ko'rish foizni oshirmaydi.
- Barcha chegaralar `thresholds.js` faylida.
- O'qituvchi faqat o'z guruhidagi (yoki so'rovini tasdiqlagan) o'quvchilar natijasini ko'radi.

## Imkoniyatlar
- **Maktab darslari** — sinflar kesimida (1–11), har bir kursda videodarslar.
- **IT / Texnologiya** — amaliy kurslar.
- **O'quv qo'llanmalar** — faqat `.pdf`, `.doc`, `.docx` (100 MB gacha), yuklab olishlar soni hisoblanadi.
- **Qiziqarli o'yinlar** — tashqi `https://` havola yoki yuklangan `.html` o'yin (xavfsiz sandbox iframe).
- **YouTube darslari** — videodars sifatida YouTube havolasini qo'yish mumkin: video saytning o'zida ochiladi, progress ham hisoblanadi.
- **Progress** — video 100 bo'lakka bo'linadi; o'quvchi haqiqatda ko'rgan qismlar belgilanadi (oldinga sakrash hisoblanmaydi).
  Har bir dars va butun kurs necha foiz yakunlangani ko'rsatiladi, ko'rish to'xtagan joydan davom etadi.
- **Admin panel** — statistika, kurs/dars yaratish va tahrirlash, 500 MB gacha videodars yuklash (progress ko'rsatkichi bilan),
  qo'llanma va o'yin yuklash, foydalanuvchilarni ko'rish/bloklash/o'chirish, har bir o'quvchining progressi, parolni o'zgartirish.
- **Qulaylik** — shrift o'lchami, yuqori kontrast, tinch rejim (animatsiyasiz), klaviatura bilan boshqaruv.

Saytda hech qanday soxta hisob, demo kurs yoki to'qima statistika yo'q — barcha kontent admin panel orqali qo'shiladi,
bosh sahifadagi raqamlar faqat bazadagi haqiqiy ma'lumotdan olinadi.

## Kabinetlar va karyera
- **O'quvchi kabineti** — kurslar va progress, yakuniy tekshiruv, sertifikatlar (chop etish/PDF), vakansiyalarga arizalar, o'qituvchi izohlari, kuzatish so'rovlarini tasdiqlash.
- **O'qituvchi kabineti** — o'quvchini email orqali qo'shish (o'quvchi tasdiqlagach progressi ko'rinadi), yakunlash holati jadvali, o'qituvchilar uchun materiallar, dars takliflari va o'quvchiga qo'llab-quvvatlash izohlari.
- **Karyera** — inklyuziv yoshlar uchun vakansiyalar mutaxassislik va ish turi bo'yicha; arizalarni admin ko'rib chiqadi.
- **Yakuniy test** — admin har bir kurs uchun savollar qo'shadi (o'tish chegarasi 70%). Test bo'lmasa, barcha darslar yakunlangach sertifikat beriladi.
- Sertifikat haqiqiyligini `/#/certificate/<raqam>` manzili orqali tekshirish mumkin.

## Vazifalar va yozishma
- O'qituvchi tasdiqlangan o'quvchilariga (bir yoki bir nechtasiga) vazifa beradi: sarlavha, tavsif, muddat.
- Har bir vazifa ichida Telegram uslubidagi yozishma: matn, ovozli xabar, dumaloq videoxabar (60 soniyagacha), 50 MB gacha fayllar (video, audio, rasm, PDF, Word, PowerPoint, Excel, TXT, ZIP).
- O'quvchi "Vazifani topshirdim" deb belgilaydi; o'qituvchi baho (0–100) bilan qabul qiladi yoki qayta ishlashga qaytaradi.
- Fayllar faqat o'sha vazifaning o'qituvchisi va o'quvchisiga ochiladi (admin faqat statistikani ko'radi).
- Ovoz va videoni yozib olish uchun sayt HTTPS orqali ochilgan bo'lishi kerak (Railway'da shunday).

## Ma'lumotlar
Barcha ma'lumotlar `data/` papkasida: `equalis.db` (SQLite) va `uploads/` (videolar, qo'llanmalar, rasmlar, o'yinlar).
Zaxira nusxa uchun shu papkani saqlang. Boshqa joyda saqlash: `DATA_DIR=/yo'l npm start`.

## Joylashtirish (deploy)
Netlify kabi statik/serverless xostinglar katta fayl yuklash va doimiy diskni qo'llab-quvvatlamaydi.
Doimiy diskli Node.js server kerak: VPS (masalan, Ubuntu + PM2 + Nginx), Render (Persistent Disk), Railway (Volume).

Nginx ishlatilsa, katta videolar uchun:
```
client_max_body_size 510M;
proxy_request_buffering off;
```
HTTPS orqali ochilganda cookie avtomatik `secure` bo'ladi. Railway Volume ulangan bo'lsa, `DATA_DIR` berilmasa ham ma'lumot o'sha Volume'da saqlanadi.
