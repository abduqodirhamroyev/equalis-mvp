// Equalis — vazifalar va Telegram uslubidagi yozishma (matn, ovozli xabar, videoxabar, fayllar)
(function () {
  'use strict';
  const E = window.EQ;
  const { api, esc, t, $ } = E;
  const MAX = 50 * 1024 * 1024;
  const errMsg = (e) => I18N[LANG]['err_' + e.message] ? t('err_' + e.message) : t('err_generic');
  const fmtSize = (b) => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const hhmm = (s) => (s || '').slice(11, 16);
  const day = (s) => (s || '').slice(0, 10);
  const stPill = (st) => `<span class="pill-s ts-${esc(st)}">${esc(t('ts_' + st))}</span>`;

  // ---------------------------------------------------------------------------
  // Kabinetdagi vazifalar bo'limi
  // ---------------------------------------------------------------------------
  async function mount(el, role, approvedStudents) {
    const list = await api('/api/assignments');
    const rows = list.length ? `<ul class="task-list">${list.map(a => `<li><a href="#/task/${a.id}" class="task-row">
        <span class="task-main"><b>${esc(a.title)}</b><span class="meta">${esc(role === 'teacher' ? a.student_name : a.teacher_name)}${a.due_date ? ' · ' + esc(t('due')) + ': ' + esc(a.due_date) : ''}</span></span>
        <span class="task-side">${stPill(a.status)}${a.grade != null ? ` <span class="pill-s">${a.grade}</span>` : ''}${a.unread ? ` <span class="unread" aria-label="${a.unread} ${esc(t('new_msgs'))}">${a.unread}</span>` : ''}</span></a></li>`).join('')}</ul>`
      : `<p class="meta">${esc(t('no_tasks'))}</p>`;
    if (role === 'student') { el.innerHTML = `<h2>${esc(t('my_tasks'))}</h2>${rows}`; return; }
    el.innerHTML = `<h2>${esc(t('tasks_title'))}</h2>
      <div class="grid g2">
        <div class="panel-s"><h3>${esc(t('new_task'))}</h3>
          ${approvedStudents.length ? `<form id="taskForm" novalidate>
            <fieldset class="field" style="border:0;padding:0"><legend style="font-weight:700;margin-bottom:6px">${esc(t('choose_students'))}</legend>
              ${approvedStudents.map(s => `<label class="chk"><input type="checkbox" name="student_ids" value="${s.student_id}"> ${esc(s.name)}</label>`).join('')}</fieldset>
            <div class="field"><label for="tk_title">${esc(t('f_title'))}</label><input id="tk_title" name="title" required maxlength="200"></div>
            <div class="field"><label for="tk_desc">${esc(t('task_desc'))}</label><textarea id="tk_desc" name="description" rows="3"></textarea></div>
            <div class="field"><label for="tk_due">${esc(t('due'))}</label><input id="tk_due" name="due_date" type="date"></div>
            <div class="error" id="taskErr" role="alert"></div>
            <button class="btn btn-primary">${esc(t('give_task'))}</button></form>` : `<p class="meta">${esc(t('no_linked_students'))}</p>`}
        </div>
        <div class="panel-s">${rows}</div>
      </div>`;
    const f = $('#taskForm');
    if (f) f.onsubmit = async (e) => {
      e.preventDefault(); $('#taskErr').textContent = '';
      const fd = new FormData(e.target);
      const body = { title: fd.get('title'), description: fd.get('description'), due_date: fd.get('due_date'), student_ids: fd.getAll('student_ids') };
      try { const r = await api('/api/assignments', { method: 'POST', body: JSON.stringify(body) }); E.go('#/task/' + r.ids[0]); }
      catch (err) { $('#taskErr').textContent = errMsg(err); }
    };
  }

  // Sarlavhadagi "Kabinet" tugmasida o'qilmagan xabarlar soni
  async function badge() {
    const me = E.me().user;
    const a = document.querySelector('#authArea a[data-cabinet]');
    if (!me || !a || !['teacher', 'student'].includes(me.role)) return;
    try {
      const { unread } = await fetch('/api/assignments/unread', { credentials: 'same-origin' }).then(r => r.json());
      let b = a.querySelector('.unread');
      if (unread) { if (!b) { b = document.createElement('span'); b.className = 'unread'; a.appendChild(b); } b.textContent = unread; b.setAttribute('aria-label', unread + ' ' + t('new_msgs')); }
      else if (b) b.remove();
    } catch (e) {}
  }
  setInterval(badge, 30000);
  window.addEventListener('hashchange', () => setTimeout(badge, 600));
  setTimeout(badge, 1200);

  // ---------------------------------------------------------------------------
  // Yozishma sahifasi
  // ---------------------------------------------------------------------------
  let cleanup = null;
  window.addEventListener('hashchange', () => { if (cleanup) { cleanup(); cleanup = null; } });

  function uploadXHR(url, fd, onProgress) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('POST', url); x.withCredentials = true;
      x.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100)); };
      x.onload = () => { let d = null; try { d = JSON.parse(x.responseText); } catch (e) {} x.status < 300 ? resolve(d) : reject(new Error((d && d.error) || (x.status === 413 ? 'file_too_large' : 'generic'))); };
      x.onerror = () => reject(new Error('generic'));
      x.send(fd);
    });
  }

  function renderMsg(m, me, a) {
    const mine = m.sender_id === me;
    if (m.kind === 'system') {
      const [, st, g] = (m.body || '').split(':');
      return `<div class="msg-sys">${esc(t('sys_' + st))}${g ? ` — ${esc(t('grade_label'))}: ${esc(g)}` : ''} · ${hhmm(m.created_at)}</div>`;
    }
    const url = `/api/messages/${m.id}/file`;
    let inner = '';
    const mime = m.mime || '';
    if (m.kind === 'audio') inner = `<audio controls preload="metadata" src="${url}"></audio>`;
    else if (m.kind === 'videonote') inner = `<video class="vnote" playsinline preload="metadata" src="${url}" tabindex="0" role="button" aria-label="${esc(t('rec_video'))} — ▶/❚❚"></video><span class="vnote-play" aria-hidden="true">${ICON.play}</span>`;
    else if (m.kind === 'file') {
      if (mime.startsWith('video/')) inner = `<video class="vfile" controls playsinline preload="metadata" src="${url}"></video>`;
      else if (mime.startsWith('image/')) inner = `<a href="${url}" target="_blank" rel="noopener"><img class="ifile" src="${url}" alt="${esc(m.file_name)}"></a>`;
      else if (mime.startsWith('audio/')) inner = `<audio controls preload="metadata" src="${url}"></audio>`;
      inner += `<a class="file-chip" href="${url}?download=1"><span aria-hidden="true">${ICON.file}</span><span><b>${esc(m.file_name)}</b><br><small>${fmtSize(m.file_size || 0)} · ${esc(t('download'))}</small></span></a>`;
    }
    if (m.body) inner += `<div class="msg-text">${esc(m.body).replace(/\n/g, '<br>')}</div>`;
    return `<div class="msg ${mine ? 'mine' : 'theirs'} ${m.kind}" data-id="${m.id}">
      ${!mine ? `<span class="msg-from">${esc(m.sender)}</span>` : ''}${inner}<span class="msg-time">${hhmm(m.created_at)}</span></div>`;
  }

  async function threadPage(id) {
    const me = E.me().user;
    if (!me) return E.go('#/login');
    const a = await api('/api/assignments/' + id);
    const isT = a.teacher_id === me.id;
    const other = isT ? a.student : a.teacher;
    const main = E.main();
    main.innerHTML = `<div class="container chat-page">
      <div class="crumbs" style="padding-top:22px"><a href="#/dashboard">← ${esc(t('nav_dashboard'))}</a></div>
      <div class="chat">
        <header class="chat-head">
          <div class="avatar" aria-hidden="true">${esc((other.name || '?').charAt(0))}</div>
          <div class="chat-title"><h1>${esc(a.title)}</h1><span class="meta">${esc(isT ? t('student_l') : t('teacher_l'))}: ${esc(other.name)}${a.due_date ? ' · ' + esc(t('due')) + ': ' + esc(a.due_date) : ''}</span></div>
          <div class="chat-status" id="chatStatus"></div>
        </header>
        <div class="chat-actions" id="chatActions"></div>
        <div class="chat-log" id="log" role="log" aria-live="polite" aria-label="${esc(a.title)}"></div>
        <div class="rec-bar" id="recBar" hidden></div>
        <form class="composer" id="composer">
          <label class="icon-btn" title="${esc(t('attach'))}"><input type="file" id="fileIn" hidden accept="video/*,audio/*,image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.odt,.zip"><span aria-hidden="true">${ICON.clip}</span><span class="sr-only">${esc(t('attach'))}</span></label>
          <textarea id="msgIn" rows="1" placeholder="${esc(t('type_msg'))}" aria-label="${esc(t('type_msg'))}"></textarea>
          <button type="button" class="icon-btn" id="micBtn" title="${esc(t('rec_audio'))}" aria-label="${esc(t('rec_audio'))}">${ICON.mic}</button>
          <button type="button" class="icon-btn" id="camBtn" title="${esc(t('rec_video'))} (${esc(t('vnote_hint'))})" aria-label="${esc(t('rec_video'))}">${ICON.cam}</button>
          <button type="submit" class="icon-btn send" aria-label="${esc(t('send_msg'))}">${ICON.send}</button>
        </form>
      </div></div>`;

    const log = $('#log');
    // MediaRecorder fayllarida davomiylik yozilmaydi (Infinity) — haqiqiy uzunlikni aniqlash
    log.addEventListener('loadedmetadata', (e) => {
      const m = e.target; if (!(m instanceof HTMLMediaElement) || m.duration !== Infinity) return;
      const fix = () => { m.removeEventListener('timeupdate', fix); m.currentTime = 0; };
      m.addEventListener('timeupdate', fix); m.currentTime = 1e101;
    }, true);
    // Videoxabar: Telegramdagidek bosganda o'ynaydi / to'xtaydi
    const toggleVN = (v) => { if (v.paused) { log.querySelectorAll('video.vnote').forEach(o => o !== v && o.pause()); v.muted = false; v.play(); } else v.pause(); };
    log.addEventListener('click', (e) => { const v = e.target.closest('.msg.videonote'); if (v) toggleVN(v.querySelector('video')); });
    log.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('video.vnote')) { e.preventDefault(); toggleVN(e.target); } });
    ['play', 'pause', 'ended'].forEach(ev => log.addEventListener(ev, (e) => { const box = e.target.closest && e.target.closest('.msg.videonote'); if (box) box.classList.toggle('playing', ev === 'play'); }, true));
    let lastId = 0, status = a.status, grade = a.grade, timer = null, lastDay = '';
    const atBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 80;

    function renderStatus() {
      $('#chatStatus').innerHTML = stPill(status) + (grade != null ? ` <span class="pill-s">${esc(t('grade_label'))}: ${grade}</span>` : '');
      const act = $('#chatActions');
      if (!isT) act.innerHTML = status === 'submitted' || status === 'accepted' ? '' : `<button class="btn btn-amber btn-sm" data-st="submitted">${esc(t('mark_submitted'))}</button>`;
      else act.innerHTML = `<input type="number" min="0" max="100" id="gradeIn" placeholder="${esc(t('grade_ph'))}" aria-label="${esc(t('grade_ph'))}" class="grade-in">
        <button class="btn btn-primary btn-sm" data-st="accepted">${esc(t('accept'))}</button>
        <button class="btn btn-ghost btn-sm" data-st="returned">${esc(t('return_task'))}</button>
        <button class="linkbtn" id="delTask">${esc(t('delete_task'))}</button>`;
      act.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
        try {
          const body = { status: b.dataset.st }; const g = $('#gradeIn'); if (g && b.dataset.st === 'accepted') body.grade = g.value;
          await api(`/api/assignments/${a.id}/status`, { method: 'POST', body: JSON.stringify(body) }); poll();
        } catch (err) { alertErr(err); }
      });
      const d = $('#delTask');
      if (d) d.onclick = async () => { if (!confirm(t('confirm_delete_task'))) return; await api('/api/assignments/' + a.id, { method: 'DELETE' }); E.go('#/dashboard'); };
    }
    function alertText(txt) { const n = document.createElement('div'); n.className = 'msg-sys err'; n.setAttribute('role', 'alert'); n.textContent = txt; log.appendChild(n); log.scrollTop = log.scrollHeight; }
    const alertErr = (err) => alertText(errMsg(err));

    async function poll() {
      let d;
      try { d = await api(`/api/assignments/${a.id}/messages?after=${lastId}`); } catch (e) { return; }
      if (!log.isConnected) return;
      const stick = atBottom() || lastId === 0;
      if (d.messages.length) {
        const empty = log.querySelector('.chat-empty'); if (empty) empty.remove();
        const html = d.messages.map(m => {
          let sep = ''; if (day(m.created_at) !== lastDay) { lastDay = day(m.created_at); sep = `<div class="day-sep"><span>${lastDay}</span></div>`; }
          return sep + renderMsg(m, me.id, a);
        }).join('');
        log.querySelectorAll('.msg.pending').forEach(p => p.remove());
        log.insertAdjacentHTML('beforeend', html);
        lastId = d.messages[d.messages.length - 1].id;
        if (stick) log.scrollTop = log.scrollHeight;
      } else if (lastId === 0 && !log.querySelector('.chat-empty')) log.innerHTML = `<p class="chat-empty">${esc(t('empty_chat'))}</p>`;
      if (d.status !== status || d.grade !== grade) { status = d.status; grade = d.grade; renderStatus(); }
    }

    async function sendForm(fd, label) {
      const tmp = document.createElement('div');
      tmp.className = 'msg mine pending'; tmp.innerHTML = `<div class="msg-text">${esc(label)}</div><div class="progress"><span style="width:0"></span></div><span class="msg-time">${esc(t('uploading'))}…</span>`;
      const empty = log.querySelector('.chat-empty'); if (empty) empty.remove();
      log.appendChild(tmp); log.scrollTop = log.scrollHeight;
      try { await uploadXHR(`/api/assignments/${a.id}/messages`, fd, p => { const s = tmp.querySelector('.progress span'); if (s) s.style.width = p + '%'; }); await poll(); }
      catch (err) { tmp.remove(); alertErr(err); }
    }

    // Matn
    const inp = $('#msgIn');
    inp.addEventListener('input', () => { inp.style.height = 'auto'; inp.style.height = Math.min(160, inp.scrollHeight) + 'px'; });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#composer').requestSubmit(); } });
    $('#composer').onsubmit = async (e) => {
      e.preventDefault();
      const text = inp.value.trim(); if (!text) return;
      inp.value = ''; inp.style.height = 'auto';
      const fd = new FormData(); fd.append('body', text);
      await sendForm(fd, text);
    };
    // Fayl
    $('#fileIn').onchange = async (e) => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      if (f.size > MAX) { alertErr(new Error('file_too_large')); return; }
      const fd = new FormData(); fd.append('file', f, f.name); fd.append('kind', 'file');
      const cap = inp.value.trim(); if (cap) { fd.append('body', cap); inp.value = ''; }
      await sendForm(fd, f.name);
    };

    // Ovozli xabar va videoxabar (MediaRecorder)
    const recBar = $('#recBar');
    let rec = null;
    function pickMime(kind) {
      const c = kind === 'audio' ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'] : ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
      return (window.MediaRecorder && c.find(m => MediaRecorder.isTypeSupported(m))) || '';
    }
    async function startRec(kind) {
      if (rec) return;
      if (!navigator.mediaDevices || !window.MediaRecorder) { alertText(t('rec_unsupported')); return; }
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia(kind === 'audio' ? { audio: true } : { audio: true, video: { width: 480, height: 480, facingMode: 'user' } }); }
      catch (e) { alertText(t('mic_denied')); return; }
      const mime = pickMime(kind);
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks = []; const t0 = Date.now(); let cancelled = false;
      rec = { mr, stream, kind };
      recBar.hidden = false;
      recBar.innerHTML = `${kind === 'videonote' ? '<video class="vnote live" muted playsinline autoplay></video>' : ''}
        <span class="rec-dot" aria-hidden="true"></span><span>${esc(t('recording'))} <b id="recTime">0:00</b></span>
        <button type="button" class="btn btn-primary btn-sm" id="recStop">■ ${esc(t('stop'))}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="recCancel">${esc(t('cancel'))}</button>`;
      if (kind === 'videonote') { const v = recBar.querySelector('video'); v.srcObject = stream; }
      const tick = setInterval(() => {
        const s = Math.floor((Date.now() - t0) / 1000); const el = $('#recTime'); if (el) el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        if (kind === 'videonote' && s >= 60) mr.state === 'recording' && mr.stop();
        if (kind === 'audio' && s >= 600) mr.state === 'recording' && mr.stop();
      }, 250);
      mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = () => {
        clearInterval(tick); stream.getTracks().forEach(tr => tr.stop()); rec = null;
        if (cancelled || !chunks.length) { recBar.hidden = true; recBar.innerHTML = ''; return; }
        const type = mr.mimeType || chunks[0].type || (kind === 'audio' ? 'audio/webm' : 'video/webm');
        const blob = new Blob(chunks, { type });
        const ext = type.includes('mp4') ? (kind === 'audio' ? '.m4a' : '.mp4') : type.includes('ogg') ? '.ogg' : '.webm';
        const purl = URL.createObjectURL(blob);
        recBar.innerHTML = `<span class="meta">${esc(t('preview'))}:</span>
          ${kind === 'audio' ? `<audio controls src="${purl}"></audio>` : `<video class="vnote" controls playsinline src="${purl}"></video>`}
          <button type="button" class="btn btn-primary btn-sm" id="recSend">${esc(t('send_msg'))}</button>
          <button type="button" class="btn btn-ghost btn-sm" id="recDrop">${esc(t('cancel'))}</button>`;
        $('#recDrop').onclick = () => { URL.revokeObjectURL(purl); recBar.hidden = true; recBar.innerHTML = ''; };
        $('#recSend').onclick = async () => {
          if (blob.size > MAX) { alertErr(new Error('file_too_large')); return; }
          const fd = new FormData(); fd.append('kind', kind); fd.append('file', blob, (kind === 'audio' ? 'ovozli-xabar' : 'videoxabar') + '-' + Date.now() + ext);
          recBar.hidden = true; recBar.innerHTML = ''; URL.revokeObjectURL(purl);
          await sendForm(fd, kind === 'audio' ? t('rec_audio') : t('rec_video'));
        };
        $('#recSend').focus();
      };
      mr.start(1000);
      $('#recStop').onclick = () => mr.state === 'recording' && mr.stop();
      $('#recCancel').onclick = () => { cancelled = true; mr.state === 'recording' && mr.stop(); };
      $('#recStop').focus();
    }
    $('#micBtn').onclick = () => startRec('audio');
    $('#camBtn').onclick = () => startRec('videonote');

    renderStatus();
    await poll();
    log.scrollTop = log.scrollHeight;
    timer = setInterval(poll, 4000);
    cleanup = () => { clearInterval(timer); if (rec) { try { rec.stream.getTracks().forEach(tr => tr.stop()); } catch (e) {} rec = null; } };
  }

  window.EQ_TASKS = { mount, badge };
  if (window.EQ_PORTAL) window.EQ_PORTAL.routes.task = threadPage;
})();
