// Equalis — bosh sahifa: haqiqiy darsdan parcha. Video savol joyida o'zi to'xtaydi.
(function () {
  'use strict';
  const E = window.EQ, { esc, t, tf, $ } = E, P = window.EQ_PLAYER, I = window.ICON;
  const LEAD = 12; // savoldan shuncha soniya oldin boshlanadi
  const gradeL = gradeName;
  const subj = (c) => tf(c, 'title');
  const still = () => document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData);

  function demo(l) {
    const src = (l.desc_uz || '').match(/Video manbasi: ([^.\n]+?)(, YouTube)?\./), isl = /ISL/.test(l.desc_uz || '');
    const d = l.duration || (l.marks[l.marks.length - 1] || 60) * 1.2;
    return `<figure class="demo" id="demo">
      <div class="demo-stage">${l.clip ? `<video id="demoVid" src="${esc(l.clip)}" muted playsinline preload="auto" aria-label="${esc(t('h_img_alt'))}"></video>` : `<img id="demoImg" src="https://i.ytimg.com/vi/${esc(l.youtube_id)}/maxres1.jpg" alt="${esc(t('h_img_alt'))}"><div id="demoYT"></div>`}</div>
      <div class="demo-bar"><button type="button" class="demo-play" id="demoPlay" aria-label="${esc(t('pl_play'))}">${I.play}</button>
        <div class="tl" aria-hidden="true"><span class="tl-fill" id="demoFill"></span>${l.marks.map((m, i) => `<i class="${i ? '' : 'first'}" style="left:${(m / d * 100).toFixed(2)}%"></i>`).join('')}</div>
        <span class="demo-time" id="demoTime">${P.mmss(l.question.at_sec)} / ${P.mmss(d)}</span></div>
      <div class="demo-q" id="demoQ"><p class="demo-at">${esc(t('h_at').replace('{t}', P.mmss(l.question.at_sec)))}</p><p class="demo-text" id="demoText">${esc(tc(l.question.text))}</p>
        <div class="demo-opts" role="group" aria-labelledby="demoText">${l.question.options.map((o, i) => `<button type="button" data-o="${i}">${esc(tc(o))}</button>`).join('')}</div>
        <div class="demo-res" id="demoRes" role="status" aria-live="polite"><span class="hint">${esc(t('q_no_hurry'))}</span></div></div>
      <figcaption>${l.grade ? esc(gradeL(l.grade)) + ', ' : ''}${esc(tf(l, 'title'))}.${l.clip ? ' ' + esc(t('h_own')) : ''}${isl ? ' ' + esc(t('h_isl')) : ''}${src ? ' ' + esc(t('h_src')) + ' ' + esc(src[1]) + '.' : ''}</figcaption></figure>`;
  }

  function bindDemo(l) {
    const box = $('#demo'), btn = $('#demoPlay'), img = $('#demoImg'), at = l.question.at_sec; let d = l.duration || at * 2;
    let p = null, ok = false, playing = false, stopped = false, timer = null, dead = false, wantPlay = false, start = null;
    if (img) img.onload = () => { if (img.naturalWidth < 200 && !/hq1/.test(img.src)) img.src = `https://i.ytimg.com/vi/${l.youtube_id}/hq1.jpg`; };
    if (img) img.onerror = () => { if (!/hq1/.test(img.src)) img.src = `https://i.ytimg.com/vi/${l.youtube_id}/hq1.jpg`; else { img.onerror = null; box.classList.add('noimg'); } };
    // O'z lavhamiz: YouTube pleyeri bilan bir xil buyruqlar
    const clip = $('#demoVid');
    if (clip) {
      clip.muted = true;
      const own = { getCurrentTime: () => l.clip_from + clip.currentTime, getDuration: () => d, playVideo: () => clip.play().catch(() => set(false)), pauseVideo: () => clip.pause(), seekTo: (s) => { clip.currentTime = Math.max(0, s - l.clip_from); }, destroy: () => { clip.pause(); clip.removeAttribute('src'); clip.load(); } };
      clip.onplay = () => { clear(); set(true); }; clip.onpause = () => set(false);
      clip.onended = () => { set(false); stopped = true; box.classList.add('asking'); };
      clip.onerror = () => { box.classList.remove('live'); set(false); };
      start = () => { wantPlay = true; if (!p) { p = own; ok = true; timer = setInterval(tick, 200); } if (clip.ended) clip.currentTime = 0; p.playVideo(); };
    }
    const paint = (c) => { $('#demoFill').style.width = Math.min(100, c / d * 100) + '%'; $('#demoTime').textContent = P.mmss(c) + ' / ' + P.mmss(d); };
    paint(at);
    const set = (on) => { playing = on; btn.innerHTML = on ? I.pause : I.play; btn.setAttribute('aria-label', t(on ? 'pl_pause' : 'pl_play')); if (on) box.classList.add('live'); };
    const clear = () => { box.classList.remove('asking'); };
    const tick = () => {
      if (dead || !ok || !playing || !p) return; const c = p.getCurrentTime(); d = p.getDuration() || d; paint(c);
      if (!stopped && c >= at && c < at + 3) { stopped = true; p.pauseVideo(); box.classList.add('asking'); }
    };
    const replay = () => { stopped = false; clear(); $('#demoRes').innerHTML = ''; box.querySelectorAll('[data-o]').forEach(b => { b.disabled = false; b.className = ''; }); if (ok) { p.seekTo(l.clip ? l.clip_from : Math.max(0, at - LEAD), true); p.playVideo(); } else start(); };
    start = start || (() => {
      wantPlay = true;
      if (p) { if (ok) p.playVideo(); return; }
      P.loadYT().then(() => {
        if (dead || p || !$('#demoYT')) return;
        p = new YT.Player('demoYT', { host: 'https://www.youtube-nocookie.com', videoId: l.youtube_id, width: '100%', height: '100%',
          playerVars: { autoplay: 1, mute: 1, start: Math.max(0, Math.floor(at - LEAD)), controls: 0, rel: 0, playsinline: 1, fs: 0, disablekb: 1, hl: LANG, origin: location.origin },
          events: { onReady: () => { ok = true; p.mute(); const f = p.getIframe(); if (f) { f.title = tf(l, 'title'); f.tabIndex = -1; } if (wantPlay) p.playVideo(); },
            onStateChange: (e) => { if (e.data === 1) { clear(); set(true); } else if (e.data === 2 || e.data === 0) set(false); }, onError: () => { box.classList.remove('live'); set(false); } } });
        timer = setInterval(tick, 200);
      }).catch(() => {});
    });
    btn.onclick = () => { if (playing) { wantPlay = false; p.pauseVideo(); } else if (box.classList.contains('asking')) { clear(); p.playVideo(); } else start(); };
    box.querySelectorAll('[data-o]').forEach(b => b.onclick = async () => {
      if (playing && p) { stopped = true; p.pauseVideo(); }
      const r = await fetch('/api/home/answer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ choice: +b.dataset.o }) }).then(x => x.json()).catch(() => null);
      if (!r || dead) return;
      box.querySelectorAll('[data-o]').forEach(x => { x.className = ''; x.disabled = r.correct; }); b.className = r.correct ? 'ok' : 'no'; clear();
      $('#demoRes').innerHTML = r.correct ? `<span>${esc(t('q_correct'))}</span> <a href="#/lesson/${l.id}">${esc(t('h_full'))}</a>` : `<span>${esc(t('h_wrong'))}</span> <button type="button" id="demoAgain">${esc(t('h_again'))}</button>`;
      if (!r.correct) $('#demoAgain').onclick = replay;
    });
    // Harakatga sezgir foydalanuvchida video o'zi boshlanmaydi
    if (!still()) setTimeout(() => { if (!dead && !p) start(); }, 700);
    return () => { dead = true; clearInterval(timer); if (p && p.destroy) try { p.destroy(); } catch (e) {} };
  }

  const tile = (c) => `<li><a class="subj" href="#/course/${c.id}"><span class="subj-art">${c.cover ? `<img src="/media/${esc(c.cover)}" alt="">` : subjectArt(c.subject, c.title_uz)}</span><span><b>${esc(subj(c))}</b><small>${esc(nLessons(c.lessons))}</small></span></a></li>`;
  // 2, 4, 6, 7, 8 -> "2, 4, 6–8"
  const ranges = (a) => { const o = []; a.forEach(n => { const l = o[o.length - 1]; if (l && l[1] === n - 1) l[1] = n; else o.push([n, n]); }); return o.map(([x, y]) => x === y ? x : y === x + 1 ? `${x}, ${y}` : `${x}–${y}`).join(', '); };

  async function page(setCleanup) {
    const h = await E.api('/api/home'), l = h.lesson, user = E.me().user;
    const school = h.courses.filter(c => c.category === 'school' && c.grade), it = h.courses.filter(c => c.category === 'it');
    const grades = [...new Set(school.map(c => c.grade))].sort((a, b) => a - b), none = Array.from({ length: 11 }, (_, i) => i + 1).filter(g => !grades.includes(g));
    const row = (label, big, items) => `<div class="tt-row"><h3>${big ? `<b>${big}</b>` : ''}<span>${esc(label)}</span></h3><ul>${items.map(tile).join('')}</ul></div>`;
    const how = ['p1', 'p3', 'p4', 'p2'].map(k => `<div><dt>${esc(t(`h_${k}_t`))}</dt><dd>${esc(t(`h_${k}_d`))}</dd></div>`).join('');
    const seen = [['mastered', 'h_s1'], ['not_understood', 'h_s2'], ['help', 'h_s3']].map(([s, k]) => `<tr><th scope="row"><span class="pill-s s-${s}">${esc(t(s === 'help' ? 'lv_help' : 'st_' + s))}</span></th><td>${esc(t(k))}</td></tr>`).join('');
    const extra = [h.materials && ['materials', 'nav_materials', 'offer_mat_d'], h.vacancies && ['careers', 'nav_careers', 'offer_career_d']].filter(Boolean);
    E.main().innerHTML = `
      <section class="hero"><div class="container">
        <div class="hero-copy"><h1>${esc(t('h_h1'))}</h1><p>${esc(t('h_lead'))}</p>
          <div class="hero-actions"><a class="btn btn-amber" href="#/school">${esc(t('h_see'))}</a>${user ? '' : `<a class="hero-link" href="#/register/teacher">${esc(t('h_iam_teacher'))}</a>`}</div></div>
        ${l ? demo(l) : `<div class="hero-art">${subjectArt('ingliz')}</div>`}
      </div></section>
      ${h.courses.length ? `<section class="home-sec"><div class="container"><h2>${esc(t('h_tt'))}</h2><div class="tt">
        ${grades.map(g => row(t('grade'), g, school.filter(c => c.grade === g))).join('')}${it.length ? row(t('nav_it'), '', it) : ''}</div>
        ${none.length ? `<p class="tt-none">${esc(t('h_none').replace('{g}', ranges(none)))}</p>` : ''}</div></section>` : ''}
      <section class="home-sec line"><div class="container how"><h2>${esc(t('h_how'))}</h2><dl>${how}</dl></div></section>
      <section class="home-sec mist"><div class="container teach"><div><h2>${esc(t('h_tsee'))}</h2><p>${esc(t('h_tsee_d'))}</p>${user ? '' : `<a class="btn btn-primary" href="#/register/teacher">${esc(t('h_teacher_b'))}</a>`}</div>
        <table><caption class="sr-only">${esc(t('h_tsee'))}</caption><tbody>${seen}</tbody></table></div></section>
      ${h.games.length ? `<section class="home-sec"><div class="container"><div class="sec-row"><h2>${esc(t('nav_games'))}</h2><a href="#/games">${esc(t('h_allgames').replace('{n}', h.games_total))}</a></div>
        <ul class="games-row">${h.games.map(g => `<li><a href="#/game/${g.id}"><span class="game-art">${g.cover ? `<img src="/media/${esc(g.cover)}" alt="">` : gameArt(g.url, g.title_uz)}</span><b>${esc(tf(g, 'title'))}</b></a></li>`).join('')}</ul></div></section>` : ''}
      ${extra.length ? `<section class="home-sec line"><div class="container"><ul class="rows">${extra.map(([r, k, d]) => `<li><a href="#/${r}"><b>${esc(t(k))}</b><span>${esc(t(d))}</span></a></li>`).join('')}</ul></div></section>` : ''}
      ${user ? '' : `<section class="home-sec line"><div class="container join"><div><h2>${esc(t('h_student_t'))}</h2><p>${esc(t('h_student_d'))}</p></div><a class="btn btn-primary" href="#/register/student">${esc(t('h_student_b'))}</a></div></section>`}`;
    if (l) setCleanup(bindDemo(l));
  }
  window.EQ_HOME = { page };
})();
