// Equalis — dars sahifasi, o'qituvchi muharriri, guruhlar, talaba natijalari, sozlamalar
(function () {
  'use strict';
  const E = window.EQ; const { api, esc, t, $ } = E; const tf = E.tf; const P = window.EQ_PLAYER;
  const main = () => E.main(); const me = () => E.me().user;
  const J = (url, body, method) => api(url, { method: method || 'POST', body: JSON.stringify(body || {}) });
  const errMsg = (e) => (I18N[LANG]['err_' + e.message] ? t('err_' + e.message) : t('err_generic'));
  const ICON = { mastered: '✓', knows: '✓', not_understood: '!', low_data: '…', incomplete: '○', partial: '◐', help: '!' };
  const pill = (pre, s) => `<span class="pill-s s-${esc(s)}"><span aria-hidden="true">${ICON[s] || ''}</span> ${esc(t(pre + s))}</span>`;
  const statePill = (s) => pill('st_', s), levelPill = (s) => pill('lv_', s);
  const pct = (p) => `<span class="pct"><span class="progress" aria-hidden="true"><span style="width:${p}%"></span></span> ${p}%</span>`;
  const subjectName = (x) => (LANG === 'ru' && x.course_ru) || (LANG === 'en' && x.course_en) || tc(x.course_uz);
  const gradeL = (g) => g ? `${esc(gradeName(g))}` : '';
  // O'chirish ikki bosishda tasdiqlanadi (brauzer oynasisiz, ekran o'quvchiga qulay)
  function confirmBtn(b, fn) { const label = b.textContent; b.onclick = () => { if (b.dataset.sure) return fn(); b.dataset.sure = 1; b.textContent = t('confirm_del'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = label; } }, 5000); }; }

  // ------------------------------------------------------------------ Dars sahifasi
  async function lessonPage(id, setTracker) {
    const l = await api('/api/lessons/' + id);
    let c = null; try { c = await api('/api/courses/' + l.course_id); } catch (e) { if (e.stale) throw e; }
    const list = c ? c.lessons : []; const i = list.findIndex(x => x.id === l.id); const prev = list[i - 1], next = i >= 0 ? list[i + 1] : null;
    const stu = !!me() && me().role === 'student'; const needs = (me() && me().needs) || [];
    const vq = l.locked ? [] : l.questions.filter(q => q.kind === 'video'), tq = l.locked ? [] : l.questions.filter(q => q.kind === 'test');
    const back = c ? `#/course/${c.id}` : '#/dashboard';
    main().innerHTML = `<div class="container lesson-page"><div class="crumbs"><a href="${back}">← ${esc(c ? tf(c, 'title') : t('nav_dashboard'))}</a>${l.chapter ? ` · ${esc(tc(l.chapter))}` : ''}</div>
      <h1 class="h-lesson">${esc(tf(l, 'title'))}</h1>${l.status === 'draft' ? `<p class="notice">${esc(t('t_draft'))} · <a href="#/teach/${l.id}">${esc(t('t_edit'))}</a></p>` : ''}
      <div class="player-layout"><div>
        ${l.locked ? `<div class="locked">${list[i] && list[i].youtube_id ? `<img src="https://i.ytimg.com/vi/${esc(list[i].youtube_id)}/hq2.jpg" alt="">` : subjectArt(c && c.subject, c && c.title_uz)}<div><p>${esc(t('login_to_watch'))}</p><a class="btn btn-amber" href="#/register/student">${esc(t('register'))}</a><a class="btn btn-ghost" href="#/login/student">${esc(t('login'))}</a></div></div>`
          : l.video_url || l.youtube_id ? '<div id="playerHost"></div>' : E.emptyBox('err_video_required')}
        ${stu ? `<div id="lessonProg" class="lesson-prog">${E.progressBar(l.progress.percent, t('lesson_progress'))}</div><section class="panel-s" id="lessonStars"></section>` : ''}
        ${tf(l, 'desc') ? `<p class="prose">${esc(tf(l, 'desc')).replace(/\n/g, '<br>')}</p>` : ''}
        ${l.simple_text ? `<details class="panel-s" ${needs.includes('simple') ? 'open' : ''}><summary><h2>${esc(t('simple_text'))}</h2></summary><p class="prose">${esc(tc(l.simple_text)).replace(/\n/g, '<br>')}</p></details>` : ''}
        ${vq.length ? `<section class="panel-s"><h2>${esc(t('in_video_q'))}</h2><ul class="plain" id="vqList"></ul></section>` : ''}
        ${tq.length ? `<section class="panel-s" id="testSec"></section>` : ''}
        <div class="actions-s" style="margin-top:18px">${prev ? `<a class="btn btn-ghost btn-sm" href="#/lesson/${prev.id}">${esc(t('prev_lesson'))}</a>` : ''}${next ? `<a class="btn btn-primary btn-sm" href="#/lesson/${next.id}">${esc(t('next_lesson'))}</a>` : ''}</div>
      </div><aside class="side">
        ${!l.locked && l.files.length ? `<div class="card"><h2>${esc(t('lesson_files'))}</h2><ul class="plain">${l.files.map(f => `<li><a href="/api/lesson-files/${f.id}"><b>${esc(f.file_name)}</b></a><br><span class="meta">${esc(f.file_type.toUpperCase())} · ${E.fmtSize(f.file_size)}</span></li>`).join('')}</ul></div>` : ''}
        ${list.length ? `<div class="card"><h2>${esc(t('course_lessons'))}</h2><ul class="lesson-list">${list.map((x, n) => `<li class="${x.percent >= 90 ? 'done' : ''}"><a href="#/lesson/${x.id}" class="${x.id === l.id ? 'current' : ''}" ${x.id === l.id ? 'aria-current="page"' : ''}><span class="n" aria-hidden="true">${x.percent >= 90 ? '✓' : n + 1}</span><span class="info">${esc(tf(x, 'title'))}${stu ? `<br><small>${x.percent}%</small>` : ''}</span></a></li>`).join('')}</ul></div>` : ''}
      </aside></div></div>`;
    if (l.locked) return;
    const stars = stu ? window.EQ_STARS.lesson($('#lessonStars'), l) : () => {};
    let player = null, seen = l.progress.percent;
    const drawQ = () => { const u = $('#vqList'); if (!u) return; u.innerHTML = vq.map(q => `<li class="req-row"><span><b>${P.mmss(q.at_sec)}</b> ${esc(tc(q.text))}<br><span class="meta">${q.answered ? (q.answered.correct ? '✓ ' + esc(t('q_correct')) : '↺ ' + esc(t('q_wrong'))) : esc(t('q_unanswered'))}</span></span>
      ${stu && !(q.answered && q.answered.correct) ? `<button type="button" class="btn btn-ghost btn-sm" data-q="${q.id}">${esc(t('q_answer'))}</button>` : ''}</li>`).join('');
      u.querySelectorAll('[data-q]').forEach(b => b.onclick = () => player && player.openQuestion(+b.dataset.q)); };
    drawQ();
    if ($('#playerHost')) {
      player = P.mount($('#playerHost'), l, { student: stu, needs, onAnswer: () => { drawQ(); stars(); }, onPercent: (p) => { if (p !== seen) { seen = p; stars(); } const b = $('#lessonProg'); if (b) b.innerHTML = E.progressBar(p, t('lesson_progress')); const s = main().querySelector('.lesson-list a.current small'); if (s) s.textContent = p + '%'; } });
      setTracker(() => player.destroy());
    }
    if (tq.length) drawTest(l, tq, stu, l.test, stars);
  }
  function drawTest(l, tq, stu, last, stars) {
    const s = $('#testSec');
    const res = (r) => `<p class="result ${r.level === 'mastered' ? 'good' : 'try'}">${esc(t('test_result'))}: <b>${r.score}%</b> ${levelPill(r.level)}</p>`;
    s.innerHTML = `<h2>${esc(t('lesson_test'))}</h2>${last ? res(last) : ''}<form id="ltForm" class="quiz">${tq.map((q, i) => `<fieldset class="q-card"><legend><b>${i + 1}.</b> ${esc(tc(q.text))}</legend>${q.has_audio ? `<audio controls preload="none" aria-label="${esc(t('q_audio'))}" src="/api/questions/${q.id}/audio"></audio>` : ''}
      ${q.options.map((o, j) => `<label class="opt"><input type="radio" name="q${q.id}" value="${j}"> <span>${esc(tc(o))}</span></label>`).join('')}</fieldset>`).join('')}
      <div id="ltRes" role="status" aria-live="polite"></div>${stu ? `<button class="btn btn-primary">${esc(t('check_answers'))}</button>` : ''}</form>`;
    $('#ltForm').onsubmit = async (e) => {
      e.preventDefault(); const answers = {}; tq.forEach(q => { const v = e.target['q' + q.id].value; if (v !== '') answers[q.id] = +v; });
      try { const r = await J(`/api/lessons/${l.id}/test`, { answers }); $('#ltRes').innerHTML = res(r); stars(); } catch (err) { $('#ltRes').innerHTML = `<p class="error">${esc(errMsg(err))}</p>`; }
    };
  }

  // ------------------------------------------------------------------ Talaba kabineti bo'limlari
  async function studentSections(el) {
    const d = await api('/api/me/learning');
    el.innerHTML = `${d.continue ? `<section class="continue"><div><span class="meta">${gradeL(d.continue.grade)} ${esc(subjectName(d.continue))}</span><h2>${esc(tf(d.continue, 'title'))}</h2>${pct(d.continue.percent)}</div><a class="btn btn-amber" href="#/lesson/${d.continue.id}">${esc(t('continue_lesson'))}</a></section>` : ''}
      <div class="grid g2"><section class="panel-s"><h2>${esc(t('subject_results'))}</h2>${d.subjects.length ? `<div class="tbl-wrap"><table class="tbl-s"><thead><tr><th>${esc(t('subject'))}</th><th>${esc(t('watched_l'))}</th><th>${esc(t('test_l'))}</th></tr></thead><tbody>${d.subjects.map(s => `<tr><td>${esc(subjectName(s))} <span class="meta">${gradeL(s.grade)}</span></td><td>${pct(s.watched)}</td><td>${s.test == null ? '—' : s.test + '%'}</td></tr>`).join('')}</tbody></table></div>` : `<p class="meta">${esc(t('no_results'))}</p>`}</section>
      <section class="panel-s"><h2>${esc(t('repeat_topics'))}</h2>${d.repeat.length ? `<ul class="plain">${d.repeat.map(l => `<li><a href="#/lesson/${l.id}"><b>${esc(tf(l, 'title'))}</b></a><br><span class="meta">${esc(subjectName(l))}${l.chapter ? ' · ' + esc(tc(l.chapter)) : ''}</span></li>`).join('')}</ul>` : `<p class="meta">${esc(t('no_repeat'))}</p>`}</section></div><div id="myStars"></div>
      <section class="panel-s"><h2>${esc(t('my_groups'))}</h2>${d.groups.length ? `<ul class="plain">${d.groups.map(g => `<li class="req-row"><span><b>${esc(g.name)}</b> · ${esc(g.teacher)}</span><button type="button" class="linkbtn" data-leave="${g.id}">${esc(t('leave'))}</button></li>`).join('')}</ul>` : `<p class="meta">${esc(t('no_groups'))}</p>`}
        <form id="joinForm" class="inline-form" novalidate><div class="field"><label for="j_code">${esc(t('group_code'))}</label><input id="j_code" name="code" autocomplete="off" autocapitalize="characters" required></div><button class="btn btn-primary">${esc(t('join'))}</button></form><p class="meta">${esc(t('join_hint'))}</p><div class="error" id="joinErr" role="alert"></div></section>`;
    window.EQ_STARS.section($('#myStars')).catch(() => {});
    $('#joinForm').onsubmit = async (e) => { e.preventDefault(); $('#joinErr').textContent = ''; try { await J('/api/groups/join', { code: e.target.code.value }); studentSections(el); } catch (err) { $('#joinErr').textContent = errMsg(err); } };
    el.querySelectorAll('[data-leave]').forEach(b => confirmBtn(b, async () => { await api(`/api/groups/${b.dataset.leave}/leave`, { method: 'DELETE' }); studentSections(el); }));
  }

  // ------------------------------------------------------------------ O'qituvchi kabineti bo'limlari
  const lessonStatus = (l) => l.hidden ? `<span class="pill-s rejected">${esc(t('t_hidden'))}</span>` : `<span class="pill-s ${l.status === 'draft' ? 'pending' : 'approved'}">${esc(t(l.status === 'draft' ? 't_draft' : 't_published'))}</span>`;
  async function teacherSections(el) {
    const ok = me().approved;
    const [ls, gs, ms] = await Promise.all([api('/api/teacher/lessons'), api('/api/groups'), api('/api/teacher/materials')]);
    el.innerHTML = `${ok ? '' : `<p class="notice" role="status">${esc(t('t_wait'))}</p>`}
      <section><div class="sec-row"><h2>${esc(t('t_lessons'))}</h2>${ok ? `<a class="btn btn-primary" href="#/teach/new">+ ${esc(t('t_new'))}</a>` : ''}</div>
        ${ls.length ? `<div class="tbl-wrap panel-s"><table class="tbl-s"><thead><tr><th>${esc(t('f_topic'))}</th><th>${esc(t('subject'))}</th><th>${esc(t('f_chapter'))}</th><th>${esc(t('status_label'))}</th><th></th></tr></thead><tbody>${ls.map(l => `<tr><td><b>${esc(tc(l.title_uz))}</b></td><td>${esc(tc(l.subject))} <span class="meta">${gradeL(l.grade)}</span></td><td>${esc(tc(l.chapter))}</td><td>${lessonStatus(l)}</td><td class="actions-s"><a class="btn btn-ghost btn-sm" href="#/teach/${l.id}">${esc(t('t_edit'))}</a><a class="btn btn-ghost btn-sm" href="#/lesson/${l.id}">${esc(t('t_preview'))}</a></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${E.IC.box}<p>${esc(t('empty_lessons'))}</p></div>`}</section>
      <section><h2>${esc(t('g_title'))}</h2><div class="grid g3">${gs.map(g => `<div class="card"><h3>${esc(g.name)}</h3><p class="meta">${g.members} ${esc(t('g_members'))}</p><p>${esc(t('g_code'))}: <b class="code">${esc(g.code)}</b></p><a class="btn btn-primary btn-sm" href="#/group/${g.id}">${esc(t('g_report'))}</a></div>`).join('')}
        ${ok ? `<form id="grpForm" class="card" novalidate><h3>${esc(t('g_new'))}</h3><div class="field"><label for="g_name">${esc(t('g_name'))}</label><input id="g_name" name="name" maxlength="100" required></div><div class="error" id="grpErr" role="alert"></div><button class="btn btn-primary btn-sm">${esc(t('g_create'))}</button></form>` : gs.length ? '' : `<p class="meta">${esc(t('no_groups'))}</p>`}</div></section>
      <section class="panel-s"><h2>${esc(t('t_textbooks'))}</h2>${ms.length ? `<ul class="plain">${ms.map(m => `<li class="req-row"><span><a href="/api/materials/${m.id}/download"><b>${esc(tc(m.title_uz))}</b></a><br><span class="meta">${gradeL(m.grade)} ${esc(m.subject)} · ${esc(m.file_type.toUpperCase())}</span></span><button type="button" class="linkbtn" data-dm="${m.id}">${esc(t('t_delete'))}</button></li>`).join('')}</ul>` : `<p class="meta">${esc(t('empty_materials'))}</p>`}
        ${ok ? `<form id="tbForm" novalidate><h3>${esc(t('t_textbook_add'))}</h3><div class="form-row"><div class="field"><label for="tb_t">${esc(t('f_title'))}</label><input id="tb_t" name="title" required></div><div class="field"><label for="tb_g">${esc(t('f_grade'))}</label><select id="tb_g" name="grade">${grades()}</select></div><div class="field"><label for="tb_s">${esc(t('subject'))}</label><input id="tb_s" name="subject"></div></div>
          <div class="field"><label for="tb_f">${esc(t('up_doc'))}</label><input id="tb_f" type="file" accept=".pdf,.doc,.docx"></div>${rightsBox('tb_r')}<div class="error" id="tbErr" role="alert"></div><div id="tbBar"></div><button class="btn btn-primary">${esc(t('up_btn'))}</button></form>` : ''}</section>`;
    const again = () => teacherSections(el);
    if ($('#grpForm')) $('#grpForm').onsubmit = async (e) => { e.preventDefault(); try { await J('/api/groups', { name: e.target.name.value }); again(); } catch (err) { $('#grpErr').textContent = errMsg(err); } };
    el.querySelectorAll('[data-dm]').forEach(b => confirmBtn(b, async () => { await api('/api/teacher/materials/' + b.dataset.dm, { method: 'DELETE' }); again(); }));
    if ($('#tbForm')) $('#tbForm').onsubmit = async (e) => {
      e.preventDefault(); $('#tbErr').textContent = ''; const f = $('#tb_f').files[0]; const sb = e.submitter || e.target.querySelector('button');
      if (!f) { $('#tbErr').textContent = t('up_choose'); return; } if (!$('#tb_r').checked) { $('#tbErr').textContent = t('err_rights_required'); return; }
      sb.disabled = true;
      try { const id = await upload(f, 'doc', $('#tbBar')); await J('/api/teacher/materials', { upload_id: id, rights: true, title: $('#tb_t').value, grade: $('#tb_g').value, subject: $('#tb_s').value }); again(); }
      catch (err) { sb.disabled = false; $('#tbErr').textContent = errMsg(err); }
    };
  }
  const grades = (s) => Array.from({ length: 11 }, (_, i) => `<option value="${i + 1}" ${+s === i + 1 ? 'selected' : ''}>${esc(gradeName(i + 1))}</option>`).join('');
  const rightsBox = (id) => `<label class="chk"><input type="checkbox" id="${id}"> ${esc(t('rights'))}</label>`;

  // Bo'laklab yuklash: uzilsa, to'xtagan joyidan davom etadi
  async function upload(file, kind, bar) {
    const key = `eq_up_${me().id}_${kind}_${file.name}_${file.size}_${file.lastModified}`;
    const req = async (url, o) => { const r = await fetch(url, { credentials: 'same-origin', ...o }); const d = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(d.error || 'generic'); e.status = r.status; e.data = d; throw e; } return d; };
    const show = (p, wait) => { if (bar) bar.innerHTML = `${E.progressBar(p, file.name)}${wait ? `<p class="notice" role="status">${esc(t('up_wait'))}</p>` : ''}`; };
    let id = null, s = null; try { id = localStorage.getItem(key); } catch (e) {}
    if (id) { try { s = await req('/api/uploads/' + id); } catch (e) { if (!e.status) throw e; s = null; } }
    if (!s) { s = await req('/api/uploads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, name: file.name, size: file.size }) }); try { localStorage.setItem(key, s.id); } catch (e) {} }
    let at = s.received, fails = 0; show(Math.floor(at / file.size * 100));
    while (at < file.size) {
      try { const r = await req(`/api/uploads/${s.id}?offset=${at}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file.slice(at, at + s.chunk) }); at = r.received; fails = 0; show(Math.floor(at / file.size * 100)); }
      catch (e) {
        if (e.status === 409) { at = e.data.received; continue; }
        if (e.status && e.status < 500) throw e;
        if (++fails > 60) throw e;
        show(Math.floor(at / file.size * 100), true); await new Promise(r => setTimeout(r, Math.min(10000, 1000 * fails)));
      }
    }
    try { localStorage.removeItem(key); } catch (e) {}
    return s.id;
  }
  const duration = (file) => new Promise(ok => { const v = document.createElement('video'); const u = URL.createObjectURL(file); const done = (d) => { URL.revokeObjectURL(u); ok(isFinite(d) ? d : null); }; v.preload = 'metadata'; v.onloadedmetadata = () => { if (v.duration === Infinity) { v.ontimeupdate = () => done(v.duration); v.currentTime = 1e9; } else done(v.duration); }; v.onerror = () => done(NaN); setTimeout(() => done(NaN), 8000); v.src = u; });

  // ------------------------------------------------------------------ Dars muharriri
  async function teachPage(id) {
    if (!me() || me().role !== 'teacher') return E.go('#/login/teacher');
    if (!me().approved) return E.go('#/dashboard');
    const isNew = id === 'new';
    const [l, tax] = await Promise.all([isNew ? { grade: 5, subject: '', chapter: '', title: '', desc: '', simple_text: '' } : api('/api/teacher/lessons/' + id), api('/api/taxonomy')]);
    const step = (n, body) => `<section class="panel-s step" aria-labelledby="stp${n}"><h2 id="stp${n}"><span class="stepn" aria-hidden="true">${n}</span> ${esc(t('t_step' + n))}</h2>${body}</section>`;
    const up = (kind, label, accept, has) => `<div class="upl"><div class="field"><label for="up_${kind}">${esc(label)}</label>${has ? `<p class="ok-box">✓ ${esc(t('up_done'))} ${kind === 'video' ? '' : `<button type="button" class="linkbtn" data-rmf="${kind}">${esc(t('up_remove'))}</button>`}</p>` : ''}<input id="up_${kind}" type="file" accept="${accept}"></div><div id="bar_${kind}"></div><button type="button" class="btn btn-primary btn-sm" data-up="${kind}">${esc(t(has ? 'up_replace' : 'up_btn'))}</button></div>`;
    const qList = (kind) => { const q = l.questions.filter(x => x.kind === kind); return q.length ? `<ol class="q-list">${q.map(x => `<li><b>${x.at_sec != null ? P.mmss(x.at_sec) + ' · ' : ''}${esc(x.text)}</b> ${x.has_audio ? ICON.sound : ''}<ul>${x.options.map((o, i) => `<li>${i === x.correct ? '✓ <b>' + esc(o) + '</b>' : esc(o)}</li>`).join('')}</ul><button type="button" class="linkbtn" data-dq="${x.id}">${esc(t('t_delete'))}</button></li>`).join('')}</ol>` : `<p class="meta">${esc(t('q_none'))}</p>`; };
    const qForm = (kind) => `<form class="qForm" data-kind="${kind}" novalidate>${kind === 'video' ? `<div class="field short"><label for="qt_${kind}">${esc(t('q_time'))}</label><input id="qt_${kind}" name="at" placeholder="1:30" inputmode="text"></div>` : ''}
      <div class="field"><label for="qq_${kind}">${esc(t('q_text'))}</label><input id="qq_${kind}" name="text" maxlength="1000"></div><div class="form-row">${[0, 1, 2, 3].map(i => `<div class="field"><label for="qo_${kind}${i}">${esc(t('q_option'))} ${i + 1}</label><input id="qo_${kind}${i}" name="o${i}" maxlength="300"></div>`).join('')}</div>
      <div class="form-row"><div class="field"><label for="qc_${kind}">${esc(t('q_correct_is'))}</label><select id="qc_${kind}" name="correct">${[0, 1, 2, 3].map(i => `<option value="${i}">${esc(t('q_option'))} ${i + 1}</option>`).join('')}</select></div><div class="field"><label for="qa_${kind}">${esc(t('q_audio_opt'))}</label><input id="qa_${kind}" name="audio" type="file" accept="audio/*"></div></div><div class="qbar"></div><div class="error" role="alert"></div><button class="btn btn-primary btn-sm">+ ${esc(t('q_add'))}</button></form>`;
    main().innerHTML = E.pageHead(isNew ? t('t_new') : l.title, '', `<div class="crumbs"><a href="#/dashboard">← ${esc(t('nav_dashboard'))}</a></div>`) + `<div class="container dash editor">
      ${step(1, `<form id="lsForm" novalidate><div class="form-row"><div class="field"><label for="ls_g">${esc(t('f_grade'))}</label><select id="ls_g" name="grade">${grades(l.grade)}</select></div><div class="field"><label for="ls_s">${esc(t('subject'))}</label><input id="ls_s" name="subject" list="dl_s" value="${esc(l.subject)}" required><datalist id="dl_s"></datalist></div><div class="field"><label for="ls_c">${esc(t('f_chapter'))}</label><input id="ls_c" name="chapter" list="dl_c" value="${esc(l.chapter)}" required><datalist id="dl_c"></datalist></div></div>
        <div class="field"><label for="ls_t">${esc(t('f_topic'))}</label><input id="ls_t" name="title" value="${esc(l.title)}" maxlength="300" required></div><div class="field"><label for="ls_d">${esc(t('f_desc'))}</label><textarea id="ls_d" name="desc" rows="3">${esc(l.desc)}</textarea></div>
        <div class="field"><label for="ls_x">${esc(t('f_simple'))}</label><textarea id="ls_x" name="simple_text" rows="4" aria-describedby="ls_xh">${esc(l.simple_text)}</textarea><small id="ls_xh">${esc(t('f_simple_hint'))}</small></div><div class="error" id="lsErr" role="alert"></div><div class="ok-msg" id="lsOk" role="status"></div><button class="btn btn-primary">${esc(t('t_save_draft'))}</button></form>`)}
      ${isNew ? '' : `<div class="panel-s highlight">${rightsBox('rights')}<p class="meta">${esc(t('up_resume_hint'))}</p><div class="error" id="upErr" role="alert"></div></div>
      ${step(2, up('video', t('up_video'), '.mp4,.webm', l.has.video || l.youtube_id) + `<form id="ytForm" class="inline-form" novalidate><div class="field" style="flex:1"><label for="yt_u">${esc(t('up_yt'))}</label><input id="yt_u" type="url" placeholder="https://www.youtube.com/watch?v=..." value="${l.youtube_id ? 'https://youtu.be/' + esc(l.youtube_id) : ''}"></div><button class="btn btn-ghost">${esc(t('save'))}</button></form>`)}
      ${step(3, `<div class="grid g2">${up('vtt', t('up_vtt'), '.vtt', l.has.vtt)}${up('sign', t('up_sign'), '.mp4,.webm', l.has.sign)}${up('audio', t('up_audio'), '.mp3,.m4a,.wav,.ogg', l.has.audio)}${up('doc', t('up_doc'), '.pdf,.doc,.docx', false)}</div>${l.files.length ? `<ul class="plain">${l.files.map(f => `<li class="req-row"><a href="/api/lesson-files/${f.id}">${esc(f.file_name)}</a><button type="button" class="linkbtn" data-rmf="${f.id}">${esc(t('up_remove'))}</button></li>`).join('')}</ul>` : ''}`)}
      ${step(4, qList('video') + qForm('video'))}${step(5, qList('test') + (l.questions.filter(q => q.kind === 'test').length < 5 ? qForm('test') : ''))}
      ${step(6, `<ul class="check">${l.checklist.map(c => `<li class="${c.ok ? 'yes' : 'no'}"><span aria-hidden="true">${c.ok ? '✓' : '✕'}</span> ${esc(t('ck_' + c.key))}: <b>${esc(t(c.ok ? 'ck_have' : 'ck_missing'))}</b>${c.required && !c.ok ? ` (${esc(t('ck_required'))})` : ''}</li>`).join('')}</ul><p>${lessonStatus(l)}</p><div class="error" id="pubErr" role="alert"></div><div class="actions-s"><a class="btn btn-ghost" href="#/lesson/${l.id}">${esc(t('t_preview'))}</a>${l.status === 'draft' ? `<button type="button" class="btn btn-primary" id="pubBtn">${esc(t('t_publish'))}</button>` : `<button type="button" class="btn btn-ghost" id="unpubBtn">${esc(t('t_unpublish'))}</button>`}<button type="button" class="linkbtn" id="delBtn">${esc(t('t_delete'))}</button></div>`)}`}</div>`;
    const fill = () => { const g = +$('#ls_g').value, s = $('#ls_s').value.toLowerCase(); const uniq = (a) => [...new Set(a.filter(Boolean))].map(x => `<option value="${esc(x)}">`).join(''); $('#dl_s').innerHTML = uniq(tax.filter(x => x.grade === g).map(x => x.subject)); $('#dl_c').innerHTML = uniq(tax.filter(x => x.grade === g && x.subject.toLowerCase() === s).map(x => x.chapter)); };
    $('#ls_g').onchange = fill; $('#ls_s').oninput = fill; fill();
    const saveForm = () => J(isNew ? '/api/teacher/lessons' : '/api/teacher/lessons/' + id, Object.fromEntries(new FormData($('#lsForm'))), isNew ? 'POST' : 'PUT');
    $('#lsForm').onsubmit = async (e) => { e.preventDefault(); $('#lsErr').textContent = ''; try { const r = await saveForm(); if (isNew) return E.go('#/teach/' + r.id); await reload('lsOk'); } catch (err) { $('#lsErr').textContent = errMsg(err); } };
    if (isNew) return;
    // Qayta chizishda o'qituvchi turgan joyi va huquq belgisi saqlanadi
    async function reload(okId, focusSel) { const y = scrollY, r = $('#rights').checked; await teachPage(id); $('#rights').checked = r; scrollTo(0, y); if (okId) $('#' + okId).textContent = t('saved'); const f = focusSel && $(focusSel); if (f) f.focus({ preventScroll: true }); }
    const fail = (err) => { $('#upErr').textContent = errMsg(err); $('#upErr').scrollIntoView({ block: 'center' }); };
    const keep = () => saveForm().catch(() => {}); // fayl yuklanganda yozilgan matn yo'qolmasin
    main().querySelectorAll('[data-up]').forEach(b => b.onclick = async () => {
      const k = b.dataset.up, f = $('#up_' + k).files[0]; $('#upErr').textContent = '';
      if (!f) return fail(new Error('choose')) || ($('#upErr').textContent = t('up_choose')); if (!$('#rights').checked) { fail(new Error('rights_required')); return $('#rights').focus(); }
      b.disabled = true;
      try { const d = k === 'video' ? await duration(f) : null; const uid = await upload(f, k, $('#bar_' + k)); await J(`/api/teacher/lessons/${id}/files`, { upload_id: uid, rights: true, duration: d }); await keep(); await reload(null, '#up_' + k); }
      catch (err) { if (err.stale) return; b.disabled = false; $('#bar_' + k).innerHTML = ''; fail(err); }
    });
    $('#ytForm').onsubmit = async (e) => { e.preventDefault(); $('#upErr').textContent = ''; try { await J(`/api/teacher/lessons/${id}/files`, { youtube_url: $('#yt_u').value || ' ', rights: $('#rights').checked }); await keep(); await reload(null, '#yt_u'); } catch (err) { fail(err); } };
    main().querySelectorAll('[data-rmf]').forEach(b => confirmBtn(b, async () => { await api(`/api/teacher/lessons/${id}/files/${b.dataset.rmf}`, { method: 'DELETE' }); await keep(); reload(); }));
    main().querySelectorAll('[data-dq]').forEach(b => confirmBtn(b, async () => { await api('/api/teacher/questions/' + b.dataset.dq, { method: 'DELETE' }); await keep(); reload(); }));
    main().querySelectorAll('.qForm').forEach(f => f.onsubmit = async (e) => {
      e.preventDefault(); const E1 = f.querySelector('.error'); E1.textContent = ''; const opts = [0, 1, 2, 3].map(i => f['o' + i].value.trim()); const c = +f.correct.value;
      const at = f.at ? (/^\d+(:[0-5]?\d){0,2}$/.test(f.at.value.trim()) ? f.at.value.trim().split(':').reduce((a, x) => a * 60 + +x, 0) : null) : null;
      if (!opts[c]) { E1.textContent = t('err_question_invalid'); return; }
      const body = { kind: f.dataset.kind, at_sec: at, text: f.text.value, options: opts.filter(Boolean), correct: opts.slice(0, c).filter(Boolean).length };
      const btn = f.querySelector('button'); btn.disabled = true;
      try { const a = f.audio.files[0]; if (a) { if (!$('#rights').checked) throw new Error('rights_required'); body.upload_id = await upload(a, 'qaudio', f.querySelector('.qbar')); body.rights = true; }
        await J(`/api/teacher/lessons/${id}/questions`, body); await keep(); await reload(null, f.at ? '#qt_video' : '#qq_test'); }
      catch (err) { if (err.stale) return; btn.disabled = false; E1.textContent = errMsg(err); }
    });
    let anyway = false;
    if ($('#pubBtn')) $('#pubBtn').onclick = async () => {
      $('#pubErr').textContent = '';
      try { await saveForm(); await J(`/api/teacher/lessons/${id}/status`, { status: 'published', confirm_missing: anyway }); await reload(); }
      catch (err) { $('#pubErr').textContent = errMsg(err) + (err.data && err.data.missing ? ' ' + err.data.missing.map(m => t('ck_' + m.key)).join(', ') + '.' : ''); if (err.message === 'missing_items') { anyway = true; $('#pubBtn').textContent = t('publish_anyway'); } }
    };
    if ($('#unpubBtn')) $('#unpubBtn').onclick = async () => { await J(`/api/teacher/lessons/${id}/status`, { status: 'draft' }); reload(); };
    confirmBtn($('#delBtn'), async () => { await api('/api/teacher/lessons/' + id, { method: 'DELETE' }); E.go('#/dashboard'); });
  }

  // ------------------------------------------------------------------ Guruh hisoboti
  const lessonRows = (ls, uid) => ls.length ? `<div class="tbl-wrap"><table class="tbl-s"><thead><tr><th>${esc(t('g_lesson'))}</th><th>${esc(t('watched_l'))}</th><th>${esc(t('g_answers'))}</th><th>${esc(t('g_state'))}</th><th>${esc(t('test_l'))}</th>${uid ? `<th>${esc(t('g_bkt'))}</th>` : ''}</tr></thead><tbody>${ls.map(l => `<tr><td><a href="#/lesson/${l.id}">${esc(tf(l, 'title'))}</a><br><span class="meta">${gradeL(l.grade)} ${esc(subjectName(l))}</span></td><td>${pct(l.percent)}${l.hidden_sec ? `<br><span class="meta">${l.hidden_sec} ${esc(t('g_sec'))} ${esc(t('g_hidden'))}</span>` : ''}</td><td>${l.total ? `${l.correct}/${l.answered} <span class="meta">(${l.total})</span>` : '—'}</td><td>${statePill(l.state)}</td><td>${l.test == null ? '—' : `${l.test}% ${levelPill(l.testLevel)}`}</td>${uid ? `<td data-bkt="${l.id}:${uid}">—</td>` : ''}</tr>`).join('')}</tbody></table></div>` : `<p class="meta">${esc(t('g_no_lessons'))}</p>`;
  async function groupPage(id) {
    if (!me() || me().role !== 'teacher') return E.go('#/login/teacher');
    const g = await api(`/api/groups/${id}/report`);
    main().innerHTML = E.pageHead(g.name, `${t('g_code')}: ${g.code}`, `<div class="crumbs"><a href="#/dashboard">← ${esc(t('nav_dashboard'))}</a></div>`) + `<div class="container dash"><p class="meta">${esc(t('g_no_diag'))}</p><p class="meta" id="bktNote"></p>
      ${g.members.length ? g.members.map(m => `<section class="panel-s ${m.help ? 'highlight' : ''}"><div class="sec-row"><h2>${esc(m.name)} ${m.help ? `<span class="pill-s s-help">! ${esc(t('g_help'))}</span>` : ''}</h2><button type="button" class="linkbtn" data-kick="${m.id}">${esc(t('g_remove'))}</button></div>${lessonRows(m.lessons, m.id)}</section>`).join('') : `<div class="empty">${E.IC.box}<p>${esc(t('g_empty'))}</p></div>`}
      ${g.members.length ? `<section class="panel-s"><h2>${esc(t('s_group'))}</h2>${window.EQ_STARS.groupGoal(g)}</section>` : ''}
      <section class="panel-s"><h2>${esc(t('g_spots'))}</h2>${g.spots.length ? `<ul class="plain">${g.spots.map(s => `<li><a href="#/lesson/${s.lesson_id}"><b>${esc(tf(s, 'title'))}</b></a> · ${P.mmss(s.from)}–${P.mmss(s.to)} · ${s.students} ${esc(t('g_students'))}</li>`).join('')}</ul>` : `<p class="meta">${esc(t('g_no_spots'))}</p>`}</section>
      <p><button type="button" class="linkbtn" id="gDel">${esc(t('g_delete'))}</button></p></div>`;
    if (g.members.length) api(`/api/groups/${id}/mastery`).then(r => {
      if (!r.available) return;
      let trained = false, any = false;
      main().querySelectorAll('[data-bkt]').forEach(td => { const [l, u] = td.dataset.bkt.split(':'); const s = r.skills[l]; if (s && s.users[u] != null) { td.innerHTML = pct(s.users[u]); any = true; trained = trained || s.fitted; } });
      if (any) $('#bktNote').textContent = t(trained ? 'g_bkt_fit' : 'g_bkt_start');
    }).catch(() => {});
    main().querySelectorAll('[data-kick]').forEach(b => confirmBtn(b, async () => { await api(`/api/groups/${id}/members/${b.dataset.kick}`, { method: 'DELETE' }); groupPage(id); }));
    confirmBtn($('#gDel'), async () => { await api('/api/groups/' + id, { method: 'DELETE' }); E.go('#/dashboard'); });
  }

  // ------------------------------------------------------------------ Sozlamalar
  async function settingsPage() {
    const u = me(); if (!u) return E.go('#/login');
    main().innerHTML = E.pageHead(t('settings'), '', `<div class="crumbs"><a href="#/dashboard">← ${esc(t('nav_dashboard'))}</a></div>`) + `<div class="container dash">
      <form id="needForm" class="panel-s"><h2>${esc(t('needs_title'))}</h2><p class="meta">${esc(t('needs_hint'))}</p>${['subtitles', 'sign', 'audio', 'simple', 'calm', 'contrast'].map(n => `<label class="chk"><input type="checkbox" name="needs" value="${n}" ${u.needs.includes(n) ? 'checked' : ''}> ${esc(t('need_' + n))}</label>`).join('')}<div class="ok-msg" id="needOk" role="status"></div><button class="btn btn-primary" style="margin-top:12px">${esc(t('save'))}</button></form>
      <form id="delForm" class="panel-s" novalidate><h2>${esc(t('del_account'))}</h2><p>${esc(t('del_account_hint'))}</p><div class="field short"><label for="dl_p">${esc(t('password'))}</label><input id="dl_p" type="password" autocomplete="current-password" required></div><div class="error" id="delErr" role="alert"></div><button class="btn btn-danger-o">${esc(t('del_account'))}</button></form></div>`;
    $('#needForm').onsubmit = async (e) => { e.preventDefault(); const r = await J('/api/me/needs', { needs: new FormData(e.target).getAll('needs') }, 'PUT'); u.needs = r.needs; E.applyNeeds(r.needs); $('#needOk').textContent = t('saved'); };
    $('#delForm').onsubmit = async (e) => { e.preventDefault(); $('#delErr').textContent = ''; try { await J('/api/me', { password: $('#dl_p').value }, 'DELETE'); location.href = '/'; } catch (err) { $('#delErr').textContent = errMsg(err); } };
  }

  window.EQ_LEARN = { lessonPage, studentSections, teacherSections, lessonRows };
  Object.assign(window.EQ_PORTAL.routes, { teach: teachPage, group: groupPage, settings: settingsPage });
})();
