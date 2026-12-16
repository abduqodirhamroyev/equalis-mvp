// Equalis — monitoring chegaralari. Barcha foizlar faqat shu faylda o'zgartiriladi.
'use strict';
module.exports = {
  VIDEO_WATCHED: 70,        // video shuncha foiz ko'rilsa — "ko'rilgan"
  ANSWERS_CORRECT: 70,      // javoblarning shuncha foizi to'g'ri bo'lsa — "to'g'ri"
  ANSWERED_MIN: 50,         // savollarning shundan kamiga javob berilsa — ma'lumot kam
  TEST_MASTERED: 80,        // test: o'zlashtirdi
  TEST_PARTIAL: 50,         // test: qisman (bundan past — yordam kerak)
  HELP_STREAK: 2,           // ketma-ket shuncha darsda "tushunmayapti" bo'lsa — yordam belgisi
  REWATCH_BUCKET_SEC: 10,   // qayta ko'rish shu uzunlikdagi bo'laklarda hisoblanadi
  REWATCH_MIN_SEC: 5,       // bo'lak shuncha soniya qayta ko'rilsa — "qayta ko'rgan"
  REWATCH_MIN_STUDENTS: 2,  // shuncha o'quvchi qayta ko'rgan joy o'qituvchiga chiqadi
  GROUP_STEP: 10,           // guruhning umumiy maqsadi shuncha yulduzdan oshib boradi
  BADGE_DAYS: 3,            // shuncha turli kunda dars qilsa, belgi beriladi
  BKT_MIN_ANSWERS: 200,     // pyBKT shu mavzuda shuncha javobdan keyin o'z ma'lumotimizda o'rgatiladi
  BKT_MIN_USERS: 20,        // va kamida shuncha o'quvchidan keyin
  MAX_RATE: 2               // pleyerning eng katta tezligi (server soxta vaqtni rad etadi)
};
