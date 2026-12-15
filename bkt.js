// Equalis — pyBKT (Python) bilan bog'lanish. Python bo'lmasa, sayt BKT ko'rsatkichisiz ishlayveradi.
'use strict';
const { execFile } = require('child_process');
const path = require('path');
const T = require('./thresholds');
const PY = process.env.PYTHON || 'python3';

let queue = Promise.resolve();
const cache = new Map();
function run(rows) {
  return new Promise((ok) => {
    const p = execFile(PY, [path.join(__dirname, 'bkt.py')], { timeout: 20000, maxBuffer: 8 << 20, env: { ...process.env, OMP_NUM_THREADS: '1', OPENBLAS_NUM_THREADS: '1' } }, (e, out, er) => {
      if (e) { console.warn('pyBKT ishlamadi:', String(er || e.message).slice(-300)); return ok(null); }
      try { ok(JSON.parse(out)); } catch (x) { ok(null); }
    });
    p.stdin.on('error', () => {});
    p.stdin.end(JSON.stringify({ rows, min_answers: T.BKT_MIN_ANSWERS, min_users: T.BKT_MIN_USERS }));
  });
}
// Bir vaqtda bitta Python jarayoni; javoblar o'zgarmagan bo'lsa, natija keshdan olinadi
exports.mastery = (rows) => {
  if (!rows.length) return Promise.resolve({});
  const key = JSON.stringify(rows);
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  const job = queue.then(async () => { if (cache.has(key)) return cache.get(key); const r = await run(rows); if (r) { if (cache.size > 50) cache.clear(); cache.set(key, r); } return r; });
  queue = job.catch(() => {});
  return job;
};
