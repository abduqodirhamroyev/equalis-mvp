// Equalis — monitoring hisob-kitoblari (bazasiz, sof funksiyalar: testlash oson)
'use strict';
const T = require('./thresholds');

// [a,b] oraliqlarni birlashtirish: takror ko'rilgan joy ikki marta hisoblanmaydi
function merge(ranges) {
  const s = ranges.filter(r => r[1] > r[0]).map(r => [r[0], r[1]]).sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const r of s) {
    const l = out[out.length - 1];
    if (l && r[0] <= l[1] + 0.05) l[1] = Math.max(l[1], r[1]); else out.push(r);
  }
  return out;
}
const total = (ranges) => ranges.reduce((a, r) => a + r[1] - r[0], 0);
// a oralig'ining allaqachon ko'rilgan qismlari
const overlap = (ranges, [a, b]) => ranges.map(r => [Math.max(a, r[0]), Math.min(b, r[1])]).filter(r => r[1] > r[0]);

function percent(ranges, duration) {
  if (!(duration > 0)) return 0;
  const sum = total(ranges);
  if (sum >= duration - Math.min(1, duration * 0.02)) return 100; // oxirgi kadr yaxlitlanishi
  return Math.min(99, Math.floor(sum / duration * 100));
}

// Dars holati: mastered (a), not_understood (b), low_data (c), knows (d), incomplete (e)
function lessonState({ percent, total, answered, correct }) {
  const watched = percent >= T.VIDEO_WATCHED;
  const right = answered > 0 && correct / answered * 100 >= T.ANSWERS_CORRECT;
  if (watched) {
    if (!total || answered / total * 100 < T.ANSWERED_MIN) return 'low_data';
    return right ? 'mastered' : 'not_understood';
  }
  if (total > 0 && answered === total && right) return 'knows';
  return 'incomplete';
}
const testLevel = (score) => score == null ? null : score >= T.TEST_MASTERED ? 'mastered' : score >= T.TEST_PARTIAL ? 'partial' : 'help';
// states — eng yangi darsdan boshlab
const needsHelp = (states) => states.length >= T.HELP_STREAK && states.slice(0, T.HELP_STREAK).every(s => s === 'not_understood');

// Yulduzlar: ko'rgani, video savollari va dars testi uchun bittadan. Tezlik va urinishlar soni hisobga olinmaydi.
// Qiymat: true/false, darsda bunday qism bo'lmasa null
function stars({ percent, total, correct, hasTest, best }) {
  return { watch: percent >= T.VIDEO_WATCHED, answers: total ? correct === total : null, test: hasTest ? best != null && best >= T.TEST_MASTERED : null };
}
const starCount = (s) => Object.values(s).filter(x => x === true).length;
const starMax = (s) => Object.values(s).filter(x => x !== null).length;
// Guruhning umumiy maqsadi: keyingi 10 ta yulduz
const groupGoal = (n) => (Math.floor(n / T.GROUP_STEP) + 1) * T.GROUP_STEP;

module.exports = { stars, starCount, starMax, groupGoal, merge, total, overlap, percent, lessonState, testLevel, needsHelp };
