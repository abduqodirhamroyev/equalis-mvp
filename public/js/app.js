// Equalis — ommaviy sayt (hash-router asosidagi SPA)
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const main = $('#main');
  let ME = { user: null, isAdmin: false };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtSize = (b) => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';

  let routeId = 0;
  async function api(url, opts = {}) {
    const rid = routeId;
    const res = await fetch(url, { credentials: 'same-origin', headers: opts.body ? { 'Content-Type': 'application/json' } : {}, ...opts });
    let data = null; try { data = await res.json(); } catch (e) {}
    // Foydalanuvchi boshqa sahifaga o'tib ketgan bo'lsa, eski javob e'tiborsiz qoldiriladi
    if (rid !== routeId) { const err = new Error('stale'); err.stale = true; throw err; }
    if (!res.ok) { const err = new Error((data && data.error) || 'generic'); err.status = res.status; throw err; }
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
  const prefs = (() => { try { return JSON.parse(localStorage.getItem('eq_prefs')) || {}; } catch (e) { return {}; } })();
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
      a.innerHTML = `<a class="btn btn-ghost btn-sm" href="#/profile">${esc(t('nav_profile'))}</a>
                     <button class="btn btn-primary btn-sm" id="logoutBtn">${esc(t('logout'))}</button>`;
      $('#logoutBtn').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); ME.user = null; renderAuth(); location.hash = '#/'; };
    } else {
      a.innerHTML = `<a class="btn btn-ghost btn-sm" href="#/login">${esc(t('login'))}</a>
                     <a class="btn btn-primary btn-sm" href="#/register">${esc(t('register'))}</a>`;
    }
  }

  // ---------- Umumiy komponentlar ----------
  const emptyBox = (key) => `<div class="empty">${IC.box}<p>${esc(t(key))}</p></div>`;
  const pageHead = (title, sub, crumbs = '') => `<div class="page-head"><div class="container">${crumbs}<h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div>`;
  const progressBar = (p, label) => `<div><div class="progress-row"><span>${esc(label || t('progress'))}</span><b>${p}%</b></div><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><span style="width:${p}%"></span></div></div>`;

  function courseCard(c) {
    const p = c.progress || { total: 0, percent: 0 };
    const badge = c.category === 'school' && c.grade ? `<span class="badge">${c.grade}-${esc(t('grade'))}</span>` : '';
    const cover = c.cover ? `<img src="/media/${esc(c.cover)}" alt="">` : `<span aria-hidden="true">${esc((tf(c, 'title') || '?').charAt(0))}</span>`;
    return `<a class="card course-card" href="#/course/${c.id}">
      <div class="course-cover">${cover}${badge}</div>
      <div class="course-body">
        <h3>${esc(tf(c, 'title'))}</h3>
        <div class="meta">${c.subject ? esc(c.subject) + ' · ' : ''}${p.total} ${esc(t('lessons'))}</div>
        ${ME.user && p.total ? progressBar(p.percent) : ''}
      </div></a>`;
  }

  // ---------- Sahifalar ----------
  async function pageHome() {
    let s = { courses: 0, lessons: 0, materials: 0, games: 0 };
    try { s = await api('/api/stats'); } catch (e) { if (e.stale) throw e; }
    // Faqat haqiqiy (bazadagi) raqamlar ko'rsatiladi
    const statItems = [['courses', 'stat_courses'], ['lessons', 'stat_lessons'], ['materials', 'stat_materials'], ['games', 'stat_games']]
      .filter(([k]) => s[k] > 0).map(([k, l]) => `<div class="stat"><b>${s[k]}</b><span>${esc(t(l))}</span></div>`).join('');

    const problems = [1, 2, 3, 4, 5, 6].map((i) => {
      const ic = [IC.doc, IC.lang, IC.pin, IC.chart, IC.it, IC.smile][i - 1];
      return `<div class="card"><div class="icon">${ic}</div><h3>${esc(t('problem_' + i + '_t'))}</h3><p>${esc(t('problem_' + i + '_d'))}</p></div>`;
    }).join('');

    const offers = [['school', 'offer_school', IC.school, 'c1'], ['it', 'offer_it', IC.it, 'c2'], ['materials', 'offer_mat', IC.book, 'c3'], ['games', 'offer_games', IC.game, 'c4']]
      .map(([r, k, ic, cls]) => `<div class="card offer-card ${cls}"><div class="icon">${ic}</div><h3>${esc(t(k + '_t'))}</h3><p>${esc(t(k + '_d'))}</p>
        <div class="tags">${t(k + '_tags').split('|').map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div>
        <a class="more" href="#/${r}">${esc(t('learn_more'))} →</a></div>`).join('');

    const journey = [1, 2, 3, 4, 5, 6].map(i => `<div class="card"><h3>${esc(t('journey_' + i + '_t'))}</h3><p>${esc(t('journey_' + i + '_d'))}</p></div>`).join('');

    main.innerHTML = `
      <section class="hero"><div class="container">
        <div>
          <span class="kicker">${esc(t('hero_kicker'))}</span>
          <h1>${esc(t('hero_title'))}</h1>
          <p class="lead">${esc(t('hero_text'))}</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="${ME.user ? '#/school' : '#/register'}">${esc(t('hero_cta'))}</a>
            <button type="button" class="btn btn-ghost" id="toOffer">${esc(t('hero_cta2'))}</button>
          </div>
          ${statItems ? `<div class="stats">${statItems}</div>` : ''}
        </div>
        <div class="hero-card" aria-hidden="true">
          <h3>${esc(t('hero_card_title'))}</h3>
          <div class="hero-step"><span class="num">1</span><span>${esc(t('hero_card_1'))}</span></div>
          <div class="hero-step"><span class="num">2</span><span>${esc(t('hero_card_2'))}</span></div>
          <div class="hero-step"><span class="num">3</span><span>${esc(t('hero_card_3'))}</span></div>
          <div class="mini-bar"><span></span></div>
        </div>
      </div></section>

      <section class="block alt"><div class="container">
        <div class="section-head center"><span class="kicker">${esc(t('problem_kicker'))}</span><h2>${esc(t('problem_title'))}</h2></div>
        <div class="grid g3">${problems}</div>
      </div></section>

      <section class="block" id="offer"><div class="container">
        <div class="section-head center"><span class="kicker">${esc(t('offer_kicker'))}</span><h2>${esc(t('offer_title'))}</h2></div>
        <div class="grid g4">${offers}</div>
      </div></section>

      <section class="block alt"><div class="container">
        <div class="section-head"><span class="kicker">${esc(t('journey_kicker'))}</span><h2>${esc(t('journey_title'))}</h2></div>
        <div class="grid g3 journey">${journey}</div>
      </div></section>

      <section class="block"><div class="container"><div class="phil">
        <span class="kicker">${esc(t('phil_kicker'))}</span><h2>${esc(t('phil_title'))}</h2>
        <div class="grid g3" style="margin-top:28px">
          ${[1, 2, 3].map(i => `<div><h3>${esc(t('phil_' + i + '_t'))}</h3><p>${esc(t('phil_' + i + '_d'))}</p></div>`).join('')}
        </div>
      </div></div></section>

      <section class="block" style="padding-top:0"><div class="container">
        <div class="section-head"><span class="kicker">${esc(t('a11y_kicker'))}</span><h2>${esc(t('a11y_sec_title'))}</h2></div>
        <ul class="checklist">${[1, 2, 3, 4, 5, 6].map(i => `<li>${esc(t('a11y_f' + i))}</li>`).join('')}</ul>
      </div></section>

      <section class="block" style="padding-top:0"><div class="container"><div class="cta">
        <h2>${esc(t('cta_title'))}</h2><p>${esc(t('cta_text'))}</p>
        <a class="btn btn-amber" href="${ME.user ? '#/school' : '#/register'}">${esc(ME.user ? t('hero_cta') : t('register'))}</a>
      </div></div></section>`;
    $('#toOffer').onclick = () => { const o = $('#offer'); o.scrollIntoView(); o.querySelector('a').focus({ preventScroll: true }); };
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
    const list = c.lessons.map((l, i) => `<li class="${l.percent >= 90 ? 'done' : ''}"><a href="#/lesson/${l.id}">
        <span class="n">${l.percent >= 90 ? '✓' : i + 1}</span>
        <span class="info"><b>${esc(tf(l, 'title'))}</b><br><small>${ME.user ? l.percent + '% ' + esc(t('completed')) : (l.youtube_id ? 'YouTube' : fmtSize(l.video_size))}</small></span></a></li>`).join('');
    main.innerHTML = pageHead(tf(c, 'title'), tf(c, 'desc'), `<div class="crumbs"><a href="${back[0]}">← ${esc(back[1])}</a></div>`) + `
      <div class="container"><div class="player-layout">
        <div class="card">
          <h2 style="font-size:1.5rem">${esc(t('course_lessons'))}</h2>
          ${c.lessons.length ? `<ul class="lesson-list">${list}</ul>` : emptyBox('empty_lessons')}
        </div>
        <aside class="card">
          ${c.category === 'school' && c.grade ? `<p class="meta">${c.grade}-${esc(t('grade'))}${c.subject ? ' · ' + esc(c.subject) : ''}</p>` : (c.subject ? `<p class="meta">${esc(c.subject)}</p>` : '')}
          <p class="meta">${c.progress.total} ${esc(t('lessons'))}</p>
          ${ME.user ? `<div class="prog-box" style="margin:16px 0"><div class="ring" style="--p:${c.progress.percent}"><b>${c.progress.percent}%</b></div>
              <div><b>${esc(t('course_progress'))}</b><br><span class="meta">${c.progress.completed}/${c.progress.total} ${esc(t('completed'))}</span></div></div>`
            : `<div class="notice">${esc(t('login_to_track'))} <a href="#/login">${esc(t('login'))}</a></div>`}
          ${firstUnfinished ? `<a class="btn btn-primary" style="width:100%" href="#/lesson/${firstUnfinished.id}">${esc(c.progress.percent > 0 ? t('continue') : t('start'))}</a>` : ''}
        </aside>
      </div></div>`;
  }

  // Videodars + progressni kuzatish
  let activeTracker = null;
  async function pageLesson(id) {
    const l = await api('/api/lessons/' + id);
    const c = await api('/api/courses/' + l.course_id);
    const idx = c.lessons.findIndex(x => x.id === l.id);
    const prev = c.lessons[idx - 1], next = c.lessons[idx + 1];
    const list = c.lessons.map((x, i) => `<li class="${x.percent >= 90 ? 'done' : ''}"><a href="#/lesson/${x.id}" class="${x.id === l.id ? 'current' : ''}" ${x.id === l.id ? 'aria-current="page"' : ''}>
        <span class="n">${x.percent >= 90 ? '✓' : i + 1}</span><span class="info">${esc(tf(x, 'title'))}${ME.user ? `<br><small>${x.percent}%</small>` : ''}</span></a></li>`).join('');

    main.innerHTML = `<div class="container" style="padding-top:28px">
      <div class="crumbs"><a href="#/course/${c.id}">← ${esc(tf(c, 'title'))}</a></div>
      <div class="player-layout">
        <div>
          <div class="video-wrap">${l.youtube_id ? '<div id="ytplayer"></div>' : `<video id="vid" controls preload="metadata" playsinline src="${esc(l.video_url)}"></video>`}</div>
          <h1 style="font-size:2rem;margin-top:20px">${esc(tf(l, 'title'))}</h1>
          ${tf(l, 'desc') ? `<p>${esc(tf(l, 'desc'))}</p>` : ''}
          ${ME.user ? `<div id="lessonProg">${progressBar(l.progress.percent, t('lesson_progress'))}</div>` : `<div class="notice">${esc(t('login_to_track'))} <a href="#/login">${esc(t('login'))}</a></div>`}
          <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">
            ${prev ? `<a class="btn btn-ghost btn-sm" href="#/lesson/${prev.id}">← ${esc(t('prev_lesson'))}</a>` : ''}
            ${next ? `<a class="btn btn-primary btn-sm" href="#/lesson/${next.id}">${esc(t('next_lesson'))} →</a>` : ''}
          </div>
        </div>
        <aside class="card">
          ${ME.user ? `<div class="prog-box" style="margin-bottom:12px"><div class="ring" id="courseRing" style="--p:${c.progress.percent}"><b>${c.progress.percent}%</b></div><div><b>${esc(t('course_progress'))}</b></div></div>` : ''}
          <h3>${esc(t('course_lessons'))}</h3><ul class="lesson-list">${list}</ul>
        </aside>
      </div></div>`;

    const seg = l.progress.segments.split('');
    let lastT = null, dirty = false, timer = null, getPos = () => 0;
    const pct = () => Math.round(seg.filter(x => x === '1').length / seg.length * 100);
    const send = (keepalive) => {
      if (!ME.user || !dirty) return; dirty = false;
      fetch('/api/progress', { method: 'POST', credentials: 'same-origin', keepalive: !!keepalive, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson_id: l.id, segments: seg.join(''), last_position: getPos() || 0 }) }).catch(() => {});
    };
    const render = () => {
      if (!ME.user) return;
      const p = pct();
      $('#lessonProg').innerHTML = progressBar(p, t('lesson_progress'));
      // kurs foizini mahalliy hisoblash
      const others = c.lessons.reduce((a, x) => a + (x.id === l.id ? 0 : x.percent), 0);
      const cp = c.lessons.length ? Math.round((others + p) / c.lessons.length) : 0;
      const cur = main.querySelector('.lesson-list a.current small'); if (cur) cur.textContent = p + '%';
      const ring = $('#courseRing'); if (ring) { ring.style.setProperty('--p', cp); ring.querySelector('b').textContent = cp + '%'; }
    };
    // Faqat haqiqiy ko'rish hisoblanadi: oldinga sakrash (seek) bo'laklarni belgilamaydi
    const tick = (cur, d, maxStep) => {
      if (!d || !isFinite(d)) return;
      if (lastT !== null && cur >= lastT && cur - lastT < maxStep) {
        const a = Math.floor(lastT / d * 100), b = Math.min(99, Math.floor(cur / d * 100));
        for (let i = a; i <= b; i++) if (seg[i] !== '1') { seg[i] = '1'; dirty = true; }
        if (dirty) render();
      }
      lastT = cur;
    };
    const finish = (cur, d) => { if (d && cur / d > 0.98 && seg[99] !== '1') { seg[99] = '1'; dirty = true; render(); } send(); };
    const resumeAt = (d) => (l.progress.last_position > 5 && (!d || l.progress.last_position < d - 5)) ? l.progress.last_position : 0;

    if (l.youtube_id) {
      // YouTube videosi sayt ichida (IFrame Player API orqali) ko'rsatiladi
      const rid = routeId;
      await loadYouTubeAPI();
      if (rid !== routeId || !document.getElementById('ytplayer')) return;
      let poll = null;
      const player = new YT.Player('ytplayer', {
        host: 'https://www.youtube-nocookie.com',
        videoId: l.youtube_id,
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1, start: Math.floor(resumeAt(0)), hl: LANG },
        events: {
          onStateChange: (e) => {
            const d = player.getDuration();
            if (e.data === YT.PlayerState.PLAYING) {
              lastT = player.getCurrentTime();
              clearInterval(poll);
              poll = setInterval(() => tick(player.getCurrentTime(), player.getDuration(), 1.5 * (player.getPlaybackRate() || 1) + 1.5), 1000);
            } else {
              clearInterval(poll); poll = null;
              if (e.data === YT.PlayerState.ENDED) finish(d, d);
              else if (e.data === YT.PlayerState.PAUSED) { tick(player.getCurrentTime(), d, 1.5 * (player.getPlaybackRate() || 1) + 1.5); send(); }
              lastT = null;
            }
          }
        }
      });
      getPos = () => (player && player.getCurrentTime ? player.getCurrentTime() : 0);
      const stopPoll = () => clearInterval(poll);
      timer = setInterval(() => send(), 10000);
      activeFlush = () => send(true);
      activeTracker = () => { stopPoll(); clearInterval(timer); send(true); activeFlush = null; try { player.destroy(); } catch (e) {} };
      return;
    }

    const vid = $('#vid');
    getPos = () => vid.currentTime;
    vid.addEventListener('loadedmetadata', () => { const r = resumeAt(vid.duration); if (r) vid.currentTime = r; });
    vid.addEventListener('timeupdate', () => { if (!vid.seeking) tick(vid.currentTime, vid.duration, 3); });
    vid.addEventListener('seeking', () => { lastT = null; });
    vid.addEventListener('ended', () => finish(vid.currentTime, vid.duration));
    vid.addEventListener('pause', () => send());
    timer = setInterval(() => send(), 10000);
    activeFlush = () => send(true);
    activeTracker = () => { clearInterval(timer); send(true); activeFlush = null; };
  }

  let ytApiPromise = null;
  function loadYouTubeAPI() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (!ytApiPromise) ytApiPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytApiPromise = null; reject(new Error('youtube')); };
      document.head.appendChild(s);
    });
    return ytApiPromise;
  }
  let activeFlush = null;
  document.addEventListener('visibilitychange', () => { if (document.hidden && activeFlush) activeFlush(); });
  window.addEventListener('pagehide', () => { if (activeFlush) activeFlush(); });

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
        <div class="course-cover" style="background:linear-gradient(135deg,var(--coral),var(--amber))">${g.cover ? `<img src="/media/${esc(g.cover)}" alt="">` : (gameIcon(g) ? `<span aria-hidden="true" style="font-size:4.5rem">${gameIcon(g)}</span>` : `<span aria-hidden="true" style="width:64px">${IC.game}</span>`)}</div>
        <div class="course-body"><h3>${esc(tf(g, 'title'))}</h3>${tf(g, 'desc') ? `<p class="meta">${esc(tf(g, 'desc'))}</p>` : ''}<span class="btn btn-amber btn-sm" style="align-self:flex-start;margin-top:auto">${esc(t('play'))}</span></div></a>`).join('');
    main.innerHTML = pageHead(t('games_title'), t('games_sub')) + `<div class="container">
      ${items.length ? `<div class="grid g3">${cards}</div>` : emptyBox('empty_games')}</div>`;
  }

  async function pageGame(id) {
    const g = await api('/api/games/' + id);
    main.innerHTML = pageHead(tf(g, 'title'), tf(g, 'desc'), `<div class="crumbs"><a href="#/games">← ${esc(t('nav_games'))}</a></div>`) +
      `<div class="container"><iframe class="game-frame" src="${esc(g.play_url.startsWith('/') ? g.play_url + '?lang=' + LANG : g.play_url)}" title="${esc(tf(g, 'title'))}" sandbox="allow-scripts allow-pointer-lock" allow="fullscreen" referrerpolicy="no-referrer"></iframe></div>`;
  }

  function pageAuth(mode) {
    const reg = mode === 'register';
    main.innerHTML = `<div class="container"><div class="card auth-box">
      <h1 style="font-size:2rem">${esc(t(reg ? 'register_title' : 'login_title'))}</h1>
      <form id="authForm" novalidate>
        <div class="error" id="authErr" role="alert"></div>
        ${reg ? `<div class="field"><label for="f_name">${esc(t('name'))}</label><input id="f_name" name="name" autocomplete="name" required></div>` : ''}
        <div class="field"><label for="f_email">${esc(t('email'))}</label><input id="f_email" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="f_pass">${esc(t('password'))}</label><input id="f_pass" name="password" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="6">${reg ? `<small>${esc(t('password_hint'))}</small>` : ''}</div>
        <button class="btn btn-primary" style="width:100%" type="submit">${esc(t(reg ? 'register' : 'login'))}</button>
      </form>
      <p style="margin-top:18px;text-align:center">${esc(t(reg ? 'have_account' : 'no_account'))} <a href="#/${reg ? 'login' : 'register'}">${esc(t(reg ? 'login' : 'register'))}</a></p>
    </div></div>`;
    $('#authForm').onsubmit = async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target));
      try {
        await api('/api/auth/' + (reg ? 'register' : 'login'), { method: 'POST', body: JSON.stringify(body) });
        ME = await api('/api/me'); renderAuth(); location.hash = '#/profile';
      } catch (err) { $('#authErr').textContent = errText(err); }
    };
  }

  async function pageProfile() {
    if (!ME.user) { location.hash = '#/login'; return; }
    const d = await api('/api/me/progress');
    main.innerHTML = pageHead(t('profile_title'), ME.user.name + ' · ' + ME.user.email) + `<div class="container">
      ${d.courses.length ? `<div class="grid g3">${d.courses.map(courseCard).join('')}</div>` :
        `<div class="empty">${IC.box}<p>${esc(t('profile_empty'))}</p><a class="btn btn-primary" href="#/school">${esc(t('hero_cta'))}</a></div>`}
    </div>`;
  }

  // ---------- Router ----------
  async function route() {
    routeId++;
    if (activeTracker) { activeTracker(); activeTracker = null; }
    const parts = (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean);
    const [p, arg] = parts;
    document.querySelectorAll('nav.main a').forEach(a => a.classList.toggle('active', a.dataset.route === (p || 'home')));
    $('#mainNav').classList.remove('open');
    main.innerHTML = `<div class="loading">${esc(t('loading'))}</div>`;
    try {
      switch (p) {
        case undefined: await pageHome(); break;
        case 'school': await pageSchool(arg ? parseInt(arg, 10) : null); break;
        case 'it': await pageIT(); break;
        case 'course': await pageCourse(arg); break;
        case 'lesson': await pageLesson(arg); break;
        case 'materials': await pageMaterials(arg); break;
        case 'games': await pageGames(); break;
        case 'game': await pageGame(arg); break;
        case 'login': pageAuth('login'); break;
        case 'register': pageAuth('register'); break;
        case 'profile': await pageProfile(); break;
        default: main.innerHTML = `<div class="container">${emptyBox('not_found')}</div>`;
      }
    } catch (e) {
      if (e.stale) return;
      main.innerHTML = `<div class="container" style="padding-top:40px">${emptyBox(e.status === 404 ? 'not_found' : 'err_generic')}</div>`;
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  (async function init() {
    try { ME = await api('/api/me'); } catch (e) {}
    translateStatic();
    route();
  })();
})();
