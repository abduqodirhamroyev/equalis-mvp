// Equalis — kirish portallari, kabinetlar, karyera, yakuniy tekshiruv va sertifikatlar
(function () {
  'use strict';
  const E = window.EQ;
  const { api, esc, t, $ } = E;
  const tf = (o, f) => E.tf(o, f);
  const main = () => E.main();
  const ME = () => E.me();
  const ROLES = ['student', 'teacher'];
  const fmtDate = (s) => s ? String(s).slice(0, 10) : t('never');
  const errMsg = (e) => I18N[LANG]['err_' + e.message] ? t('err_' + e.message) : t('err_generic');
  const badge = (st) => `<span class="pill-s ${esc(st)}">${esc(t('st_' + st) !== 'st_' + st ? t('st_' + st) : t('s_' + st))}</span>`;
  const sBadge = (st) => `<span class="pill-s ${esc(st)}">${esc(t('s_' + st))}</span>`;
  const empLabel = (e) => t('emp_' + e);

  // ---------------------------------------------------------------------------
  // Kirish / ro'yxatdan o'tish — har bir rol uchun alohida tab
  // ---------------------------------------------------------------------------
  function authPage(mode, roleArg) {
    const reg = mode === 'register';
    let role = ROLES.includes(roleArg) ? roleArg : 'student';
    const draw = () => {
      main().innerHTML = `<div class="container"><div class="card auth-box wide">
        <h1>${esc(t(reg ? 'register_title' : 'login_title'))}</h1>
        <p class="meta">${esc(t(reg ? 'register_as' : 'login_as'))}</p>
        <div class="role-tabs" role="tablist">
          ${ROLES.map(r => `<button type="button" role="tab" class="role-tab ${r === role ? 'on' : ''}" aria-selected="${r === role}" data-r="${r}">
            <b>${esc(t('role_' + r))}</b><small>${esc(t('portal_' + r + '_d'))}</small></button>`).join('')}
        </div>
        <form id="authForm" novalidate>
          <div class="error" id="authErr" role="alert"></div>
          ${reg ? `<div class="field"><label for="f_name">${esc(t('name'))}</label><input id="f_name" name="name" autocomplete="name" required></div>` : ''}
          <div class="field"><label for="f_email">${esc(t('email'))}</label><input id="f_email" name="email" type="email" autocomplete="email" required></div>
          <div class="field"><label for="f_pass">${esc(t('password'))}</label><input id="f_pass" name="password" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="8">${reg ? `<small>${esc(t('password_hint'))}</small>` : ''}</div>
          ${reg && role === 'teacher' ? `<div class="field"><label for="f_child">${esc(t('student_email_opt'))}</label><input id="f_child" name="student_email" type="email"><small>${esc(t('student_email_hint'))}</small></div>` : ''}
          ${reg && role === 'student' ? `<label class="chk"><input type="checkbox" name="minor" id="f_minor"> ${esc(t('minor'))}</label><div id="guardBox" hidden><div class="field"><label for="f_guard">${esc(t('guardian'))}</label><input id="f_guard" name="guardian_name"></div><label class="chk"><input type="checkbox" name="guardian_consent"> ${esc(t('guardian_ok'))}</label></div>` : ''}
          <button class="btn btn-primary" style="width:100%" type="submit">${esc(t(reg ? 'register' : 'login'))}</button>
        </form>
        <p style="margin-top:18px;text-align:center">${esc(t(reg ? 'have_account' : 'no_account'))} <a href="#/${reg ? 'login' : 'register'}/${role}">${esc(t(reg ? 'login' : 'register'))}</a></p>
      </div></div>`;
      main().querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
        const keep = Object.fromEntries(new FormData($('#authForm')));
        role = b.dataset.r; history.replaceState(null, '', `#/${mode}/${role}`); draw();
        ['name', 'email', 'password'].forEach(k => { const el = $('#authForm [name=' + k + ']'); if (el && keep[k]) el.value = keep[k]; });
        main().querySelector(`[data-r="${role}"]`).focus();
      });
      if ($('#f_minor')) $('#f_minor').onchange = (e) => { $('#guardBox').hidden = !e.target.checked; };
      $('#authForm').onsubmit = async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.target)); body.role = role;
        try {
          await api('/api/auth/' + (reg ? 'register' : 'login'), { method: 'POST', body: JSON.stringify(body) });
          E.setMe(await api('/api/me')); E.go('#/dashboard');
        } catch (err) {
          let msg = errMsg(err);
          if (err.message === 'wrong_role' && err.data && err.data.role) msg += ' ' + t('role_' + err.data.role);
          $('#authErr').textContent = msg;
        }
      };
    };
    draw();
  }

  // ---------------------------------------------------------------------------
  // Kabinetlar
  // ---------------------------------------------------------------------------
  async function dashboard() {
    const me = ME().user;
    if (!me) return E.go('#/login');
    if (location.pathname !== '/' + me.role) { location.replace('/' + me.role); return; }
    if (me.role === 'teacher') return teacherDash(me);
    return studentDash(me);
  }

  const head = (title, me) => `<div class="page-head"><div class="container">
    <span class="kicker">${esc(t('role_' + me.role))}</span><h1>${esc(title)}</h1><p>${esc(me.name)} · ${esc(me.email)} · <a href="#/settings">${esc(t('settings'))}</a></p></div></div>`;

  const certCard = (c) => `<a class="card cert-card" href="#/certificate/${esc(c.code)}">
      <div class="cert-ic" aria-hidden="true">${ICON.medal}</div><div><b>${esc(tf(c, 'title'))}</b><br><span class="meta">${esc(c.code)} · ${fmtDate(c.issued_at)}</span></div></a>`;

  async function studentDash(me) {
    const [o, reqs, apps, notes] = await Promise.all([api('/api/me/overview'), api('/api/me/link-requests'), api('/api/me/applications'), api('/api/me/notes')]);
    const pending = reqs.filter(r => r.status === 'pending');
    main().innerHTML = head(t('dash_student'), me) + `<div class="container dash">
      ${pending.length ? `<section class="panel-s highlight"><h2>${esc(t('link_requests'))}</h2>
        ${pending.map(r => `<div class="req-row"><span><b>${esc(r.name)}</b> (${esc(t('role_' + r.role))}, ${esc(r.email)}) — ${esc(t('link_req_text'))}</span>
          <span class="actions-s"><button class="btn btn-primary btn-sm" data-ok="${r.id}">${esc(t('approve'))}</button><button class="btn btn-ghost btn-sm" data-no="${r.id}">${esc(t('reject'))}</button></span></div>`).join('')}
      </section>` : ''}
      <div id="learnSec" class="dash"></div>
      <section><h2>${esc(t('my_courses'))}</h2>
        ${o.courses.length ? `<div class="grid g3">${o.courses.map(E.courseCard).join('')}</div>` : `<div class="empty">${E.IC.box}<p>${esc(t('profile_empty'))}</p><a class="btn btn-primary" href="#/school">${esc(t('hero_cta'))}</a></div>`}
      </section>
      <section id="tasksSec"></section>
      <section><h2>${esc(t('my_certificates'))}</h2>
        ${o.certificates.length ? `<div class="grid g3">${o.certificates.map(certCard).join('')}</div>` : `<p class="meta">${esc(t('no_certs'))}</p>`}
      </section>
      <div class="grid g2">
        <section class="panel-s"><h2>${esc(t('my_applications'))}</h2>
          ${apps.length ? `<ul class="plain">${apps.map(a => `<li><a href="#/vacancy/${a.vacancy_id}"><b>${esc(tf(a, 'title'))}</b></a> — ${esc(a.company)}<br><span class="meta">${fmtDate(a.created_at)}</span> ${sBadge(a.status)}</li>`).join('')}</ul>`
            : `<p class="meta">${esc(t('no_apps'))} <a href="#/careers">${esc(t('nav_careers'))}</a></p>`}
        </section>
        <section class="panel-s"><h2>${esc(t('teacher_notes'))}</h2>
          ${notes.length ? notes.map(n => `<div class="note"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><span class="meta">${esc(n.author)} · ${fmtDate(n.created_at)}</span></div>`).join('') : `<p class="meta">${esc(t('no_notes'))}</p>`}
          ${reqs.filter(r => r.status === 'approved').length ? `<h3 style="margin-top:18px">${esc(t('link_requests'))}</h3><ul class="plain">${reqs.filter(r => r.status === 'approved').map(r => `<li>${esc(r.name)} (${esc(t('role_' + r.role))}) ${badge('approved')} <button class="linkbtn" data-rm="${r.id}">${esc(t('remove'))}</button></li>`).join('')}</ul>` : ''}
        </section>
      </div>
    </div>`;
    if (window.EQ_TASKS) window.EQ_TASKS.mount($('#tasksSec'), 'student', []);
    window.EQ_LEARN.studentSections($('#learnSec')).catch(() => {});
    main().querySelectorAll('[data-ok],[data-no]').forEach(b => b.onclick = async () => {
      await api('/api/me/link-requests/' + (b.dataset.ok || b.dataset.no), { method: 'POST', body: JSON.stringify({ approve: !!b.dataset.ok }) });
      studentDash(me);
    });
    main().querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { await api('/api/links/' + b.dataset.rm, { method: 'DELETE' }); studentDash(me); });
  }

  function linkForm(labelKey) {
    return `<form id="linkForm" class="inline-form" novalidate>
      <div class="field" style="flex:1;margin:0"><label for="l_email">${esc(t(labelKey))}</label><input id="l_email" name="email" type="email" required></div>
      <button class="btn btn-primary">${esc(t('send_request'))}</button></form><div class="error" id="linkErr" role="alert"></div><div id="linkOk" class="ok-msg" role="status"></div>`;
  }
  function bindLinkForm(reload) {
    $('#linkForm').onsubmit = async (e) => {
      e.preventDefault(); $('#linkErr').textContent = ''; $('#linkOk').textContent = '';
      try { await api('/api/links', { method: 'POST', body: JSON.stringify({ email: e.target.email.value }) }); $('#linkOk').textContent = t('request_sent'); e.target.reset(); setTimeout(reload, 900); }
      catch (err) { $('#linkErr').textContent = errMsg(err); }
    };
  }
  const resourceList = (items) => items.length ? `<div class="grid g2">${items.map(m => `<div class="card mat-card">
      <div class="file-badge ${esc(m.file_type)}" aria-hidden="true">${esc(m.file_type)}</div>
      <div class="body"><h3>${esc(tf(m, 'title'))}</h3>${tf(m, 'desc') ? `<p>${esc(tf(m, 'desc'))}</p>` : ''}
      <a class="btn btn-primary btn-sm" style="margin-top:8px" href="/api/materials/${m.id}/download">${esc(t('download'))}</a></div></div>`).join('')}</div>`
    : `<p class="meta">${esc(t('no_resources'))}</p>`;

  function learnerCards(links) {
    return links.map(k => k.status !== 'approved'
      ? `<div class="card learner pending"><b>${esc(k.email)}</b><p class="meta">${badge(k.status)} ${esc(t('waiting_approval'))}</p>
          <button class="linkbtn" data-rm="${k.id}">${esc(t('remove'))}</button></div>`
      : `<div class="card learner"><div class="learner-top"><div class="ring" style="--p:${k.avgProgress}"><b>${k.avgProgress}%</b></div>
          <div><h3 style="margin:0">${esc(k.name)}</h3><span class="meta">${esc(k.email)}</span></div></div>
          <dl class="stats-dl">
            <div><dt>${esc(t('courses_count'))}</dt><dd>${k.courses}</dd></div>
            <div><dt>${esc(t('completed_courses'))}</dt><dd>${k.completedCourses}</dd></div>
            <div><dt>${esc(t('lessons_done'))}</dt><dd>${k.lessonsDone}</dd></div>
            <div><dt>${esc(t('certificates'))}</dt><dd>${k.certificates}</dd></div>
          </dl>
          <p class="meta">${esc(t('last_active'))}: ${fmtDate(k.lastActive)}</p>
          <div class="actions-s"><a class="btn btn-primary btn-sm" href="#/child/${k.student_id}">${esc(t('view_details'))}</a><button class="linkbtn" data-rm="${k.id}">${esc(t('remove'))}</button></div></div>`).join('');
  }

  async function teacherDash(me) {
    const [links, res, mine] = await Promise.all([api('/api/links'), api('/api/resources'), api('/api/notes/mine')]);
    const approved = links.filter(k => k.status === 'approved');
    main().innerHTML = head(t('dash_teacher'), me) + `<div class="container dash">
      <div id="teachSec" class="dash"></div>
      <section class="panel-s"><h2>${esc(t('add_student'))}</h2>${linkForm('email')}<p class="meta" style="margin-top:6px">${esc(t('student_email_hint'))}</p></section>
      <section><h2>${esc(t('my_students'))}</h2>${links.length ? `<div class="grid g3">${learnerCards(links)}</div>` : `<p class="meta">${esc(t('no_students'))}</p>`}</section>
      ${approved.length ? `<section class="panel-s"><h2>${esc(t('completion_status'))}</h2><div class="tbl-wrap"><table class="tbl-s">
        <thead><tr><th>${esc(t('student_label'))}</th><th>${esc(t('courses_count'))}</th><th>${esc(t('completed_courses'))}</th><th>${esc(t('lessons_done'))}</th><th>${esc(t('certificates'))}</th><th>${esc(t('progress_label'))}</th><th>${esc(t('last_active'))}</th></tr></thead>
        <tbody>${approved.map(k => `<tr><td><a href="#/child/${k.student_id}">${esc(k.name)}</a></td><td>${k.courses}</td><td>${k.completedCourses}</td><td>${k.lessonsDone}</td><td>${k.certificates}</td>
          <td style="min-width:140px"><div class="progress"><span style="width:${k.avgProgress}%"></span></div> ${k.avgProgress}%</td><td>${fmtDate(k.lastActive)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
      <section id="tasksSec"></section>
      <div class="grid g2">
        <section class="panel-s"><h2>${esc(t('submit_proposal'))} / ${esc(t('support_note'))}</h2>
          <form id="noteForm" novalidate>
            <div class="field"><label for="n_kind">${esc(t('status_label'))}</label><select id="n_kind" name="kind">
              <option value="proposal">${esc(t('k_proposal'))}</option>${approved.length ? `<option value="note">${esc(t('k_note'))}</option>` : ''}</select></div>
            <div class="field" id="n_for" hidden><label for="n_student">${esc(t('note_for'))}</label><select id="n_student" name="student_id">${approved.map(k => `<option value="${k.student_id}">${esc(k.name)}</option>`).join('')}</select></div>
            <div class="field"><label for="n_title">${esc(t('f_title'))}</label><input id="n_title" name="title" required maxlength="200"></div>
            <div class="field"><label for="n_body">${esc(t('f_body'))}</label><textarea id="n_body" name="body" rows="4" required></textarea></div>
            <div class="error" id="noteErr" role="alert"></div><div id="noteOk" class="ok-msg" role="status"></div>
            <button class="btn btn-primary">${esc(t('send'))}</button>
          </form>
        </section>
        <section class="panel-s"><h2>${esc(t('my_submissions'))}</h2>
          ${mine.length ? mine.map(n => `<div class="note"><b>${esc(n.title)}</b> <span class="meta">· ${esc(t('k_' + n.kind))}${n.student ? ' — ' + esc(n.student) : ''}</span> ${sBadge(n.status)}<p>${esc(n.body)}</p><span class="meta">${fmtDate(n.created_at)}</span></div>`).join('') : `<p class="meta">${esc(t('no_notes'))}</p>`}
        </section>
      </div>
      <section><h2>${esc(t('teaching_materials'))}</h2>${resourceList(res)}</section>
    </div>`;
    if (window.EQ_TASKS) window.EQ_TASKS.mount($('#tasksSec'), 'teacher', approved);
    window.EQ_LEARN.teacherSections($('#teachSec')).catch(() => {});
    bindLinkForm(() => teacherDash(me));
    main().querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { await api('/api/links/' + b.dataset.rm, { method: 'DELETE' }); teacherDash(me); });
    $('#n_kind').onchange = (e) => { $('#n_for').hidden = e.target.value !== 'note'; };
    $('#noteForm').onsubmit = async (e) => {
      e.preventDefault(); $('#noteErr').textContent = '';
      const body = Object.fromEntries(new FormData(e.target));
      try { await api('/api/notes', { method: 'POST', body: JSON.stringify(body) }); $('#noteOk').textContent = t('sent_ok'); setTimeout(() => teacherDash(me), 800); }
      catch (err) { $('#noteErr').textContent = errMsg(err); }
    };
  }

  async function childPage(id) {
    const me = ME().user;
    if (!me || me.role !== 'teacher') return E.go('#/login');
    const o = await api('/api/students/' + id + '/overview');
    main().innerHTML = `<div class="page-head"><div class="container"><div class="crumbs"><a href="#/dashboard">← ${esc(t('nav_dashboard'))}</a></div>
      <span class="kicker">${esc(t('role_student'))}</span><h1>${esc(o.student.name)}</h1><p>${esc(o.student.email)} · ${esc(t('last_active'))}: ${fmtDate(o.lastActive)}</p></div></div>
      <div class="container dash">
        <section><h2>${esc(t('courses_count'))}</h2>
          ${o.courses.length ? `<div class="tbl-wrap"><table class="tbl-s"><thead><tr><th>${esc(t('course_label'))}</th><th>${esc(t('progress_label'))}</th><th>${esc(t('lessons_done'))}</th><th>${esc(t('completion_check'))}</th><th>${esc(t('certificates'))}</th></tr></thead><tbody>
            ${o.courses.map(c => `<tr><td><a href="#/course/${c.id}">${esc(tf(c, 'title'))}</a></td>
              <td style="min-width:150px"><div class="progress"><span style="width:${c.progress.percent}%"></span></div> ${c.progress.percent}%</td>
              <td>${c.completion.done}/${c.completion.total}</td>
              <td>${c.completion.hasQuiz ? (c.completion.passed ? '✓ ' + c.completion.bestScore + '%' : (c.completion.bestScore != null ? c.completion.bestScore + '%' : '—')) : '—'}</td>
              <td>${c.completion.certificate ? `<a href="#/certificate/${esc(c.completion.certificate.code)}">${ICON.medal} ${esc(c.completion.certificate.code)}</a>` : '—'}</td></tr>`).join('')}
          </tbody></table></div>` : `<p class="meta">${esc(t('profile_empty'))}</p>`}
        </section>
        <section class="panel-s"><h2>${esc(t('g_report'))}</h2>${window.EQ_LEARN.lessonRows(o.lessons)}</section>
        <div class="grid g2">
          <section class="panel-s"><h2>${esc(t('completed_lessons'))}</h2>
            ${o.completedLessons.length ? `<ul class="plain">${o.completedLessons.map(l => `<li>✓ <b>${esc(tf(l, 'title'))}</b><br><span class="meta">${esc(LANG === 'ru' ? (l.course_ru || tc(l.course_uz)) : LANG === 'en' ? (l.course_en || tc(l.course_uz)) : l.course_uz)} · ${fmtDate(l.updated_at)}</span></li>`).join('')}</ul>` : `<p class="meta">${esc(t('profile_empty'))}</p>`}
          </section>
          <section class="panel-s"><h2>${esc(t('certificates'))}</h2>
            ${o.certificates.length ? o.certificates.map(certCard).join('') : `<p class="meta">${esc(t('no_certs'))}</p>`}
            <h2 style="margin-top:22px">${esc(t('teacher_notes'))}</h2>
            ${o.notes.length ? o.notes.map(n => `<div class="note"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><span class="meta">${esc(n.author)} · ${fmtDate(n.created_at)}</span></div>`).join('') : `<p class="meta">${esc(t('no_notes'))}</p>`}
          </section>
        </div>
      </div>`;
  }

  // ---------------------------------------------------------------------------
  // Yakuniy tekshiruv va sertifikat
  // ---------------------------------------------------------------------------
  async function completionBox(course, box) {
    let c;
    try { c = await api('/api/courses/' + course.id + '/completion'); } catch (e) { return; }
    if (!box.isConnected) return;
    let inner = `<h3 style="margin-top:20px">${esc(t('completion_check'))}</h3>`;
    if (c.certificate) inner += `<p>✓ ${esc(t('check_passed'))}</p><a class="btn btn-amber" style="width:100%" href="#/certificate/${esc(c.certificate.code)}">${ICON.medal} ${esc(t('view_certificate'))}</a>`;
    else if (!c.allWatched) inner += `<p class="meta">${esc(t('finish_first'))} (${c.done}/${c.total})</p>`;
    else if (c.hasQuiz && !c.passed) inner += `${c.bestScore != null ? `<p class="meta">${esc(t('best_score'))}: ${c.bestScore}%</p>` : ''}<a class="btn btn-amber" style="width:100%" href="#/quiz/${course.id}">${esc(t('take_check'))}</a>`;
    else inner += `<button class="btn btn-amber" style="width:100%" id="getCert">${ICON.medal} ${esc(t('get_certificate'))}</button>`;
    box.innerHTML = inner;
    const gc = box.querySelector('#getCert');
    if (gc) gc.onclick = async () => { try { const r = await api('/api/courses/' + course.id + '/certificate', { method: 'POST' }); E.go('#/certificate/' + r.code); } catch (e) { box.insertAdjacentHTML('beforeend', `<div class="error">${esc(errMsg(e))}</div>`); } };
  }

  async function quizPage(courseId) {
    if (!ME().user || ME().user.role !== 'student') return E.go('#/login/student');
    const d = await api('/api/courses/' + courseId + '/quiz');
    const qText = (q) => (LANG !== 'uz' && q['q_' + LANG]) || q.q_uz;
    const oText = (o) => (LANG !== 'uz' && o[LANG]) || o.uz;
    main().innerHTML = `<div class="page-head"><div class="container"><div class="crumbs"><a href="#/course/${courseId}">← ${esc(tf(d.course, 'title'))}</a></div>
      <h1>${esc(t('completion_check'))}</h1><p>${esc(t('quiz_intro'))} ${d.completion.passPercent}%.</p></div></div>
      <div class="container"><form id="quizForm" class="quiz">
        ${d.questions.map((q, i) => `<fieldset class="card q-card"><legend><b>${i + 1}.</b> ${esc(qText(q))}</legend>
          ${q.options.map((o, j) => `<label class="opt"><input type="radio" name="q${q.id}" value="${j}"> <span>${esc(oText(o))}</span></label>`).join('')}</fieldset>`).join('')}
        <div class="error" id="quizErr" role="alert"></div>
        <div id="quizRes" role="status" aria-live="polite"></div>
        <button class="btn btn-primary">${esc(t('submit_answers'))}</button>
      </form></div>`;
    $('#quizForm').onsubmit = async (e) => {
      e.preventDefault(); $('#quizErr').textContent = '';
      const answers = {};
      for (const q of d.questions) { const v = e.target['q' + q.id].value; if (v === '') { $('#quizErr').textContent = t('answer_all'); return; } answers[q.id] = +v; }
      try {
        const r = await api('/api/courses/' + courseId + '/quiz', { method: 'POST', body: JSON.stringify({ answers }) });
        $('#quizRes').innerHTML = r.passed
          ? `<div class="result good"><h2>${esc(t('passed_msg'))}</h2><p>${esc(t('your_score'))}: <b>${r.score}%</b> (${r.right}/${r.total})</p><a class="btn btn-amber" href="#/certificate/${esc(r.certificate.code)}">${ICON.medal} ${esc(t('view_certificate'))}</a></div>`
          : `<div class="result try"><h2>${esc(t('failed_msg'))}</h2><p>${esc(t('your_score'))}: <b>${r.score}%</b> (${r.right}/${r.total})</p><a class="btn btn-ghost" href="#/course/${courseId}">← ${esc(t('course_lessons'))}</a></div>`;
        $('#quizRes').scrollIntoView({ block: 'center' });
      } catch (err) { $('#quizErr').textContent = errMsg(err); }
    };
  }

  async function certificatePage(code) {
    let c;
    try { c = await api('/api/certificates/' + encodeURIComponent(code)); }
    catch (e) { if (e.stale) throw e; main().innerHTML = `<div class="container" style="padding-top:40px">${E.emptyBox('cert_not_found')}</div>`; return; }
    const url = location.origin + '/#/certificate/' + c.code;
    main().innerHTML = `<div class="container cert-wrap">
      <div class="no-print" style="display:flex;gap:10px;justify-content:flex-end;margin:20px 0"><button class="btn btn-primary" id="printBtn">⬇ ${esc(t('cert_print'))}</button></div>
      <article class="certificate" aria-label="${esc(t('cert_title'))}">
        <div class="cert-inner">
          <div class="cert-brand"><span class="logo-mark" aria-hidden="true"></span> Equalis</div>
          <h1>${esc(t('cert_title'))}</h1>
          <p class="cert-lead">${esc(t('cert_awarded'))}</p>
          <p class="cert-name">${esc(c.name)}</p>
          <p class="cert-course">«${esc(tf(c, 'title'))}» ${esc(t('cert_for'))}</p>
          <div class="cert-meta">
            <div><span>${esc(t('cert_date'))}</span><b>${fmtDate(c.issued_at)}</b></div>
            <div><span>${esc(t('cert_code'))}</span><b>${esc(c.code)}</b></div>
          </div>
          <p class="cert-verify">${esc(t('cert_verify'))}: ${esc(url)}</p>
        </div>
      </article></div>`;
    $('#printBtn').onclick = () => window.print();
  }

  // ---------------------------------------------------------------------------
  // Karyera
  // ---------------------------------------------------------------------------
  async function careersPage(arg) {
    const params = new URLSearchParams(location.hash.split('?')[1] || '');
    const sp = params.get('s') || '', ty = params.get('t') || '';
    const [list, specs] = await Promise.all([api('/api/vacancies?' + new URLSearchParams({ specialty: sp, type: ty })), api('/api/specialties')]);
    const go = (s, ty2) => E.go('#/careers?' + new URLSearchParams({ s, t: ty2 }));
    main().innerHTML = E.pageHead(t('careers_title'), t('careers_sub')) + `<div class="container">
      <div class="filters" role="group" aria-label="${esc(t('v_specialty'))}">
        <button class="chip" data-s="" aria-pressed="${!sp}">${esc(t('all_specialties'))}</button>
        ${specs.map(x => `<button class="chip" data-s="${esc(x.specialty)}" aria-pressed="${sp === x.specialty}">${esc(x.specialty)} <small>(${x.c})</small></button>`).join('')}
      </div>
      <div class="filters" role="group">
        <button class="chip" data-t="" aria-pressed="${!ty}">${esc(t('all_types_emp'))}</button>
        ${['full', 'part', 'remote', 'intern'].map(e => `<button class="chip" data-t="${e}" aria-pressed="${ty === e}">${esc(empLabel(e))}</button>`).join('')}
      </div>
      ${list.length ? `<div class="grid g2">${list.map(v => `<a class="card vac-card" href="#/vacancy/${v.id}">
          <div class="vac-top"><span class="tag">${esc(v.specialty)}</span><span class="tag emp">${esc(empLabel(v.employment))}</span></div>
          <h3>${esc(tf(v, 'title'))}</h3>
          <p class="meta">${esc(v.company)}${v.location ? ', ' + esc(v.location) : ''}${v.salary ? ', ' + esc(v.salary) : ''}</p>
          ${v.accessibility ? `<p class="access">♿ ${esc(v.accessibility)}</p>` : ''}
        </a>`).join('')}</div>` : E.emptyBox('empty_vacancies')}
    </div>`;
    main().querySelectorAll('button[data-s]').forEach(b => b.onclick = () => go(b.dataset.s, ty));
    main().querySelectorAll('[data-t]').forEach(b => b.onclick = () => go(sp, b.dataset.t));
  }

  async function vacancyPage(id) {
    const v = await api('/api/vacancies/' + id);
    const me = ME().user;
    const row = (k, val) => val ? `<div><dt>${esc(t(k))}</dt><dd>${esc(val)}</dd></div>` : '';
    let applyBox;
    if (!me) applyBox = `<div class="notice">${esc(t('login_to_apply'))} <a href="#/login/student">${esc(t('login'))}</a></div>`;
    else if (me.role !== 'student') applyBox = `<div class="notice">${esc(t('only_students_apply'))}</div>`;
    else if (v.myApplication) applyBox = `<div class="ok-box">✓ ${esc(t('already_applied'))} — ${sBadge(v.myApplication.status)}</div>`;
    else applyBox = `<form id="applyForm" novalidate>
        <div class="field"><label for="a_phone">${esc(t('f_phone'))}</label><input id="a_phone" name="phone" type="tel" autocomplete="tel" required></div>
        <div class="field"><label for="a_msg">${esc(t('f_cover'))}</label><textarea id="a_msg" name="message" rows="4"></textarea></div>
        <div class="error" id="applyErr" role="alert"></div>
        <button class="btn btn-amber" style="width:100%">${esc(t('apply'))}</button></form>`;
    main().innerHTML = `<div class="page-head"><div class="container"><div class="crumbs"><a href="#/careers">← ${esc(t('nav_careers'))}</a></div>
      <div class="vac-top"><span class="tag">${esc(v.specialty)}</span><span class="tag emp">${esc(empLabel(v.employment))}</span></div>
      <h1>${esc(tf(v, 'title'))}</h1><p>${esc(v.company)}</p></div></div>
      <div class="container"><div class="player-layout">
        <div class="card">${tf(v, 'desc') ? `<div class="prose">${esc(tf(v, 'desc')).replace(/\n/g, '<br>')}</div>` : ''}
          <dl class="vac-dl">${row('v_specialty', v.specialty)}${row('v_location', v.location)}${row('v_salary', v.salary)}${row('v_access', v.accessibility)}${row('v_contact', v.contact)}${row('v_deadline', v.deadline)}</dl>
        </div>
        <aside class="card"><h2 style="font-size:1.4rem">${esc(t('apply'))}</h2><div id="applyBox">${applyBox}</div></aside>
      </div></div>`;
    const f = $('#applyForm');
    if (f) f.onsubmit = async (e) => {
      e.preventDefault(); $('#applyErr').textContent = '';
      try { await api('/api/vacancies/' + id + '/apply', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); $('#applyBox').innerHTML = `<div class="ok-box">✓ ${esc(t('applied_ok'))}</div>`; }
      catch (err) { $('#applyErr').textContent = errMsg(err); }
    };
  }

  window.EQ_PORTAL = {
    completionBox,
    routes: {
      login: (arg) => authPage('login', arg),
      register: (arg) => authPage('register', arg),
      dashboard, profile: dashboard,
      child: childPage,
      quiz: quizPage,
      certificate: certificatePage,
      careers: careersPage,
      vacancy: vacancyPage
    }
  };
})();
