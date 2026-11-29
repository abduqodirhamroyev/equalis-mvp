// Equalis admin — karyera, yakuniy testlar, takliflar va sertifikatlar
(function () {
  'use strict';
  const A = window.ADMIN;
  const { api, esc, toast, errMsg, langFields, bindLangTabs, openDialog, fmtDate, main, $ } = A;
  const EMP = { full: "To'liq stavka", part: 'Yarim stavka', remote: 'Masofaviy', intern: 'Amaliyot' };
  const ST = { new: 'Yangi', reviewed: "Ko'rib chiqildi", accepted: 'Qabul qilindi', rejected: 'Rad etildi' };
  const stSelect = (id, cur, attr) => `<select ${attr}="${id}">${Object.entries(ST).map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`;

  function vacancyForm(v = {}) {
    return `<form class="vacForm">
      ${langFields(v)}
      <div class="row">
        <div class="field"><label>Mutaxassislik *</label><input name="specialty" required value="${esc(v.specialty)}" placeholder="Masalan: Dasturlash, Dizayn, Call-markaz"></div>
        <div class="field"><label>Tashkilot *</label><input name="company" required value="${esc(v.company)}"></div>
        <div class="field"><label>Ish turi</label><select name="employment">${Object.entries(EMP).map(([k, l]) => `<option value="${k}" ${v.employment === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>
      <div class="row">
        <div class="field"><label>Manzil</label><input name="location" value="${esc(v.location)}" placeholder="Shahar yoki «Masofaviy»"></div>
        <div class="field"><label>Maosh</label><input name="salary" value="${esc(v.salary)}"></div>
        <div class="field"><label>Ariza muddati</label><input type="date" name="deadline" value="${esc(v.deadline)}"></div>
      </div>
      <div class="row two">
        <div class="field"><label>Inklyuziv qulayliklar</label><textarea name="accessibility" rows="2" placeholder="Masalan: pandus, moslashuvchan ish vaqti, imo-ishora tili tarjimoni">${esc(v.accessibility)}</textarea></div>
        <div class="field"><label>Aloqa (telefon, email)</label><textarea name="contact" rows="2">${esc(v.contact)}</textarea></div>
      </div>
      <div class="field" style="max-width:260px"><label>Holati</label><select name="published"><option value="1" ${v.published !== 0 ? 'selected' : ''}>Saytda ko'rinadi</option><option value="0" ${v.published === 0 ? 'selected' : ''}>Yashirin</option></select></div>
      <button class="btn btn-primary">${v.id ? 'Saqlash' : "Vakansiya qo'shish"}</button>
    </form>`;
  }

  async function careers() {
    const list = await api('/api/admin/vacancies');
    main.innerHTML = `<h1>Karyera — vakansiyalar</h1>
      <p class="hint">Faqat inklyuziv yoshlar uchun mo'ljallangan, haqiqiy ish beruvchilarning vakansiyalarini qo'shing.</p>
      <div class="panel"><h2>Yangi vakansiya</h2>${vacancyForm()}</div>
      <div class="panel"><h2>Vakansiyalar (${list.length})</h2>
        ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Lavozim</th><th>Mutaxassislik</th><th>Tashkilot</th><th>Turi</th><th>Arizalar</th><th>Holat</th><th></th></tr></thead><tbody>
          ${list.map(v => `<tr><td><b>${esc(v.title_uz)}</b></td><td>${esc(v.specialty)}</td><td>${esc(v.company)}</td><td>${EMP[v.employment] || ''}</td>
            <td>${v.apps}${v.new_apps ? ` <span class="pill">${v.new_apps} yangi</span>` : ''}</td>
            <td>${v.published ? '<span class="pill ok">Faol</span>' : '<span class="pill off">Yashirin</span>'}</td>
            <td class="actions"><a class="btn btn-primary btn-sm" href="#apps/${v.id}">Arizalar</a>
              <button class="btn btn-ghost btn-sm" data-edit="${v.id}">Tahrirlash</button>
              <button class="btn btn-danger btn-sm" data-del="${v.id}">O'chirish</button></td></tr>`).join('')}
        </tbody></table></div>` : `<p class="hint">Hozircha vakansiyalar yo'q.</p>`}
      </div>`;
    bindLangTabs(main);
    $('.vacForm', main).onsubmit = async (e) => {
      e.preventDefault();
      try { await api('/api/admin/vacancies', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); toast("Vakansiya qo'shildi"); careers(); }
      catch (err) { toast(errMsg(err.message), true); }
    };
    main.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
      const v = list.find(x => x.id === +b.dataset.edit);
      openDialog(`<h2>Vakansiyani tahrirlash</h2>${vacancyForm(v)}`, (d) => {
        $('.vacForm', d).onsubmit = async (e) => {
          e.preventDefault();
          try { await api('/api/admin/vacancies/' + v.id, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); d.close(); toast('Saqlandi'); careers(); }
          catch (err) { toast(errMsg(err.message), true); }
        };
      });
    });
    main.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm("Vakansiya va unga kelgan arizalar o'chirilsinmi?")) return;
      await api('/api/admin/vacancies/' + b.dataset.del, { method: 'DELETE' }); toast("O'chirildi"); careers();
    });
  }

  async function apps(id) {
    const [list, vac] = await Promise.all([api(`/api/admin/vacancies/${id}/applications`), api('/api/admin/vacancies')]);
    const v = vac.find(x => x.id === +id) || {};
    main.innerHTML = `<p><a href="#careers">← Vakansiyalar</a></p><h1>Arizalar: ${esc(v.title_uz || '')}</h1><p class="hint">${esc(v.company || '')}</p>
      <div class="panel">${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>O'quvchi</th><th>Telefon</th><th>Xabar</th><th>Sana</th><th>Holat</th></tr></thead><tbody>
        ${list.map(a => `<tr><td><b>${esc(a.name)}</b><br><span class="hint">${esc(a.email)}</span></td><td>${esc(a.phone)}</td><td style="max-width:340px">${esc(a.message) || '—'}</td><td>${fmtDate(a.created_at)}</td>
          <td>${stSelect(a.id, a.status, 'data-app')}</td></tr>`).join('')}
      </tbody></table></div>` : `<p class="hint">Bu vakansiyaga hali ariza kelmagan.</p>`}</div>`;
    main.querySelectorAll('[data-app]').forEach(s => s.onchange = async () => {
      await api(`/api/admin/applications/${s.dataset.app}/status`, { method: 'POST', body: JSON.stringify({ status: s.value }) }); toast('Holat yangilandi');
    });
  }

  async function quiz(courseId) {
    const [courses, qs] = await Promise.all([api('/api/admin/courses'), api(`/api/admin/courses/${courseId}/quiz`)]);
    const c = courses.find(x => x.id === +courseId);
    if (!c) { main.innerHTML = '<p>Kurs topilmadi.</p>'; return; }
    const optRow = (i) => `<div class="row" style="align-items:end">
        <div class="field"><label>${i + 1}-variant (UZ)${i < 2 ? ' *' : ''}</label><input name="o${i}_uz"></div>
        <div class="field"><label>RU</label><input name="o${i}_ru"></div>
        <div class="field"><label>EN</label><input name="o${i}_en"></div>
        <label style="display:flex;gap:6px;align-items:center;margin-bottom:22px"><input type="radio" name="correct" value="${i}" ${i === 0 ? 'checked' : ''}> To'g'ri javob</label>
      </div>`;
    main.innerHTML = `<p><a href="#${c.category}">← Kurslar</a></p><h1>Yakuniy test: ${esc(c.title_uz)}</h1>
      <p class="hint">O'quvchi kursdagi barcha darslarni (har birini kamida 90%) ko'rgach, shu testni topshiradi. O'tish chegarasi — 70%. Test bo'lmasa, darslar yakunlangach sertifikat darhol beriladi.</p>
      <div class="panel"><h2>Savol qo'shish</h2>
        <form id="qForm">
          <div class="row"><div class="field"><label>Savol (UZ) *</label><input name="q_uz" required></div><div class="field"><label>Savol (RU)</label><input name="q_ru"></div><div class="field"><label>Savol (EN)</label><input name="q_en"></div></div>
          ${[0, 1, 2, 3].map(optRow).join('')}
          <button class="btn btn-primary">Savolni qo'shish</button>
        </form></div>
      <div class="panel"><h2>Savollar (${qs.length})</h2>
        ${qs.length ? qs.map((q, i) => `<div style="border-bottom:1px solid var(--line);padding:10px 0"><b>${i + 1}. ${esc(q.q_uz)}</b>
          <ul>${q.options.map((o, j) => `<li ${j === q.correct ? 'style="color:var(--teal);font-weight:700"' : ''}>${esc(o.uz)}${j === q.correct ? ' ✔' : ''}</li>`).join('')}</ul>
          <button class="btn btn-danger btn-sm" data-del="${q.id}">O'chirish</button></div>`).join('') : `<p class="hint">Hozircha savollar yo'q.</p>`}
      </div>`;
    $('#qForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const options = [], map = [];
      [0, 1, 2, 3].forEach(i => { if ((f[`o${i}_uz`] || '').trim()) { map[i] = options.length; options.push({ uz: f[`o${i}_uz`], ru: f[`o${i}_ru`], en: f[`o${i}_en`] }); } });
      const correct = map[+f.correct];
      if (correct === undefined) { toast("To'g'ri javob sifatida to'ldirilgan variantni belgilang.", true); return; }
      try { await api(`/api/admin/courses/${courseId}/quiz`, { method: 'POST', body: JSON.stringify({ q_uz: f.q_uz, q_ru: f.q_ru, q_en: f.q_en, options, correct }) }); toast("Savol qo'shildi"); quiz(courseId); }
      catch (err) { toast(errMsg(err.message), true); }
    };
    main.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm("Savol o'chirilsinmi?")) return;
      await api('/api/admin/quiz/' + b.dataset.del, { method: 'DELETE' }); toast("O'chirildi"); quiz(courseId);
    });
  }

  async function notes() {
    const list = await api('/api/admin/notes');
    main.innerHTML = `<h1>Takliflar va izohlar</h1><p class="hint">O'qituvchilar yuborgan dars takliflari va o'quvchilarga yozilgan qo'llab-quvvatlash izohlari.</p>
      <div class="panel">${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Turi</th><th>Sarlavha va matn</th><th>Muallif</th><th>O'quvchi</th><th>Sana</th><th>Holat</th></tr></thead><tbody>
        ${list.map(n => `<tr><td><span class="pill">${n.kind === 'proposal' ? 'Taklif' : 'Izoh'}</span></td><td style="max-width:420px"><b>${esc(n.title)}</b><br>${esc(n.body)}</td>
          <td>${esc(n.author)}<br><span class="hint">${esc(n.author_email)}</span></td><td>${esc(n.student || '—')}</td><td>${fmtDate(n.created_at)}</td><td>${stSelect(n.id, n.status, 'data-note')}</td></tr>`).join('')}
      </tbody></table></div>` : `<p class="hint">Hozircha takliflar yo'q.</p>`}</div>`;
    main.querySelectorAll('[data-note]').forEach(s => s.onchange = async () => {
      await api(`/api/admin/notes/${s.dataset.note}/status`, { method: 'POST', body: JSON.stringify({ status: s.value }) }); toast('Holat yangilandi');
    });
  }

  async function certs() {
    const list = await api('/api/admin/certificates');
    main.innerHTML = `<h1>Sertifikatlar</h1><div class="panel">${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Raqam</th><th>O'quvchi</th><th>Kurs</th><th>Sana</th><th></th></tr></thead><tbody>
      ${list.map(c => `<tr><td><b>${esc(c.code)}</b></td><td>${esc(c.name)}<br><span class="hint">${esc(c.email)}</span></td><td>${esc(c.course)}</td><td>${fmtDate(c.issued_at)}</td>
        <td><a class="btn btn-ghost btn-sm" href="/#/certificate/${esc(c.code)}" target="_blank">Ko'rish</a></td></tr>`).join('')}
    </tbody></table></div>` : `<p class="hint">Hozircha sertifikatlar berilmagan.</p>`}</div>`;
  }

  async function tasks() {
    const list = await api('/api/admin/assignments');
    const TS = { open: 'Bajarilmoqda', submitted: 'Topshirildi', returned: 'Qayta ishlashga', accepted: 'Qabul qilindi' };
    const size = (b) => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
    main.innerHTML = `<h1>Vazifalar</h1><p class="hint">O'qituvchilar bergan vazifalar umumiy ko'rinishi. Yozishmalar mazmuni maxfiy — faqat o'qituvchi va o'quvchiga ko'rinadi.</p>
      <div class="panel">${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Vazifa</th><th>O'qituvchi</th><th>O'quvchi</th><th>Holat</th><th>Baho</th><th>Xabarlar</th><th>Fayllar hajmi</th><th>Sana</th></tr></thead><tbody>
        ${list.map(a => `<tr><td><b>${esc(a.title)}</b></td><td>${esc(a.teacher)}</td><td>${esc(a.student)}</td><td>${TS[a.status] || a.status}</td><td>${a.grade ?? '—'}</td><td>${a.messages}</td><td>${size(a.bytes)}</td><td>${fmtDate(a.created_at)}</td></tr>`).join('')}
      </tbody></table></div>` : `<p class="hint">Hozircha vazifalar yo'q.</p>`}</div>`;
  }

  window.ADMIN_EXT = { careers, apps, quiz, notes, certs, tasks };
})();
