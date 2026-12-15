'use strict';
// Brauzer testi: o'qituvchi interfeysda dars joylaydi, talaba uni faqat klaviatura bilan o'tadi
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const { chromium } = require('playwright-core'); const { start } = require('./helper');
const fx = (f) => path.join(__dirname, 'fixtures', f); const SHOT = process.env.SHOTS;
let S, br, url, errors = [];
test.before(async () => { S = await start(4102); br = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] }); });
test.after(async () => { await br.close(); S.stop(); });
const page = async (vp) => { const c = await br.newContext({ viewport: vp || { width: 1366, height: 850 } }); const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e))); return p; };
const shot = (p, n) => SHOT ? p.screenshot({ path: `${SHOT}/${n}.png`, fullPage: true }) : null;
// Faqat Tab bilan kerakli elementga yetib borish
async function tabTo(p, sel, max = 120) { for (let i = 0; i < max; i++) { if (await p.evaluate(s => !!document.activeElement && document.activeElement.matches(s), sel)) return; await p.keyboard.press('Tab'); } throw new Error('klaviatura bilan yetib bo\'lmadi: ' + sel); }

test('o\'qituvchi dasturchisiz video, DOCX va savolli dars joylaydi', async () => {
  const p = await page(); await p.goto(S.base + '/#/register/teacher');
  await p.fill('#f_name', 'Sinov Ustoz'); await p.fill('#f_email', 'ustoz@test.uz'); await p.fill('#f_pass', 'parol-123'); await p.click('#authForm button');
  await p.waitForURL('**/teacher'); await p.waitForSelector('#teachSec .notice'); assert.equal(await p.locator('a[href="#/teach/new"]').count(), 0);
  await S.approveAll(); await p.reload(); await p.click('a[href="#/teach/new"]');
  await p.selectOption('#ls_g', '5'); await p.fill('#ls_s', 'Matematika'); await p.fill('#ls_c', 'Kasrlar'); await p.fill('#ls_t', 'Oddiy kasrlar'); await p.fill('#ls_x', 'Kasr butunning bir qismi.'); await p.click('#lsForm button');
  await p.waitForSelector('#rights'); await p.click('#rights');
  const up = async (k, f, done) => { await p.setInputFiles('#up_' + k, fx(f)); await p.click(`[data-up=${k}]`); await p.waitForSelector(done, { timeout: 20000 }); await p.waitForFunction(() => !document.querySelector('[data-up][disabled]')); };
  await up('video', 'lesson.webm', '.upl:has(#up_video) .ok-box'); await up('vtt', 'sub.vtt', '[data-rmf=vtt]'); await up('sign', 'lesson.webm', '[data-rmf=sign]'); await up('doc', 'darslik.docx', 'a[href^="/api/lesson-files/"]');
  const add = async (kind, at, text, n) => { if (at) await p.fill('#qt_video', at); await p.fill('#qq_' + kind, text); await p.fill(`#qo_${kind}0`, 'Birinchi'); await p.fill(`#qo_${kind}1`, 'Ikkinchi'); await p.selectOption('#qc_' + kind, '1'); await p.click(`.qForm[data-kind=${kind}] button`); await p.waitForFunction(([t, n]) => [...document.querySelectorAll('.q-list > li')].filter(x => x.textContent.includes(t)).length === n, [text, n]); };
  await add('video', '0:03', 'Video savoli', 1); for (let i = 1; i <= 3; i++) await add('test', null, 'Test savoli', i);
  await shot(p, 'editor'); await p.click('#pubBtn'); await p.waitForFunction(() => document.querySelector('#pubErr').textContent.length > 5); await p.click('#pubBtn'); await p.waitForSelector('#unpubBtn');
  url = await p.getAttribute('a[href^="#/lesson/"]', 'href'); await p.goto(S.base + '/teacher'); await p.waitForSelector('#grpForm'); await p.fill('#g_name', '5-A'); await p.click('#grpForm button'); await p.waitForSelector('.code'); await shot(p, 'teacher');
});

