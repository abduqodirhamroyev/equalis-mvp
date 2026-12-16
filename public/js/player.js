// Equalis — qulay pleyer: subtitr, imo-ishora oynasi, audio tavsif, video savollari, ko'rish monitoringi
(function () {
  'use strict';
  const E = window.EQ; const { esc, t, $ } = E;
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const post = (url, body, keepalive) => fetch(url, { method: 'POST', credentials: 'same-origin', keepalive: !!keepalive, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'generic'); return d; });

  function parseVTT(txt) {
    const ts = (s) => s.trim().split(/\s/)[0].split(':').reduce((a, x) => a * 60 + parseFloat(x.replace(',', '.')), 0);
    return txt.replace(/\r/g, '').split(/\n\n+/).map(b => {
      const L = b.split('\n'), i = L.findIndex(x => x.includes('-->')); if (i < 0) return null;
      const [a, z] = L[i].split('-->'); return { a: ts(a), b: ts(z), text: L.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>') };
    }).filter(Boolean);
  }
  function loadYT() {
    if (window.YT && YT.Player) return Promise.resolve();
    return loadYT.p = loadYT.p || new Promise((ok, no) => {
      window.onYouTubeIframeAPIReady = ok; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { loadYT.p = null; no(new Error('youtube')); }; document.head.appendChild(s);
    });
  }

  // host: qobiq elementi; l: dars; onPercent(p); qaytaradi: { destroy, flush, openQuestion }
  function mount(host, l, { student, needs = [], onPercent, onAnswer }) {
    const qs = l.questions.filter(q => q.kind === 'video');
    const btn = (id, label, icon, extra = '') => `<button type="button" id="${id}" class="pl-btn" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${icon}</button>`;
    const tog = (id, label) => `<button type="button" id="${id}" class="pl-btn pl-txt" aria-pressed="false">${esc(label)}</button>`;
    host.innerHTML = `<div class="pl" id="pl">
      <div class="pl-stage"><div class="pl-media">${l.youtube_id ? '<div id="ytplayer"></div>' : `<video id="vid" preload="metadata" playsinline src="${esc(l.video_url)}"></video>`}</div>
        <div class="pl-caps" id="caps" hidden></div>
        ${l.sign_url ? `<div class="pl-sign" id="signBox" role="group" aria-label="${esc(t('sign_window'))}" hidden><video id="signVid" muted playsinline preload="metadata" src="${esc(l.sign_url)}"></video>
          <div class="pl-sign-tools">${btn('sgMove', t('sign_move'), ICON.move)}${btn('sgLess', t('sign_smaller'), '−')}${btn('sgMore', t('sign_bigger'), '+')}</div></div>` : ''}
        <div class="pl-q" id="qBox" role="dialog" aria-modal="true" aria-labelledby="qTxt" hidden></div></div>
      <div class="pl-bar">
        ${btn('plPlay', t('pl_play'), ICON.play)}${btn('plBack', t('pl_back'), ICON.back + '10')}${btn('plFwd', t('pl_fwd'), '10' + ICON.fwd)}
        <input type="range" id="plSeek" min="0" max="100" step="1" value="0" aria-label="${esc(t('pl_seek'))}"><span class="pl-time" id="plTime">0:00</span>
        <input type="range" id="plVol" min="0" max="100" step="10" value="100" aria-label="${esc(t('pl_volume'))}">
        ${l.vtt_url ? tog('plSubs', t('pl_subs')) : ''}${l.sign_url ? tog('plSign', t('pl_sign')) : ''}${l.audio_url ? tog('plAudio', t('pl_audio')) : ''}
        <label class="pl-speed"><span>${esc(t('pl_speed'))}</span><select id="plSpeed">${[0.5, 0.75, 1, 1.25, 1.5, 2].map(r => `<option value="${r}" ${r === 1 ? 'selected' : ''}>${r}×</option>`).join('')}</select></label>
        ${btn('plFull', t('pl_full'), ICON.full)}
      </div>${l.audio_url ? `<audio id="adAud" preload="metadata" src="${esc(l.audio_url)}"></audio>` : ''}</div>`;
    const pl = $('#pl'), qBox = $('#qBox');
    let dead = false, M = null, last = null, playing = false, open = null, returnFocus = null, queue = [], busy = false, dirty = false;
    const asked = new Set(); // shu ko'rishda chiqqan savollar

    // ---- Media adapteri (fayl va YouTube bir xil boshqariladi)
    function fileMedia() {
      const v = $('#vid');
      v.addEventListener('loadedmetadata', ready); v.addEventListener('play', () => state(true)); v.addEventListener('pause', () => state(false));
      v.addEventListener('timeupdate', tick); v.addEventListener('seeking', () => { last = null; }); v.addEventListener('seeked', () => { last = v.currentTime; paint(); });
      v.addEventListener('ended', () => { tick(); state(false); }); v.addEventListener('click', toggle);
      if (v.readyState >= 1) setTimeout(ready);
      return { cur: () => v.currentTime, dur: () => v.duration || 0, play: () => v.play().catch(() => {}), pause: () => v.pause(), seek: (s) => { last = null; v.currentTime = s; }, rate: (r) => { v.playbackRate = r; }, getRate: () => v.playbackRate, vol: (x) => { v.volume = x; }, seeking: () => v.seeking, destroy: () => { v.pause(); v.removeAttribute('src'); v.load(); } };
    }
    let poll = null;
    function ytMedia() {
      const p = new YT.Player('ytplayer', { host: 'https://www.youtube-nocookie.com', videoId: l.youtube_id, width: '100%', height: '100%',
        playerVars: { rel: 0, playsinline: 1, fs: 0, controls: 0, disablekb: 1, hl: LANG, origin: location.origin },
        events: { onReady: () => { const f = p.getIframe(); if (f) f.title = E.tf(l, 'title'); ready(); },
          onStateChange: (e) => { if (e.data === 1) { last = p.getCurrentTime(); state(true); } else if (e.data === 2 || e.data === 0) { tick(); state(false); } else last = null; } } });
      poll = setInterval(() => { if (playing) tick(); }, 250);
      return { cur: () => (p.getCurrentTime ? p.getCurrentTime() : 0), dur: () => (p.getDuration ? p.getDuration() : 0), play: () => p.playVideo && p.playVideo(), pause: () => p.pauseVideo && p.pauseVideo(), seek: (s) => { last = null; p.seekTo(s, true); }, rate: (r) => p.setPlaybackRate(r), getRate: () => (p.getPlaybackRate ? p.getPlaybackRate() : 1), vol: (x) => p.setVolume && p.setVolume(x * 100), seeking: () => false, destroy: () => { try { p.destroy(); } catch (e) {} } };
    }

    let started = false;
    function ready() {
      if (started || dead) return; started = true;
      $('#plSeek').max = Math.floor(M.dur());
      const r = l.progress.last_position; if (r > 5 && r < M.dur() - 5) M.seek(r);
      paint();
    }
    function state(p) {
      if (p && !playing && !M.seeking()) last = M.cur();
      playing = p; $('#plPlay').innerHTML = p ? ICON.pause : ICON.play; $('#plPlay').setAttribute('aria-label', t(p ? 'pl_pause' : 'pl_play')); $('#plPlay').title = t(p ? 'pl_pause' : 'pl_play');
      if (p && open) { M.pause(); return; } // savol ochiqligida video yurmaydi
      syncSide(true); if (!p) { last = null; flush(); }
    }
    const toggle = () => (playing ? M.pause() : open ? null : M.play());

    // Faqat uzluksiz ijro yoziladi: surib o'tilgan joy hisobga kirmaydi
    function tick() {
      if (!M || dead || M.seeking()) return;
      const c = M.cur(), max = 1.2 * (M.getRate() || 1) * (document.hidden ? 2.5 : 1) + 0.6;
      if (last !== null && c > last && c - last <= max) {
        const h = document.hidden ? 1 : 0, q = queue[queue.length - 1];
        if (q && Math.abs(q[1] - last) < 0.02 && q[2] === h) q[1] = c; else queue.push([last, c, h]);
        dirty = true;
        const due = qs.find(x => !(x.answered && x.answered.correct) && !asked.has(x.id) && x.at_sec > last - 0.001 && x.at_sec <= c);
        last = c; if (due) ask(due);
      } else last = c;
      paint(); syncSide(false);
    }
    function paint() {
      const c = M.cur(), d = M.dur();
      const s = $('#plSeek'); if (d && +s.max !== Math.floor(d)) s.max = Math.floor(d); s.value = Math.floor(c); s.setAttribute('aria-valuetext', mmss(c) + ' / ' + mmss(d));
      $('#plTime').textContent = mmss(c) + ' / ' + mmss(d);
      const cap = $('#caps'); const cue = subsOn && cues.find(x => c >= x.a && c < x.b); const txt = cue ? cue.text : ''; if (cap.textContent !== txt) cap.textContent = txt; cap.hidden = !txt;
    }
    // ---- Monitoringni saqlash
    async function flush(leaving) {
      if (!student || !dirty || (busy && !leaving)) return;
      const send = queue.map(q => [+q[0].toFixed(2), +q[1].toFixed(2), q[2]]); queue = []; dirty = false; busy = true;
      try { const r = await post('/api/watch', { lesson_id: l.id, intervals: send, position: M.cur(), duration: M.dur() }, leaving); if (!dead) onPercent(r.percent); }
      catch (e) { if (!leaving) { queue = send.concat(queue); dirty = true; } } // aloqa uzilsa, keyin qayta yuboriladi
      busy = false;
    }
    const timer = setInterval(() => flush(), 10000);
    const onHide = () => { if (document.hidden) flush(true); }; const onLeave = () => flush(true);
    document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', onLeave);

    // ---- Subtitr, imo-ishora, audio tavsif
    let cues = [], subsOn = false; const sv = $('#signVid'), ad = $('#adAud'); let adOn = false;
    if (l.vtt_url) fetch(l.vtt_url, { credentials: 'same-origin' }).then(r => r.text()).then(x => { cues = parseVTT(x); }).catch(() => {});
    const press = (b, on) => b.setAttribute('aria-pressed', on);
    const setSubs = (on) => { subsOn = on; press($('#plSubs'), on); if (M) paint(); };
    const setSign = (on) => { $('#signBox').hidden = !on; press($('#plSign'), on); if (M) syncSide(true); };
    const setAd = (on) => { adOn = on; press($('#plAudio'), on); if (M) syncSide(true); };
    function syncSide(force) {
      for (const [m, on] of [[sv, sv && !$('#signBox').hidden], [ad, adOn]]) {
        if (!m) continue; const c = M.cur(); const within = !m.duration || c < m.duration;
        if (on && playing && within && !open) { if (force || Math.abs(m.currentTime - c) > 0.4) m.currentTime = c; m.playbackRate = M.getRate() || 1; if (m.paused) m.play().catch(() => {}); }
        else { if (!m.paused) m.pause(); if (on && within && Math.abs(m.currentTime - c) > 0.4) m.currentTime = c; }
      }
    }
    if ($('#plSubs')) { $('#plSubs').onclick = () => setSubs(!subsOn); if (needs.includes('subtitles')) setSubs(true); }
    if ($('#plAudio')) { $('#plAudio').onclick = () => setAd(!adOn); if (needs.includes('audio')) setAd(true); }
    if ($('#plSign')) {
      const box = $('#signBox'); const pos = ['br', 'bl', 'tl', 'tr']; let pi = 0, size = 28;
      const place = () => { box.style.cssText = `width:${size}%`; box.dataset.pos = pos[pi]; };
      $('#plSign').onclick = () => setSign(box.hidden); $('#sgMove').onclick = () => { pi = (pi + 1) % 4; place(); };
      $('#sgMore').onclick = () => { size = Math.min(60, size + 6); box.style.width = size + '%'; }; $('#sgLess').onclick = () => { size = Math.max(16, size - 6); box.style.width = size + '%'; };
      let drag = null;
      sv.addEventListener('pointerdown', (e) => { const r = box.getBoundingClientRect(); drag = [e.clientX - r.left, e.clientY - r.top]; sv.setPointerCapture(e.pointerId); e.preventDefault(); });
      sv.addEventListener('pointermove', (e) => { if (!drag) return; const s = box.parentNode.getBoundingClientRect(), r = box.getBoundingClientRect(); box.dataset.pos = ''; box.style.left = Math.max(0, Math.min(s.width - r.width, e.clientX - s.left - drag[0])) + 'px'; box.style.top = Math.max(0, Math.min(s.height - r.height, e.clientY - s.top - drag[1])) + 'px'; });
      sv.addEventListener('pointerup', () => { drag = null; }); sv.addEventListener('pointercancel', () => { drag = null; });
      place(); if (needs.includes('sign')) setSign(true);
    }

    // ---- Video ichidagi savol
    function close(resume) { qBox.hidden = true; qBox.classList.remove('is-ok', 'is-no'); qBox.innerHTML = ''; open = null; if (returnFocus && returnFocus.isConnected) returnFocus.focus(); else $('#plPlay').focus(); if (resume) M.play(); }
    function ask(q) {
      asked.add(q.id); returnFocus = pl.contains(document.activeElement) || !document.activeElement || document.activeElement === document.body ? $('#plPlay') : document.activeElement;
      qBox.classList.remove('is-ok', 'is-no'); open = q; M.pause(); syncSide(true); flush();
      qBox.innerHTML = `<div class="pl-q-in"><p class="meta">${esc(t('question'))}, ${mmss(q.at_sec)}. ${esc(t('q_no_hurry'))}</p><h2 id="qTxt" tabindex="-1">${esc(tc(q.text))}</h2>
        ${q.has_audio ? `<audio controls preload="none" aria-label="${esc(t('q_audio'))}" src="/api/questions/${q.id}/audio"></audio>` : ''}
        <div class="pl-opts">${q.options.map((o, i) => `<button type="button" class="pl-opt" data-o="${i}">${esc(tc(o))}</button>`).join('')}</div>
        <div id="qRes" role="status" aria-live="assertive"></div>
        <div class="actions-s" id="qAct"><button type="button" class="btn btn-ghost btn-sm" id="qExp">${esc(t('q_explain'))}</button><button type="button" class="btn btn-ghost btn-sm" id="qLat">${esc(t('q_later'))}</button></div></div>`;
      qBox.hidden = false; $('#qTxt').focus();
      const replay = () => { const prev = qs.filter(x => x.at_sec < q.at_sec - 1).pop(); asked.delete(q.id); M.seek(Math.max(0, prev ? prev.at_sec : 0, q.at_sec - 30)); close(true); };
      $('#qExp').onclick = () => { if (student) post(`/api/questions/${q.id}/answer`, { action: 'explain' }).catch(() => {}); replay(); };
      $('#qLat').onclick = () => { if (student) post(`/api/questions/${q.id}/answer`, { action: 'later' }).catch(() => {}); close(true); };
      qBox.querySelectorAll('[data-o]').forEach(b => b.onclick = async () => {
        if (!student) { close(true); return; }
        qBox.querySelectorAll('[data-o]').forEach(x => { x.disabled = true; });
        try {
          const r = await post(`/api/questions/${q.id}/answer`, { choice: +b.dataset.o });
          q.answered = { choice: +b.dataset.o, correct: r.correct }; if (onAnswer) onAnswer();
          if (open !== q) return;
          b.classList.add(r.correct ? 'ok' : 'no'); qBox.classList.add(r.correct ? 'is-ok' : 'is-no'); window.EQ_STARS.answer(r.correct);
          $('#qRes').innerHTML = `<p class="${r.correct ? 'ok-box' : 'notice'}">${r.correct ? '✓' : '↺'} ${esc(t(r.correct ? 'q_correct' : 'q_wrong'))}</p>`;
          $('#qAct').innerHTML = `<button type="button" class="btn btn-primary btn-sm" id="qGo">${esc(t('q_go_on'))}</button>${r.correct ? '' : `<button type="button" class="btn btn-ghost btn-sm" id="qAgain">${esc(t('q_see_again'))}</button>`}`;
          $('#qGo').onclick = () => close(true); if ($('#qAgain')) $('#qAgain').onclick = replay; $('#qGo').focus();
        } catch (e) { qBox.querySelectorAll('[data-o]').forEach(x => { x.disabled = false; }); $('#qRes').innerHTML = `<p class="error">${esc(t('err_generic'))}</p>`; b.focus(); }
      });
    }
    qBox.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ($('#qLat') || $('#qGo')).click(); return; }
      if (e.key !== 'Tab') return;
      const f = [...qBox.querySelectorAll('button:not([disabled]),audio')]; const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });

    // ---- Boshqaruv
    $('#plPlay').onclick = toggle;
    const jump = (s) => { const to = Math.max(0, Math.min(M.dur() - 0.1, M.cur() + s)); if (s < 0) qs.forEach(q => { if (q.at_sec >= to) asked.delete(q.id); }); M.seek(to); paint(); };
    $('#plBack').onclick = () => jump(-10); $('#plFwd').onclick = () => jump(10);
    $('#plSeek').oninput = (e) => jump(+e.target.value - M.cur()); $('#plVol').oninput = (e) => M.vol(+e.target.value / 100);
    $('#plSpeed').onchange = (e) => { M.rate(+e.target.value); syncSide(true); };
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    const fsPaint = () => { const on = !!fsEl() || pl.classList.contains('fake-full'); $('#plFull').setAttribute('aria-label', t(on ? 'pl_exit_full' : 'pl_full')); $('#plFull').title = t(on ? 'pl_exit_full' : 'pl_full'); };
    $('#plFull').onclick = async () => {
      if (fsEl()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (pl.classList.contains('fake-full')) pl.classList.remove('fake-full');
      else { try { await (pl.requestFullscreen || pl.webkitRequestFullscreen).call(pl); } catch (e) { pl.classList.add('fake-full'); } } // iPhone: butun oynaga yoyiladi
      fsPaint();
    };
    document.addEventListener('fullscreenchange', fsPaint);
    pl.addEventListener('keydown', (e) => {
      if (open || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && pl.classList.contains('fake-full')) { pl.classList.remove('fake-full'); fsPaint(); }
    });

    if (l.youtube_id) loadYT().then(() => { if (!dead && document.getElementById('ytplayer')) M = ytMedia(); }).catch(() => { if (!dead) $('.pl-media', host).innerHTML = `<p class="pl-err">${esc(t('err_generic'))}</p>`; });
    else M = fileMedia();
    // YouTube hali yuklanmagan bo'lsa, tugmalar xato bermasin
    if (!M) M = { cur: () => 0, dur: () => 0, play() {}, pause() {}, seek() {}, rate() {}, getRate: () => 1, vol() {}, seeking: () => true, destroy() {} };

    return {
      openQuestion: (id) => { const q = qs.find(x => x.id === id); if (q && !open) { ask(q); pl.scrollIntoView({ block: 'center' }); } },
      destroy: () => { flush(true); dead = true; clearInterval(timer); clearInterval(poll); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onLeave); document.removeEventListener('fullscreenchange', fsPaint); if (ad) ad.pause(); M.destroy(); }
    };
  }
  window.EQ_PLAYER = { mount, mmss, loadYT };
})();
