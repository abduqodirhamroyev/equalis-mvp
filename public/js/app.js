// Equalis — ommaviy sayt (hash-router asosidagi SPA)
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const main = $('#main');
  let ME = { user: null, isAdmin: false };
  const STU = () => !!(ME.user && ME.user.role === 'student');

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtSize = (b) => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';

  let routeId = 0;
  async function api(url, opts = {}) {
    const rid = routeId;
    const res = await fetch(url, { credentials: 'same-origin', headers: opts.body ? { 'Content-Type': 'application/json' } : {}, ...opts });
    let data = null; try { data = await res.json(); } catch (e) {}
    // Foydalanuvchi boshqa sahifaga o'tib ketgan bo'lsa, eski javob e'tiborsiz qoldiriladi
    if (rid !== routeId) { const err = new Error('stale'); err.stale = true; throw err; }
    if (!res.ok) { const err = new Error((data && data.error) || 'generic'); err.status = res.status; err.data = data; throw err; }
    return data;
  }
  const errText = (e) => I18N[LANG]['err_' + e.message] ? t('err_' + e.message) : t('err_generic');

  // ---------- Ikonkalar ----------
  const IC = {
    school: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/></svg>',
    it: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="m9 9-2 2 2 2M15 9l2 2-2 2M8 21h8M12 17v4"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
    game: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15 12h.01M18 13h.01"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    lang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-7.5 7-13a7 7 0 0 0-14 0c0 5.5 7 13 7 13Z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
    smile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>'
  };

  // ---------- Qulaylik sozlamalari ----------
  let prefs = (() => { try { return JSON.parse(localStorage.getItem('eq_prefs')) || {}; } catch (e) { return {}; } })();
  const savePrefs = () => { try { localStorage.setItem('eq_prefs', JSON.stringify(prefs)); } catch (e) {} };
  function applyPrefs() {
    document.documentElement.style.setProperty('--fs', (prefs.fs || 18) + 'px');
    document.body.classList.toggle('contrast', !!prefs.contrast);
    document.body.classList.toggle('calm', !!prefs.calm);
    $('#contrastBtn').setAttribute('aria-pressed', !!prefs.contrast);
    $('#calmBtn').setAttribute('aria-pressed', !!prefs.calm);
  }
  $('#fsUp').onclick = () => { prefs.fs = Math.min(26, (prefs.fs || 18) + 2); savePrefs(); applyPrefs(); };
  $('#fsDown').onclick = () => { prefs.fs = Math.max(14, (prefs.fs || 18) - 2); savePrefs(); applyPrefs(); };
  $('#contrastBtn').onclick = () => { prefs.contrast = !prefs.contrast; savePrefs(); applyPrefs(); };
  $('#calmBtn').onclick = () => { prefs.calm = !prefs.calm; savePrefs(); applyPrefs(); };
  applyPrefs();
  // Hisobdagi qulayliklar (sokin ko'rinish, kontrast) har qurilmada bir marta qo'llanadi
  function applyNeeds(n) { prefs.calm = n.includes('calm'); prefs.contrast = n.includes('contrast'); if (ME.user) prefs.forUser = ME.user.id; savePrefs(); applyPrefs(); }

  document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { setLang(b.dataset.lang); translateStatic(); route(); });
  $('#menuBtn').onclick = () => { const n = $('#mainNav'); const o = n.classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); };
  $('#year').textContent = new Date().getFullYear();
  $('#backTop').onclick = (e) => { e.preventDefault(); window.scrollTo(0, 0); $('#main').focus(); };

  function translateStatic() {
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); el.title = t(el.dataset.i18nAria); });
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === LANG));
    renderAuth();
  }

  function renderAuth() {
    const a = $('#authArea');
    if (ME.user) {
      a.innerHTML = `<a class="btn btn-ghost btn-sm" data-cabinet href="/${ME.user.role}" title="${esc(t('role_' + ME.user.role))}">${esc(t('nav_dashboard'))}</a>
                     <button class="btn btn-primary btn-sm" id="logoutBtn">${esc(t('logout'))}</button>`;
      $('#logoutBtn').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); location.href = '/'; };
    } else {
      a.innerHTML = `<a class="btn btn-ghost btn-sm" href="#/login">${esc(t('login'))}</a>
                     <a class="btn btn-primary btn-sm" href="#/register">${esc(t('register'))}</a>`;
    }
  }

  // ---------- Umumiy komponentlar ----------
  const emptyBox = (key) => `<div class="empty">${IC.box}<p>${esc(t(key))}</p></div>`;
  const pageHead = (title, sub, crumbs = '') => `<div class="page-head"><div class="container">${crumbs}<h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div>`;
  const progressBar = (p, label) => `<div><div class="progress-row"><span>${esc(label || t('progress'))}</span><b>${p}%</b></div><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-label="${esc(label || t('progress'))}"><span style="width:${p}%"></span></div></div>`;

  function courseCard(c) {
    const p = c.progress || { total: 0, percent: 0 };
    const badge = c.category === 'school' && c.grade ? `<span class="badge">${c.grade}-${esc(t('grade'))}</span>` : '';
    const cover = c.cover ? `<img src="/media/${esc(c.cover)}" alt="">` : `<span aria-hidden="true">${esc(c.grade || tf(c, 'title'))}</span>`;
    return `<a class="card course-card" href="#/course/${c.id}">
      <div class="course-cover">${cover}${badge}</div>
      <div class="course-body">
        <h3>${esc(tf(c, 'title'))}</h3>
        <div class="meta">${c.subject && c.subject !== tf(c, 'title') ? esc(c.subject) + ', ' : ''}${p.total} ${esc(t('lessons'))}</div>
        ${STU() && p.total ? progressBar(p.percent) : ''}
      </div></a>`;
  }

  // ---------- Sahifalar ----------
  async function pageHome() {
    let s = { courses: 0, lessons: 0, materials: 0, games: 0 }, grades = [];
    try { [s, grades] = await Promise.all([api('/api/stats'), api('/api/grades')]); } catch (e) { if (e.stale) throw e; }
    const n = Object.fromEntries(grades.map(g => [g.grade, g.c]));
    // Bosh sahifaning asosiy ishi: o'quvchi sinfini tanlab, darsga o'tadi
    const tiles = Array.from({ length: 11 }, (_, i) => i + 1).map(g => `<li><a class="gr ${n[g] ? 'has' : ''}" href="#/school/${g}"><b>${g}</b><span class="${n[g] ? '' : 'sr-only'}">${esc(n[g] ? n[g] + ' ' + t('h_subjects') : t('h_soon'))}</span></a></li>`).join('');
    // Sonlar faqat bazadan; nol bo'lsa ko'rsatilmaydi
    const rows = [['it', 'nav_it', 'offer_it_d', 0], ['materials', 'nav_materials', 'offer_mat_d', s.materials], ['games', 'nav_games', 'offer_games_d', s.games], ['careers', 'nav_careers', 'offer_career_d', 0]]
      .map(([r, k, d, c]) => `<li><a href="#/${r}"><b>${esc(t(k))}</b><span>${esc(t(d))}</span>${c ? `<em>${c}</em>` : ''}</a></li>`).join('');
    const tools = [1, 2, 3, 4, 5].map(i => `<div><dt>${esc(t('h_p' + i + '_t'))}</dt><dd>${esc(t('h_p' + i + '_d'))}</dd></div>`).join('');
    main.innerHTML = `
      <section class="hero home-hero"><div class="container">
        <h1 class="sr-only">${esc(t('h_title'))}</h1>
        <figure class="quote"><blockquote>${esc(t('h_quote'))}</blockquote><figcaption><b>${esc(t('h_quote_by'))}</b><span>${esc(t('h_quote_src'))}</span></figcaption></figure>
        <h2 id="grT">${esc(t('h_pick'))}</h2><ul class="grades" aria-labelledby="grT">${tiles}</ul>
      </div></section>
      <section class="home-sec"><div class="container split"><h2>${esc(t('h_more'))}</h2><ul class="rows">${rows}</ul></div></section>
      <section class="home-sec tint"><div class="container split"><div><h2>${esc(t('h_tools'))}</h2><p>${esc(t('h_try'))}</p>
        <div class="try" role="group" aria-label="${esc(t('a11y_title'))}"><button type="button" class="btn btn-ghost" data-try="fsUp">${esc(t('a11y_bigger'))}</button><button type="button" class="btn btn-ghost" data-try="contrastBtn">${esc(t('a11y_contrast'))}</button><button type="button" class="btn btn-ghost" data-try="calmBtn">${esc(t('a11y_calm'))}</button></div></div>
        <dl class="tools">${tools}</dl></div></section>
      <section class="home-sec"><div class="container roles">${['student', 'teacher'].map(r => `<div><h2>${esc(t('h_' + r + '_t'))}</h2><p>${esc(t('h_' + r + '_d'))}</p>${ME.user ? '' : `<a class="btn ${r === 'student' ? 'btn-primary' : 'btn-ghost'}" href="#/register/${r}">${esc(t('h_' + r + '_b'))}</a>`}</div>`).join('')}</div></section>`;
    main.querySelectorAll('[data-try]').forEach(b => { const o = $('#' + b.dataset.try); const sync = () => { if (o.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', o.getAttribute('aria-pressed')); }; sync(); b.onclick = () => { o.click(); sync(); }; });
  }

  async function pageSchool(grade) {
    const [grades, courses] = await Promise.all([api('/api/grades'), api('/api/courses?category=school' + (grade ? '&grade=' + grade : ''))]);
    const counts = Object.fromEntries(grades.map(g => [g.grade, g.c]));
    const chips = [`<button class="chip" data-g="" aria-pressed="${!grade}">${esc(t('all_grades'))}</button>`]
      .concat(Array.from({ length: 11 }, (_, i) => i + 1).map(g =>
        `<button class="chip" data-g="${g}" aria-pressed="${grade === g}">${g}-${esc(t('grade'))}${counts[g] ? ` <small>(${counts[g]})</small>` : ''}</button>`)).join('');
    main.innerHTML = pageHead(t('school_title'), t('school_sub')) + `<div class="container">
      <div class="filters" role="group">${chips}</div>
      ${courses.length ? `<div class="grid g3">${courses.map(courseCard).join('')}</div>` : emptyBox('empty_courses')}</div>`;
    main.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { location.hash = b.dataset.g ? '#/school/' + b.dataset.g : '#/school'; });
  }

  async function pageIT() {
    const courses = await api('/api/courses?category=it');
    main.innerHTML = pageHead(t('it_title'), t('it_sub')) + `<div class="container">
      ${courses.length ? `<div class="grid g3">${courses.map(courseCard).join('')}</div>` : emptyBox('empty_courses')}</div>`;
  }

  async function pageCourse(id) {
    const c = await api('/api/courses/' + id);
    const back = c.category === 'school' ? ['#/school' + (c.grade ? '/' + c.grade : ''), t('nav_school')] : ['#/it', t('nav_it')];
    const firstUnfinished = c.lessons.find(l => l.percent < 90) || c.lessons[0];
    const list = c.lessons.map((l, i) => `${l.chapter && l.chapter !== (c.lessons[i - 1] || {}).chapter ? `<li class="chapter"><h3>${esc(l.chapter)}</h3></li>` : ''}<li class="${l.percent >= 90 ? 'done' : ''}"><a href="#/lesson/${l.id}">
        <span class="n">${l.percent >= 90 ? '✓' : i + 1}</span>
        <span class="info"><b>${esc(tf(l, 'title'))}</b><br><small>${STU() ? l.percent + '% ' + esc(t('completed')) : (l.youtube_id ? 'YouTube' : l.video_size ? fmtSize(l.video_size) : '')}</small></span></a></li>`).join('');
    main.innerHTML = pageHead(tf(c, 'title'), tf(c, 'desc'), `<div class="crumbs"><a href="${back[0]}">← ${esc(back[1])}</a></div>`) + `
      <div class="container"><div class="player-layout">
        <div class="card">
          <h2 style="font-size:1.5rem">${esc(t('course_lessons'))}</h2>
          ${c.lessons.length ? `<ul class="lesson-list">${list}</ul>` : emptyBox('empty_lessons')}
        </div>
        <aside class="card">
          ${c.category === 'school' && c.grade ? `<p class="meta">${c.grade}-${esc(t('grade'))}${c.subject ? ' · ' + esc(c.subject) : ''}</p>` : (c.subject ? `<p class="meta">${esc(c.subject)}</p>` : '')}
          <p class="meta">${c.progress.total} ${esc(t('lessons'))}</p>
          ${STU() ? `<div class="prog-box" style="margin:16px 0"><div class="ring" style="--p:${c.progress.percent}"><b>${c.progress.percent}%</b></div>
              <div><b>${esc(t('course_progress'))}</b><br><span class="meta">${c.progress.completed}/${c.progress.total} ${esc(t('completed'))}</span></div></div>`
            : (ME.user ? `<div class="notice">${esc(t('progress_for_students'))}</div>` : `<div class="notice">${esc(t('login_to_track'))} <a href="#/login">${esc(t('login'))}</a></div>`)}
          ${firstUnfinished ? `<a class="btn btn-primary" style="width:100%" href="#/lesson/${firstUnfinished.id}">${esc(c.progress.percent > 0 ? t('continue') : t('start'))}</a>` : ''}
          <div id="compBox"></div>
        </aside>
      </div></div>`;
    if (STU() && c.lessons.length && window.EQ_PORTAL) window.EQ_PORTAL.completionBox(c, $('#compBox'));
  }

  let activeTracker = null; // pleyer yopilganda ko'rish natijasi saqlanadi

  async function pageMaterials(type) {
    const items = await api('/api/materials' + (type ? '?type=' + type : ''));
    const chips = [['', t('all_types')], ['pdf', 'PDF'], ['doc', 'DOC'], ['docx', 'DOCX']]
      .map(([v, l]) => `<button class="chip" data-t="${v}" aria-pressed="${(type || '') === v}">${esc(l)}</button>`).join('');
    const cards = items.map(m => `<div class="card mat-card">
        <div class="file-badge ${esc(m.file_type)}" aria-hidden="true">${esc(m.file_type)}</div>
        <div class="body"><h3>${esc(tf(m, 'title'))}</h3>
          ${tf(m, 'desc') ? `<p>${esc(tf(m, 'desc'))}</p>` : ''}
          <div class="meta" style="margin:8px 0">${m.grade ? m.grade + '-' + esc(t('grade')) + ' · ' : ''}${m.subject ? esc(m.subject) + ' · ' : ''}${fmtSize(m.file_size)} · ${m.downloads} ${esc(t('downloads'))}</div>
          <a class="btn btn-primary btn-sm" href="/api/materials/${m.id}/download">${esc(t('download'))}</a>
        </div></div>`).join('');
    main.innerHTML = pageHead(t('materials_title'), t('materials_sub')) + `<div class="container">
      <div class="filters">${chips}</div>
      ${items.length ? `<div class="grid g2">${cards}</div>` : emptyBox('empty_materials')}</div>`;
    main.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { location.hash = b.dataset.t ? '#/materials/' + b.dataset.t : '#/materials'; });
  }

  const GAME_ICONS = { memory: '🃏', sequence: '🔺', missing: '🔍', star: '⭐', odd: '🐱', numbers: '🔢', sort: '🧺', count: '🍎', pattern: '🧩', word: '🔤', maze: '🐢', breathe: '🌿' };
  const gameIcon = (g) => { const m = (g.url || '').match(/^\/games\/([\w-]+)\.html$/); return m ? GAME_ICONS[m[1]] : null; };
  async function pageGames() {
    const items = await api('/api/games');
    const cards = items.map(g => `<a class="card course-card" href="#/game/${g.id}">
        <div class="course-cover" data-game>${g.cover ? `<img src="/media/${esc(g.cover)}" alt="">` : (gameIcon(g) ? `<span aria-hidden="true" style="font-size:4.5rem">${gameIcon(g)}</span>` : `<span aria-hidden="true" style="width:64px">${IC.game}</span>`)}</div>
        <div class="course-body"><h3>${esc(tf(g, 'title'))}</h3>${tf(g, 'desc') ? `<p class="meta">${esc(tf(g, 'desc'))}</p>` : ''}<span class="btn btn-amber btn-sm" style="align-self:flex-start;margin-top:auto">${esc(t('play'))}</span></div></a>`).join('');
    main.innerHTML = pageHead(t('games_title'), t('games_sub')) + `<div class="container">
      ${items.length ? `<div class="grid g3">${cards}</div>` : emptyBox('empty_games')}</div>`;
  }

  async function pageGame(id) {
    const g = await api('/api/games/' + id);
    main.innerHTML = pageHead(tf(g, 'title'), tf(g, 'desc'), `<div class="crumbs"><a href="#/games">← ${esc(t('nav_games'))}</a></div>`) +
      `<div class="container"><iframe class="game-frame" src="${esc(g.play_url.startsWith('/') ? g.play_url + '?lang=' + LANG : g.play_url)}" title="${esc(tf(g, 'title'))}" sandbox="allow-scripts allow-pointer-lock" allow="fullscreen" referrerpolicy="no-referrer"></iframe></div>`;
  }

  // Portal sahifalari (portal.js) uchun umumiy yordamchilar
  window.EQ = {
    applyNeeds,
    api, esc, t, tf: (o, f) => tf(o, f), $, IC, emptyBox, pageHead, progressBar, courseCard, fmtSize, errText,
    main: () => main, me: () => ME, setMe: (m) => { ME = m; renderAuth(); }, renderAuth, go: (h) => { location.hash = h; }
  };

  // ---------- Router ----------
  async function route() {
    routeId++;
    if (activeTracker) { activeTracker(); activeTracker = null; }
    const parts = (location.hash.replace(/^#\/?/, '').split('?')[0] || '').split('/').filter(Boolean);
    const [p, arg] = parts;
    document.querySelectorAll('nav.main a').forEach(a => a.classList.toggle('active', a.dataset.route === (p || (location.pathname === '/' ? 'home' : ''))));
    $('#mainNav').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false');
    const rid = routeId;
    main.innerHTML = `<div class="loading">${esc(t('loading'))}</div>`;
    try {
      switch (p) {
        case undefined: if (['/student', '/teacher'].includes(location.pathname)) await window.EQ_PORTAL.routes.dashboard(); else await pageHome(); break;
        case 'school': await pageSchool(arg ? parseInt(arg, 10) : null); break;
        case 'it': await pageIT(); break;
        case 'course': await pageCourse(arg); break;
        case 'lesson': await window.EQ_LEARN.lessonPage(arg, (f) => { activeTracker = f; }); break;
        case 'materials': await pageMaterials(arg); break;
        case 'games': await pageGames(); break;
        case 'game': await pageGame(arg); break;
        default:
          if (window.EQ_PORTAL && window.EQ_PORTAL.routes[p]) { await window.EQ_PORTAL.routes[p](arg, parts); break; }
          main.innerHTML = `<div class="container">${emptyBox('not_found')}</div>`;
      }
    } catch (e) {
      if (e.stale) return;
      main.innerHTML = `<div class="container" style="padding-top:40px">${emptyBox(e.status === 404 ? 'not_found' : 'err_generic')}</div>`;
    }
    if (rid !== routeId) return;
    window.scrollTo(0, 0);
    // Ekran o'quvchi uchun: yangi sahifa nomi e'lon qilinadi
    const h = main.querySelector('h1'); document.title = (h && p ? h.textContent + ' — ' : '') + "Equalis";
    if (routed) main.focus({ preventScroll: true }); routed = true;
  }
  let routed = false;
  window.addEventListener('hashchange', route);

  (async function init() {
    try { ME = await api('/api/me'); } catch (e) {}
    if (ME.user && prefs.forUser !== ME.user.id) applyNeeds(ME.user.needs);
    translateStatic();
    route();
  })();
})();