test('talaba darsni faqat klaviatura bilan oxirigacha o\'tadi', async () => {
  const p = await page(); const k = p.keyboard; await p.goto(S.base + '/#/register/student'); await p.waitForSelector('#f_name');
  for (const [s, v] of [['#f_name', 'Sinov Talaba'], ['#f_email', 'talaba@test.uz'], ['#f_pass', 'parol-123']]) { await tabTo(p, s); await k.type(v); }
  await k.press('Enter'); await p.waitForURL('**/student'); await p.waitForSelector('#joinForm');
  await tabTo(p, 'nav.main a[data-route=school], #menuBtn'); if (await p.evaluate(() => document.activeElement.id === 'menuBtn')) { await k.press('Enter'); await p.keyboard.down('Shift'); for (let i = 0; i < 20 && !await p.evaluate(() => document.activeElement.matches('nav.main a[data-route=school]')); i++) await k.press('Tab'); await p.keyboard.up('Shift'); }
  await k.press('Enter'); await p.waitForSelector('.course-card'); await shot(p, 'catalog'); await tabTo(p, '.course-card'); await k.press('Enter'); await p.waitForSelector('.lesson-list a'); await shot(p, 'course'); await tabTo(p, '.lesson-list a'); await k.press('Enter');
  await p.waitForSelector('#plPlay'); await tabTo(p, '#plPlay'); await k.press('Enter'); await tabTo(p, '#plSubs'); await k.press('Space'); await tabTo(p, '#plSign'); await k.press('Space');
  await p.waitForSelector('#qBox:not([hidden])', { timeout: 15000 }); await shot(p, 'question'); assert.equal(await p.evaluate(() => document.querySelector('#vid').paused), true);
  await tabTo(p, '[data-o="1"]'); await k.press('Enter'); await p.waitForSelector('#qGo'); await k.press('Enter'); await p.waitForTimeout(1500); assert.match(await p.textContent('#caps'), /Sinov subtitri/); await shot(p, 'player');
  await p.waitForFunction(() => document.querySelector('#vid').ended, null, { timeout: 30000 }); await p.waitForFunction(() => document.querySelector('#lessonProg [role=progressbar]').getAttribute('aria-valuenow') === '100', null, { timeout: 5000 });
  for (const n of [0, 1, 2]) { await tabTo(p, `#testSec fieldset:nth-of-type(${n + 1}) input`); await k.press('ArrowDown'); await k.press('Tab'); }
  await tabTo(p, '#ltForm button'); await k.press('Enter'); await p.waitForSelector('#ltRes .result'); assert.match(await p.textContent('#ltRes'), /100%/); await shot(p, 'lesson-done');
  await p.goto(S.base + '/student'); await p.waitForSelector('#joinForm'); await shot(p, 'student');
});

test('videoni oxiriga surgan talabada 100% chiqmaydi', async () => {
  const c = S.client(); await c.reg('surgan', 'student'); const p = await page({ width: 390, height: 800 });
  await p.goto(S.base + '/#/login/student'); await p.fill('#f_email', 'surgan@test.uz'); await p.fill('#f_pass', 'parol-123'); await p.click('#authForm button'); await p.waitForURL('**/student'); await p.waitForSelector('#joinForm'); await shot(p, 'm-student');
  await p.goto(S.base + '/' + url); await p.waitForSelector('#plPlay'); await p.waitForFunction(() => document.querySelector('#vid').readyState >= 1);
  await p.evaluate(() => { const s = document.querySelector('#plSeek'); s.value = 12; s.dispatchEvent(new Event('input')); }); await p.waitForTimeout(400); await p.click('#plPlay');
  await p.waitForFunction(() => document.querySelector('#vid').ended, null, { timeout: 15000 }); await p.waitForTimeout(800);
  const v = +await p.getAttribute('#lessonProg [role=progressbar]', 'aria-valuenow'); assert.ok(v > 0 && v < 40, 'foiz: ' + v); await shot(p, 'm-lesson');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'gorizontal surilish bor');
});

test('talaba o\'qituvchi sahifasiga kira olmaydi, sahifalarda JS xatosi yo\'q', async () => {
  const p = await page(); await p.goto(S.base + '/teacher'); assert.match(p.url(), /login\/teacher/); await shot(p, 'login'); await p.goto(S.base + '/'); await p.waitForSelector('.hero'); await shot(p, 'home');
  await p.click('#contrastBtn'); await shot(p, 'home-contrast'); for (const r of ['it', 'materials', 'games', 'careers']) { await p.goto(S.base + '/#/' + r); await p.waitForSelector('#main h1'); }
  assert.deepEqual(errors, []);
});
