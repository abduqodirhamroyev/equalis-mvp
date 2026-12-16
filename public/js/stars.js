// Equalis — yulduzlar: faqat ko'z va tebranish orqali bildiriladi, ovoz ishlatilmaydi
(function () {
  'use strict';
  const E = window.EQ; const { api, esc, t, $ } = E;
  const fill = (k, v) => t(k).replace(/\{(\w)\}/g, (_, x) => v[x]);
  const STAR = '<path d="M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.8L12 17.7 5.9 21l1.2-6.8-5-4.8 6.9-.9z"/>';
  // Olingan yulduz to'ldirilgan, olinmagani faqat chiziq: farq rangga bog'liq emas
  const star = (on) => `<svg class="star ${on ? 'on' : ''}" viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`;
  const BADGE = {
    full: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    retry: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 3v4h-4"/>',
    asked: '<path d="M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .8-1 1.7M12 17.5v.1"/>',
    days: '<path d="M5 6h14v14H5zM5 10h14M9 3v4M15 3v4"/>'
  };
  const bar = (n, m) => `<div class="group-bar" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<span class="${i < Math.floor(n / m * 10) ? 'on' : ''}"></span>`).join('')}</div>`;
  const groupGoal = (g) => `${bar(g.stars, g.goal)}<p><b>${esc(fill('s_goal', { n: g.stars, m: g.goal, k: g.goal - g.stars }))}</b></p>`;

  const word = (n) => LANG === 'ru' ? (n % 10 === 1 && n % 100 !== 11 ? 'звезда' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'звезды' : 'звёзд') : LANG === 'en' && n === 1 ? 'star' : t('s_total');

  // Talaba kabineti
  async function section(el) {
    const d = await api('/api/me/stars');
    el.innerHTML = `<section class="stars-sec"><div class="stars-top"><p class="stars-n">${star(true)}<b>${d.total}</b> <span>${esc(word(d.total))}</span></p><div><h2>${esc(t('s_title'))}</h2><p>${esc(t('s_lead'))}</p></div></div>
      <h3>${esc(t('s_badges'))}</h3><ul class="badges">${Object.entries(d.badges).map(([k, on]) => `<li class="${on ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true">${BADGE[k]}</svg><div><b>${esc(t('b_' + k))}</b><span>${esc(t('b_' + k + '_d'))}</span><small>${on ? '✓ ' : ''}${esc(t(on ? 'b_got' : 'b_todo'))}</small></div></li>`).join('')}</ul>
      ${d.groups.map(g => `<div class="group-goal"><h3>${esc(t('s_group'))}: ${esc(g.name)}</h3>${groupGoal(g)}<p class="meta">${esc(t('s_group_hint'))}</p></div>`).join('')}</section>`;
  }

  // Dars sahifasi: uchta yulduz, yangi olingani ko'rinib chiqadi
  function lesson(el, l) {
    const hasV = l.questions.some(q => q.kind === 'video'), hasT = l.questions.some(q => q.kind === 'test');
    let prev = null, busy = false, again = false;
    const draw = (p, fresh) => {
      const keys = Object.keys(p).filter(k => p[k] !== null), n = keys.filter(k => p[k]).length;
      el.innerHTML = `<h2>${esc(t('s_lesson'))}</h2><ul class="lesson-stars">${keys.map(k => `<li class="${p[k] ? 'on' : ''} ${fresh.includes(k) ? 'fresh' : ''}">${star(p[k])}<span>${esc(t('s_' + k))}</span></li>`).join('')}</ul><p class="sr-only" role="status">${fresh.length ? esc(t('s_new')) + ' ' : ''}${esc(fill('s_of', { n, m: keys.length }))}</p>`;
    };
    async function refresh() {
      if (busy) { again = true; return; } busy = true;
      try {
        const d = await api('/api/me/stars'); if (!el.isConnected) return;
        const x = d.lessons.find(y => y.id === l.id), p = x ? x.parts : { watch: false, answers: hasV ? false : null, test: hasT ? false : null };
        const fresh = prev ? Object.keys(p).filter(k => p[k] && !prev[k]) : [];
        draw(p, fresh); prev = p; if (fresh.length) celebrate();
      } catch (e) { /* yulduzlar ko'rinmasa ham dars ishlayveradi */ }
      finally { busy = false; if (again) { again = false; refresh(); } }
    }
    refresh(); return refresh;
  }

  const buzz = (p) => { try { if (navigator.vibrate && !document.body.classList.contains('calm')) navigator.vibrate(p); } catch (e) {} };
  function celebrate() {
    const o = document.querySelector('.star-pop'); if (o) o.remove();
    const d = document.createElement('div'); d.className = 'star-pop'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = `${star(true)}<b>${esc(t('s_new'))}</b>`;
    // To'liq ekranda faqat pleyer ko'rinadi, shuning uchun uning ichiga qo'yiladi
    (document.fullscreenElement || document.querySelector('.fake-full') || document.body).appendChild(d); buzz([60, 50, 60, 50, 140]); setTimeout(() => d.remove(), 2600);
  }
  // Javob natijasi: to'g'ri — ikki qisqa, xato — bitta uzun tebranish
  const answer = (ok) => buzz(ok ? [60, 60, 60] : [220]);
  window.EQ_STARS = { section, lesson, answer, groupGoal };
})();
