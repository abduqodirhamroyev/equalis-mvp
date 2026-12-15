// Equalis — Admin panel
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const main = $('#adminMain');
  const MB = 1024 * 1024;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtSize = (b) => b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= MB ? (b / MB).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const fmtDate = (s) => s ? s.replace('T', ' ').slice(0, 16) : '';

  const ERR = {
    vacancy_fields_required: "Sarlavha (UZ), mutaxassislik va tashkilot nomini kiriting.", question_invalid: "Savol matni, kamida 2 ta javob varianti va to'g'ri javobni kiriting.",
    invalid_credentials: "Login yoki parol noto'g'ri.", too_many_attempts: "Juda ko'p urinish. 15 daqiqadan so'ng qayta urinib ko'ring.",
    title_required: "O'zbekcha sarlavhani kiriting.", grade_required: "Sinfni tanlang (1–11).", video_required: "Video faylni tanlang.",
    file_required: "Faylni tanlang.", file_too_large: "Fayl hajmi ruxsat etilgan chegaradan katta.", bad_file_type: "Bu fayl formatiga ruxsat yo'q.",
    bad_image_type: "Rasm faqat JPG, PNG yoki WEBP bo'lishi kerak.", image_too_large: "Rasm 10 MB dan oshmasligi kerak.",
    bad_youtube_url: "YouTube havolasi noto'g'ri. Masalan: https://www.youtube.com/watch?v=...", one_source_only: "Faqat bitta manba tanlang: havola yoki fayl.",
    game_source_required: "O'yin uchun https:// havola yoki HTML fayl kiriting.", password_short: "Yangi parol kamida 8 ta belgidan iborat bo'lsin.",
    admin_required: "Sessiya tugadi. Qayta kiring."
  };
  const errMsg = (e) => ERR[e] || "Xatolik yuz berdi.";

  function toast(msg, isErr) {
    const el = $('#toast'); el.textContent = msg; el.className = 'toast show' + (isErr ? ' err' : '');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.className = 'toast', 3200);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, { credentials: 'same-origin', headers: opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}, ...opts });
    let data = null; try { data = await res.json(); } catch (e) {}
    if (res.status === 401 && url !== '/api/admin/login') { showLogin(); }
    if (!res.ok) throw new Error((data && data.error) || 'generic');
    return data;
  }

  // Katta fayllarni yuklash — progress ko'rsatkichi bilan (XHR)
  function upload(url, formData, method, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(method || 'POST', url);
      xhr.withCredentials = true;
      xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = () => {
        let d = null; try { d = JSON.parse(xhr.responseText); } catch (e) {}
        if (xhr.status === 401) showLogin();
        xhr.status < 300 ? resolve(d) : reject(new Error((d && d.error) || (xhr.status === 413 ? 'file_too_large' : 'generic')));
      };
      xhr.onerror = () => reject(new Error('generic'));
      xhr.send(formData);
    });
  }

  // 3 tilli sarlavha/tavsif maydonlari
  function langFields(v = {}, withDesc = true) {
    const id = 'lf' + Math.random().toString(36).slice(2, 7);
    const L = [['uz', "O'zbekcha *"], ['ru', 'Ruscha'], ['en', 'Inglizcha']];
    return `<div class="lang-block" data-id="${id}">
      <div class="lang-tabs" role="tablist">${L.map(([k, n], i) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${i === 0}">${n}</button>`).join('')}</div>
      ${L.map(([k], i) => `<div class="lang-pane" data-pane="${k}" ${i ? 'hidden' : ''}>
        <div class="field"><label>Sarlavha (${k.toUpperCase()})</label><input name="title_${k}" value="${esc(v['title_' + k])}" ${k === 'uz' ? 'required' : ''} maxlength="300"></div>
        ${withDesc ? `<div class="field"><label>Tavsif (${k.toUpperCase()})</label><textarea name="desc_${k}" rows="3">${esc(v['desc_' + k])}</textarea></div>` : ''}
      </div>`).join('')}
      <p class="hint">Ruscha va inglizcha matn kiritilmasa, saytda o'zbekchasi ko'rsatiladi.</p>
    </div>`;
  }
  function bindLangTabs(root) {
    root.querySelectorAll('.lang-block').forEach(b => b.querySelectorAll('[data-tab]').forEach(btn => btn.onclick = () => {
      b.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === btn));
      b.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== btn.dataset.tab);
    }));
  }
  const bar = (id) => `<div class="upload-bar" id="${id}"><div class="progress-row"><span>Yuklanmoqda...</span><b>0%</b></div><div class="progress"><span style="width:0"></span></div></div>`;
  function setBar(id, p) {
    const el = document.getElementById(id); if (!el) return;
    el.classList.add('show'); el.querySelector('b').textContent = p + '%'; el.querySelector('.progress span').style.width = p + '%';
  }
  const hideBar = (id) => { const el = document.getElementById(id); if (el) el.classList.remove('show'); };
  const gradeOptions = (sel) => Array.from({ length: 11 }, (_, i) => i + 1).map(g => `<option value="${g}" ${+sel === g ? 'selected' : ''}>${g}-sinf</option>`).join('');

  function openDialog(html, onReady) {
    const d = document.createElement('dialog');
    d.innerHTML = `<div class="panel">${html}<div style="margin-top:14px;text-align:right"><button class="btn btn-ghost btn-sm" data-close>Yopish</button></div></div>`;
    document.body.appendChild(d);
    d.querySelector('[data-close]').onclick = () => d.close();
    d.addEventListener('close', () => d.remove());
    bindLangTabs(d);
    d.showModal();
    if (onReady) onReady(d);
    return d;
  }

  // ---------- Ko'rinishlar ----------
  async function viewDashboard() {
    const s = await api('/api/admin/stats');
    const k = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
    main.innerHTML = `<h1>Boshqaruv paneli</h1>
      <div class="kpis">
        ${k(s.users, "Ro'yxatdan o'tganlar")}${k(s.active_learners, "Faol o'quvchilar")}${k(s.courses, 'Kurslar')}${k(s.lessons, 'Videodarslar')}
        ${k(s.materials, "O'quv qo'llanmalar")}${k(s.games, "O'yinlar")}${k(s.downloads, 'Yuklab olishlar')}${k(s.avg_progress + '%', "O'rtacha progress")}
        ${k(s.students, "O'quvchilar")}${k(s.teachers, "O'qituvchilar")}${k(s.certificates, 'Sertifikatlar')}
        ${k(s.assignments, 'Vazifalar')}${k(s.vacancies, 'Vakansiyalar')}${k(s.applications_new, 'Yangi arizalar')}${k(s.notes_new, 'Yangi takliflar')}
      </div>
      <div class="panel"><h2>Xotira</h2><p>Yuklangan fayllar umumiy hajmi: <b>${fmtSize(s.storage_bytes)}</b></p></div>
      <div class="panel"><h2>So'nggi ro'yxatdan o'tganlar</h2>
        ${s.recent_users.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ism</th><th>Email</th><th>Sana</th></tr></thead><tbody>
          ${s.recent_users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${fmtDate(u.created_at)}</td></tr>`).join('')}</tbody></table></div>`
          : `<p class="hint">Hozircha foydalanuvchilar yo'q.</p>`}
      </div>`;
  }

  function courseForm(cat, c = {}) {
    return `<form class="courseForm">
      ${langFields(c)}
      <div class="row">
        ${cat === 'school' ? `<div class="field"><label>Sinf *</label><select name="grade" required><option value="">Tanlang</option>${gradeOptions(c.grade)}</select></div>` : ''}
        <div class="field"><label>Fan / yo'nalish</label><input name="subject" value="${esc(c.subject)}" placeholder="${cat === 'school' ? 'Masalan: Matematika' : 'Masalan: Kompyuter savodxonligi'}"></div>
        <div class="field"><label>Holati</label><select name="published"><option value="1" ${c.published !== 0 ? 'selected' : ''}>Saytda ko'rinadi</option><option value="0" ${c.published === 0 ? 'selected' : ''}>Yashirin (qoralama)</option></select></div>
      </div>
      <div class="field"><label>Muqova rasmi (ixtiyoriy, JPG/PNG/WEBP, 10 MB gacha)</label><input type="file" name="cover" accept=".jpg,.jpeg,.png,.webp"></div>
      <input type="hidden" name="category" value="${cat}">
      <button class="btn btn-primary">${c.id ? 'Saqlash' : "Kurs qo'shish"}</button>
    </form>`;
  }

  async function viewCourses(cat) {
    const all = await api('/api/admin/courses');
    const list = all.filter(c => c.category === cat);
    main.innerHTML = `<h1>${cat === 'school' ? 'Maktab darslari' : 'IT / Texnologiya darslari'}</h1>
      <div class="panel"><h2>Yangi kurs</h2>${courseForm(cat)}</div>
      <div class="panel"><h2>Kurslar (${list.length})</h2>
        ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sarlavha</th>${cat === 'school' ? '<th>Sinf</th>' : ''}<th>Fan</th><th>Darslar</th><th>Holat</th><th></th></tr></thead><tbody>
        ${list.map(c => `<tr><td><b>${esc(c.title_uz)}</b></td>${cat === 'school' ? `<td>${c.grade}-sinf</td>` : ''}<td>${esc(c.subject)}</td><td>${c.lesson_count}</td>
          <td>${c.published ? '<span class="pill ok">Faol</span>' : '<span class="pill off">Yashirin</span>'}</td>
          <td class="actions"><a class="btn btn-primary btn-sm" href="#lessons/${c.id}">Videodarslar</a>
            <a class="btn btn-ghost btn-sm" href="#quiz/${c.id}">Yakuniy test</a>
            <button class="btn btn-ghost btn-sm" data-edit="${c.id}">Tahrirlash</button>
            <button class="btn btn-danger btn-sm" data-del="${c.id}">O'chirish</button></td></tr>`).join('')}
        </tbody></table></div>` : `<p class="hint">Hozircha kurslar yo'q. Yuqoridagi forma orqali birinchi kursni qo'shing.</p>`}
      </div>`;
    bindLangTabs(main);
    $('.courseForm', main).onsubmit = async (e) => {
      e.preventDefault();
      try { await upload('/api/admin/courses', new FormData(e.target)); toast("Kurs qo'shildi"); viewCourses(cat); }
      catch (err) { toast(errMsg(err.message), true); }
    };
    main.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
      const c = list.find(x => x.id === +b.dataset.edit);
      openDialog(`<h2>Kursni tahrirlash</h2>${courseForm(cat, c)}`, (d) => {
        $('.courseForm', d).onsubmit = async (e) => {
          e.preventDefault();
          try { await upload('/api/admin/courses/' + c.id, new FormData(e.target), 'PUT'); d.close(); toast('Saqlandi'); viewCourses(cat); }
          catch (err) { toast(errMsg(err.message), true); }
        };
      });
    });
    main.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm("Kurs va undagi barcha videodarslar o'chiriladi. Davom etasizmi?")) return;
      await api('/api/admin/courses/' + b.dataset.del, { method: 'DELETE' }); toast("O'chirildi"); viewCourses(cat);
    });
  }

  async function viewLessons(courseId) {
    const courses = await api('/api/admin/courses');
    const c = courses.find(x => x.id === +courseId);
    if (!c) { main.innerHTML = '<p>Kurs topilmadi.</p>'; return; }
    const lessons = await api(`/api/admin/courses/${c.id}/lessons`);
    main.innerHTML = `<p><a href="#${c.category}">← ${c.category === 'school' ? 'Maktab darslari' : 'IT / Texnologiya'}</a></p>
      <h1>${esc(c.title_uz)}</h1><p class="hint">${c.grade ? c.grade + '-sinf · ' : ''}${esc(c.subject || '')}</p>
      <div class="panel"><h2>Videodars qo'shish</h2>
        <form id="lessonForm">
          ${langFields()}
          <div class="field"><label>Video manbai *</label>
            <div class="lang-tabs" role="radiogroup">
              <button type="button" role="radio" data-src="youtube" aria-selected="true">YouTube havolasi</button>
              <button type="button" role="radio" data-src="file" aria-selected="false">Video fayl yuklash</button>
            </div></div>
          <div class="field" data-srcpane="youtube"><label for="yt_url">YouTube havolasi</label><input id="yt_url" name="youtube_url" type="url" placeholder="https://www.youtube.com/watch?v=... yoki https://youtu.be/..."><small>Video saytning o'zida ochiladi. YouTube'da video "Ommaviy" yoki "Havola orqali" (Unlisted) bo'lishi va joylashtirishga ruxsat berilgan bo'lishi kerak.</small></div>
          <div class="field" data-srcpane="file" hidden><label>Video fayl (MP4 yoki WEBM, 500 MB gacha)</label><input type="file" name="video" accept=".mp4,.webm"></div>
          <button class="btn btn-primary" id="lessonBtn">Qo'shish</button>
          ${bar('lessonBar')}
        </form>
        <p class="hint" style="margin-top:10px">Video fayl yuklasangiz, eng yaxshi format — MP4 (H.264).</p>
      </div>
      <div class="panel"><h2>Videodarslar (${lessons.length})</h2>
        ${lessons.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Sarlavha</th><th>Manba / hajmi</th><th>Qo'shilgan</th><th></th></tr></thead><tbody>
          ${lessons.map(l => `<tr><td>${l.position}</td><td><b>${esc(l.title_uz)}</b></td><td>${l.youtube_id ? '<span class="pill">YouTube</span>' : fmtSize(l.video_size)}</td><td>${fmtDate(l.created_at)}</td>
            <td class="actions"><a class="btn btn-ghost btn-sm" href="${l.youtube_id ? '/#/lesson/' + l.id : '/#/lesson/' + l.id}" target="_blank">Ko'rish</a>
            <button class="btn btn-ghost btn-sm" data-edit="${l.id}">Tahrirlash</button>
            <button class="btn btn-danger btn-sm" data-del="${l.id}">O'chirish</button></td></tr>`).join('')}
        </tbody></table></div>` : `<p class="hint">Bu kursga hali videodars yuklanmagan.</p>`}
      </div>`;
    bindLangTabs(main);
    let src = 'youtube';
    main.querySelectorAll('[data-src]').forEach(b => b.onclick = () => {
      src = b.dataset.src;
      main.querySelectorAll('[data-src]').forEach(x => x.setAttribute('aria-selected', x === b));
      main.querySelectorAll('[data-srcpane]').forEach(p => p.hidden = p.dataset.srcpane !== src);
    });
    $('#lessonForm').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const f = e.target.video.files[0];
      if (src === 'youtube') {
        fd.delete('video');
        if (!e.target.youtube_url.value.trim()) { toast('YouTube havolasini kiriting.', true); return; }
      } else {
        fd.delete('youtube_url');
        if (!f) { toast('Video faylni tanlang.', true); return; }
        if (f.size > 500 * MB) { toast('Video hajmi 500 MB dan oshmasligi kerak.', true); return; }
      }
      $('#lessonBtn').disabled = true;
      try { await upload(`/api/admin/courses/${c.id}/lessons`, fd, 'POST', p => setBar('lessonBar', p)); toast("Videodars qo'shildi"); viewLessons(c.id); }
      catch (err) { toast(errMsg(err.message), true); hideBar('lessonBar'); $('#lessonBtn').disabled = false; }
    };
    main.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
      const l = lessons.find(x => x.id === +b.dataset.edit);
      openDialog(`<h2>Darsni tahrirlash</h2><form id="editLesson">${langFields(l)}
        <div class="field"><label>Tartib raqami</label><input type="number" name="position" min="0" value="${l.position}"></div>
        <button class="btn btn-primary">Saqlash</button></form>`, (d) => {
        $('#editLesson', d).onsubmit = async (e) => {
          e.preventDefault();
          try { await api('/api/admin/lessons/' + l.id, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); d.close(); toast('Saqlandi'); viewLessons(c.id); }
          catch (err) { toast(errMsg(err.message), true); }
        };
      });
    });
    main.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm("Videodars o'chirilsinmi?")) return;
      await api('/api/admin/lessons/' + b.dataset.del, { method: 'DELETE' }); toast("O'chirildi"); viewLessons(c.id);
    });
  }

  async function viewMaterials() {
    const list = await api('/api/admin/materials');
    main.innerHTML = `<h1>O'quv qo'llanmalar</h1>
      <div class="panel"><h2>Qo'llanma yuklash</h2>
        <form id="matForm">${langFields()}
          <div class="row">
            <div class="field"><label>Sinf (ixtiyoriy)</label><select name="grade"><option value="">—</option>${gradeOptions()}</select></div>
            <div class="field"><label>Fan</label><input name="subject"></div>
            <div class="field"><label>Kimlar uchun</label><select name="audience">${[['all','Hamma'],['students',"O'quvchilar"],['teachers',"O'qituvchilar (materiallar, topshiriqlar)"]].map(([v, l]) => `<option value="${v}" ${('all') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          </div>
          <div class="row">
            <div class="field"><label>Fayl * (faqat PDF, DOC, DOCX — 100 MB gacha)</label><input type="file" name="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required></div>
          </div>
          <button class="btn btn-primary" id="matBtn">Yuklash</button>${bar('matBar')}
        </form></div>
      <div class="panel"><h2>Qo'llanmalar (${list.length})</h2>
        ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sarlavha</th><th>Format</th><th>Kimlar uchun</th><th>Sinf</th><th>Hajmi</th><th>Yuklab olingan</th><th></th></tr></thead><tbody>
          ${list.map(m => `<tr><td><b>${esc(m.title_uz)}</b><br><span class="hint">${esc(m.file_name)}</span></td><td><span class="pill">${esc(m.file_type.toUpperCase())}</span></td>
            <td>${({ all: 'Hamma', students: "O'quvchilar", teachers: "O'qituvchilar" })[m.audience] || 'Hamma'}</td>
            <td>${m.grade ? m.grade + '-sinf' : '—'}</td><td>${fmtSize(m.file_size)}</td><td>${m.downloads}</td>
            <td class="actions"><a class="btn btn-ghost btn-sm" href="/api/materials/${m.id}/download">Yuklab olish</a>
            <button class="btn btn-ghost btn-sm" data-edit="${m.id}">Tahrirlash</button>
            <button class="btn btn-danger btn-sm" data-del="${m.id}">O'chirish</button></td></tr>`).join('')}
        </tbody></table></div>` : `<p class="hint">Hozircha qo'llanmalar yo'q.</p>`}
      </div>`;
    bindLangTabs(main);
    $('#matForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target.file.files[0];
      if (f && !/\.(pdf|docx?)$/i.test(f.name)) { toast('Faqat PDF, DOC yoki DOCX fayl yuklash mumkin.', true); return; }
      $('#matBtn').disabled = true;
      try { await upload('/api/admin/materials', new FormData(e.target), 'POST', p => setBar('matBar', p)); toast("Qo'llanma yuklandi"); viewMaterials(); }
      catch (err) { toast(errMsg(err.message), true); hideBar('matBar'); $('#matBtn').disabled = false; }
    };
    main.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
      const m = list.find(x => x.id === +b.dataset.edit);
      openDialog(`<h2>Qo'llanmani tahrirlash</h2><form id="editMat">${langFields(m)}
        <div class="row two"><div class="field"><label>Sinf</label><select name="grade"><option value="">—</option>${gradeOptions(m.grade)}</select></div>
        <div class="field"><label>Fan</label><input name="subject" value="${esc(m.subject)}"></div></div>
        <div class="field"><label>Kimlar uchun</label><select name="audience">${[['all','Hamma'],['students',"O'quvchilar"],['teachers',"O'qituvchilar (materiallar, topshiriqlar)"]].map(([v, l]) => `<option value="${v}" ${(m.audience) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <button class="btn btn-primary">Saqlash</button></form>`, (d) => {
        $('#editMat', d).onsubmit = async (e) => {
          e.preventDefault();
          try { await api('/api/admin/materials/' + m.id, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); d.close(); toast('Saqlandi'); viewMaterials(); }
          catch (err) { toast(errMsg(err.message), true); }
        };
      });
    });
    main.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm("Qo'llanma o'chirilsinmi?")) return;
      await api('/api/admin/materials/' + b.dataset.del, { method: 'DELETE' }); toast("O'chirildi"); viewMaterials();
    });
  }

  async function viewGames() {
    const list = await api('/api/games');
    main.innerHTML = `<h1>Qiziqarli o'yinlar</h1>
      <div class="panel"><h2>O'yin qo'shish</h2>
        <form id="gameForm">${langFields()}
          <div class="row">
            <div class="field"><label>O'yin havolasi (https://...)</label><input name="url" type="url" placeholder="https://"></div>
            <div class="field"><label>yoki HTML o'yin fayli (.html, 50 MB gacha)</label><input type="file" name="file" accept=".html,.htm"></div>
            <div class="field"><label>Muqova rasmi (ixtiyoriy)</label><input type="file" name="cover" accept=".jpg,.jpeg,.png,.webp"></div>
          </div>
          <p class="hint">Havola iframe ichida ochiladi — sayt joylashtirishga (embed) ruxsat berishi kerak. Yuklangan HTML o'yinlar xavfsiz "sandbox" rejimida ishlaydi.</p>
          <button class="btn btn-primary" id="gameBtn">Qo'shish</button>${bar('gameBar')}
        </form></div>
      <div class="panel"><h2>O'yinlar (${list.length})</h2>
        ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sarlavha</th><th>Manba</th><th>Qo'shilgan</th><th></th></tr></thead><tbody>
          ${list.map(g => `<tr><td><b>${esc(g.title_uz)}</b></td><td>${g.file ? '<span class="pill">HTML fayl</span>' : `<span class="hint">${esc(g.url)}</span>`}</td><td>${fmtDate(g.created_at)}</td>
            <td class="actions"><a class="btn btn-ghost btn-sm" href="/#/game/${g.id}" target="_blank">Ochish</a><button class="btn btn-danger btn-sm" data-del="${g.id}">O'chirish</button></td></tr>`).join('')}
        </tbody></table></div>` : `<p class="hint">Hozircha o'yinlar yo'q.</p>`}
      </div>`;
    bindLangTabs(main);
    $('#gameForm').onsubmit = async (e) => {
      e.preventDefault();
      $('#gameBtn').disabled = true;
      try { await upload('/api/admin/games', new FormData(e.target), 'POST', p => setBar('gameBar', p)); toast("O'yin qo'shildi"); viewGames(); }
      catch (err) { toast(errMsg(err.message), true); hideBar('gameBar'); $('#gameBtn').disabled = false; }
    };
    main.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm("O'yin o'chirilsinmi?")) return;
      await api('/api/admin/games/' + b.dataset.del, { method: 'DELETE' }); toast("O'chirildi"); viewGames();
    });
  }

  async function viewUsers() {
    const list = await api('/api/admin/users');
    main.innerHTML = `<h1>Foydalanuvchilar</h1><div class="panel">
      ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ism</th><th>Email</th><th>Turi</th><th>Bog'lanishlar</th><th>Ro'yxatdan o'tgan</th><th>Boshlagan darslar</th><th>O'rtacha progress</th><th>Holat</th><th></th></tr></thead><tbody>
        ${list.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.email)}</td><td><span class="pill">${({ student: "O'quvchi", teacher: "O'qituvchi" })[u.role] || u.role}</span></td><td>${u.links ? `<button class="btn btn-ghost btn-sm" data-links="${u.id}">${u.links} ta</button>` : '—'}</td><td>${fmtDate(u.created_at)}</td><td>${u.lessons_started}</td><td>${u.avg_percent}%</td>
          <td>${u.blocked ? '<span class="pill off">Bloklangan</span>' : u.role === 'teacher' && !u.approved ? '<span class="pill off">Tasdiq kutmoqda</span>' : '<span class="pill ok">Faol</span>'}${u.guardian_consent_at ? `<br><span class="hint">Ota-ona roziligi: ${esc(u.guardian_name)}, ${fmtDate(u.guardian_consent_at)}</span>` : ''}</td>
          <td class="actions">${u.role === 'teacher' ? `<button class="btn ${u.approved ? 'btn-ghost' : 'btn-primary'} btn-sm" data-appr="${u.id}" data-state="${u.approved}">${u.approved ? 'Tasdiqni bekor qilish' : 'Tasdiqlash'}</button>` : ''}<button class="btn btn-ghost btn-sm" data-prog="${u.id}">Progress</button>
          <button class="btn btn-ghost btn-sm" data-block="${u.id}" data-state="${u.blocked}">${u.blocked ? 'Blokdan chiqarish' : 'Bloklash'}</button>
          <button class="btn btn-danger btn-sm" data-del="${u.id}">O'chirish</button></td></tr>`).join('')}
      </tbody></table></div>` : `<p class="hint">Hozircha ro'yxatdan o'tgan foydalanuvchilar yo'q.</p>`}</div>`;
    main.querySelectorAll('[data-prog]').forEach(b => b.onclick = async () => {
      const u = list.find(x => x.id === +b.dataset.prog);
      const rows = await api(`/api/admin/users/${u.id}/progress`);
      openDialog(`<h2>${esc(u.name)} — progress</h2>${rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kurs</th><th>Dars</th><th>Progress</th><th>Oxirgi faollik</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${esc(r.course)}</td><td>${esc(r.lesson)}</td><td style="min-width:140px"><div class="progress"><span style="width:${r.percent}%"></span></div> ${r.percent}%</td><td>${fmtDate(r.updated_at)}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="hint">Hali birorta dars boshlanmagan.</p>'}`);
    });
    main.querySelectorAll('[data-links]').forEach(b => b.onclick = async () => {
      const rows = await api(`/api/admin/users/${b.dataset.links}/links`);
      openDialog(`<h2>Bog'lanishlar</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>O'qituvchi</th><th>O'quvchi</th><th>Holat</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${esc(r.observer)}<br><span class="hint">${esc(r.observer_email)}</span></td><td>${esc(r.student)}<br><span class="hint">${esc(r.student_email)}</span></td><td>${r.status === 'approved' ? 'Tasdiqlangan' : r.status === 'pending' ? 'Kutilmoqda' : 'Rad etilgan'}</td></tr>`).join('')}
        </tbody></table></div>`);
    });
    main.querySelectorAll('[data-appr]').forEach(b => b.onclick = async () => { await api(`/api/admin/users/${b.dataset.appr}/approve`, { method: 'POST', body: JSON.stringify({ approved: b.dataset.state !== '1' }) }); toast('Holat yangilandi'); viewUsers(); });
    main.querySelectorAll('[data-block]').forEach(b => b.onclick = async () => {
      await api(`/api/admin/users/${b.dataset.block}/block`, { method: 'POST', body: JSON.stringify({ blocked: b.dataset.state !== '1' }) });
      toast('Holat yangilandi'); viewUsers();
    });
    main.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm("Foydalanuvchi va uning progressi o'chirilsinmi?")) return;
      await api('/api/admin/users/' + b.dataset.del, { method: 'DELETE' }); toast("O'chirildi"); viewUsers();
    });
  }

  async function viewModeration() {
    const list = await api('/api/admin/teacher-lessons');
    main.innerHTML = `<h1>Barcha darslar</h1><div class="panel">${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mavzu</th><th>Sinf / fan</th><th>Bob</th><th>O'qituvchi</th><th>Holat</th><th></th></tr></thead><tbody>
      ${list.map(l => `<tr><td><b>${esc(l.title_uz)}</b></td><td>${l.grade ? l.grade + '-sinf · ' : ''}${esc(l.subject)}</td><td>${esc(l.chapter)}</td><td>${esc(l.teacher || 'Admin')}</td><td>${l.hidden ? '<span class="pill off">Yashirilgan</span>' : l.status === 'draft' ? '<span class="pill">Qoralama</span>' : '<span class="pill ok">Saytda</span>'}</td>
        <td class="actions"><a class="btn btn-ghost btn-sm" href="/#/lesson/${l.id}" target="_blank">Ko'rish</a><button class="btn btn-ghost btn-sm" data-hide="${l.id}" data-state="${l.hidden}">${l.hidden ? "Ko'rsatish" : 'Yashirish'}</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">Hozircha dars yo\'q.</p>'}</div>`;
    main.querySelectorAll('[data-hide]').forEach(b => b.onclick = async () => { await api(`/api/admin/lessons/${b.dataset.hide}/hidden`, { method: 'POST', body: JSON.stringify({ hidden: b.dataset.state !== '1' }) }); toast('Holat yangilandi'); viewModeration(); });
  }

  async function viewTaxonomy() {
    const list = await api('/api/admin/taxonomy');
    main.innerHTML = `<h1>Sinf / fan / bob ro'yxati</h1><div class="panel"><p class="hint">O'qituvchi dars yaratganda shu ro'yxatdan tanlaydi.</p><form id="taxForm"><div class="row"><div class="field"><label for="tx_g">Sinf *</label><select id="tx_g" name="grade" required>${gradeOptions()}</select></div><div class="field"><label for="tx_s">Fan *</label><input id="tx_s" name="subject" required maxlength="100"></div><div class="field"><label for="tx_c">Bob (ixtiyoriy)</label><input id="tx_c" name="chapter" maxlength="200"></div></div><button class="btn btn-primary">Qo'shish</button></form></div>
      <div class="panel">${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sinf</th><th>Fan</th><th>Bob</th><th></th></tr></thead><tbody>${list.map(x => `<tr><td>${x.grade}-sinf</td><td>${esc(x.subject)}</td><td>${esc(x.chapter) || '—'}</td><td class="actions"><button class="btn btn-danger btn-sm" data-dt="${x.id}">O'chirish</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">Ro\'yxat hozircha bo\'sh.</p>'}</div>`;
    $('#taxForm').onsubmit = async (e) => { e.preventDefault(); try { await api('/api/admin/taxonomy', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); toast("Qo'shildi"); viewTaxonomy(); } catch (err) { toast(errMsg(err.message), true); } };
    main.querySelectorAll('[data-dt]').forEach(b => b.onclick = async () => { await api('/api/admin/taxonomy/' + b.dataset.dt, { method: 'DELETE' }); viewTaxonomy(); });
  }

  function viewSettings() {
    main.innerHTML = `<h1>Sozlamalar</h1><div class="panel" style="max-width:520px"><h2>Admin parolini o'zgartirish</h2>
      <form id="pwForm">
        <div class="field"><label>Joriy parol</label><input type="password" name="current" required autocomplete="current-password"></div>
        <div class="field"><label>Yangi parol (kamida 8 belgi)</label><input type="password" name="next" required minlength="8" autocomplete="new-password"></div>
        <button class="btn btn-primary">O'zgartirish</button>
      </form></div>`;
    $('#pwForm').onsubmit = async (e) => {
      e.preventDefault();
      try { await api('/api/admin/password', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); toast("Parol o'zgartirildi"); e.target.reset(); }
      catch (err) { toast(errMsg(err.message), true); }
    };
  }

  window.ADMIN = { api, esc, toast, errMsg, langFields, bindLangTabs, openDialog, fmtDate, main, $ };

  // ---------- Router ----------
  async function route() {
    const [v, arg] = (location.hash.slice(1) || 'dashboard').split('/');
    document.querySelectorAll('#adminNav a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + ({ lessons: '', quiz: '', apps: 'careers' }[v] !== undefined ? { lessons: '', quiz: '', apps: 'careers' }[v] : v)));
    main.innerHTML = '<p class="hint">Yuklanmoqda...</p>';
    try {
      if (v === 'school' || v === 'it') await viewCourses(v);
      else if (v === 'lessons') await viewLessons(arg);
      else if (v === 'materials') await viewMaterials();
      else if (v === 'games') await viewGames();
      else if (v === 'users') await viewUsers();
      else if (window.ADMIN_EXT && window.ADMIN_EXT[v]) await window.ADMIN_EXT[v](arg);
      else if (v === 'moderation') await viewModeration();
      else if (v === 'taxonomy') await viewTaxonomy();
      else if (v === 'settings') viewSettings();
      else await viewDashboard();
    } catch (e) { if (e.message !== 'admin_required') main.innerHTML = `<p class="error">${esc(errMsg(e.message))}</p>`; }
  }

  function showLogin() { $('#appView').hidden = true; $('#loginView').hidden = false; }
  function showApp() { $('#loginView').hidden = true; $('#appView').hidden = false; route(); }

  $('#adminLoginForm').onsubmit = async (e) => {
    e.preventDefault();
    $('#loginErr').textContent = '';
    try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); e.target.reset(); showApp(); }
    catch (err) { $('#loginErr').textContent = errMsg(err.message); }
  };
  $('#adminLogout').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); showLogin(); };
  window.addEventListener('hashchange', () => { if (!$('#appView').hidden) route(); });

  api('/api/me').then(me => me.isAdmin ? showApp() : showLogin()).catch(showLogin);
})();
