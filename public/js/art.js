// Equalis — chizmalar: ikonkalar, fan muqovalari, o'yin rasmlari. Hammasi kod bilan chizilgan, tashqi rasm yo'q.
(function () {
  'use strict';
  const ic = (d) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const solid = (d) => `<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
  window.ICON = {
    play: solid('<path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z"/>'),
    pause: solid('<rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/>'),
    back: ic('<path d="M4 5v5h5"/><path d="M4.6 10A8 8 0 1 1 4 14"/>'),
    fwd: ic('<path d="M20 5v5h-5"/><path d="M19.4 10A8 8 0 1 0 20 14"/>'),
    full: ic('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    move: ic('<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'),
    medal: ic('<circle cx="12" cy="15" r="6"/><path d="m8.5 10-4-7h5L12 8l2.500-5h5l-4 7"/>'),
    file: ic('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>'),
    clip: ic('<path d="m20 11-8.500 8.500a5 5 0 0 1-7-7L13 4a3.400 3.400 0 0 1 4.800 4.800L9.500 17a1.600 1.600 0 0 1-2.300-2.300L15 7"/>'),
    mic: ic('<rect x="9" y="2.500" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.500"/>'),
    cam: ic('<rect x="2" y="6" width="13" height="12" rx="2.500"/><path d="m15 11 7-4v10l-7-4"/>'),
    send: ic('<path d="M21 3 10 14M21 3l-6.500 18-4.500-7-7-4.500Z"/>'),
    sound: ic('<path d="M11 5 6 9H3v6h3l5 4ZM15.500 9a4 4 0 0 1 0 6M18.500 6a8 8 0 0 1 0 12"/>')
  };

  // ---- Fan muqovalari: fan nomidan tanlanadi
  const G = '#0C4A43', W = '#FFFFFF', Y = '#FFC838';
  const svg = (bg, d) => `<svg class="art" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="200" fill="${bg}"/>${d}</svg>`;
  const txt = (s, x, y, size, fill) => `<text x="${x}" y="${y}" font-family="Onest, sans-serif" font-weight="800" font-size="${size}" fill="${fill}" text-anchor="middle">${s}</text>`;
  const SUBJECTS = [
    [/\bit\b|dastur|kompyut|inform|robot|програм|информ|comput|code/i, () => svg('#C6C0EE', `<rect x="52" y="34" width="216" height="134" rx="14" fill="${G}"/><rect x="52" y="34" width="216" height="28" rx="14" fill="${W}"/><rect x="52" y="48" width="216" height="14" fill="${W}"/><path d="m112 92-26 24 26 24M208 92l26 24-26 24" stroke="${Y}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="m174 86-28 60" stroke="${W}" stroke-width="11" stroke-linecap="round"/>`)],
    [/mat|алгебр|algebra|geometr|геометр|мат/i, () => svg('#FFC838', `<circle cx="112" cy="104" r="66" fill="${W}"/><path d="M112 104V38a66 66 0 0 1 66 66Z" fill="${G}"/><path d="M112 104h66a66 66 0 0 1-66 66Z" fill="#E8623D"/><path d="M112 38v132M46 104h132" stroke="#FFC838" stroke-width="6"/>${txt('3', 246, 92, 64, G)}<rect x="216" y="103" width="60" height="8" rx="4" fill="${G}"/>${txt('4', 246, 168, 64, G)}`)],
    [/ingliz|english|англ|nemis|fransuz|chet til/i, () => svg('#8FD0EA', `<path d="M42 40h152a18 18 0 0 1 18 18v70a18 18 0 0 1-18 18H98l-34 30v-30H42a18 18 0 0 1-18-18V58a18 18 0 0 1 18-18Z" fill="${W}"/>${txt('she', 118, 112, 56, G)}<path d="M232 74h46a18 18 0 0 1 18 18v42a18 18 0 0 1-18 18v22l-24-22h-22a18 18 0 0 1-18-18V92a18 18 0 0 1 18-18Z" fill="${G}"/>${txt('is', 255, 126, 42, Y)}`)],
    [/o.?qish|ona til|adab|savod|чтен|литер|родн|read|o.?zbek/i, () => svg('#F6B49B', `<path d="M160 62C130 40 84 38 44 50v108c40-12 86-10 116 12Z" fill="${W}"/><path d="M160 62c30-22 76-24 116-12v108c-40-12-86-10-116 12Z" fill="${G}"/><path d="M66 78c24-4 48-2 70 8M66 102c24-4 48-2 70 8M66 126c24-4 48-2 70 8" stroke="#F6B49B" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M222 44v58l14-12 14 12V45Z" fill="${Y}"/>`)],
    [/tabi|biolog|atrof|природ|биолог|natur|science/i, () => svg('#BFE3B4', `<circle cx="252" cy="58" r="30" fill="${Y}"/><path d="M0 160q80-46 160-14t160-18v72H0Z" fill="${G}"/><path d="M122 168V92" stroke="#2C7A4B" stroke-width="9" stroke-linecap="round"/><path d="M122 112C76 112 58 84 58 50c42 0 64 22 64 62Z" fill="#2C7A4B"/><path d="M122 94c0-34 20-54 58-54 0 34-20 54-58 54Z" fill="${W}"/>`)],
    [/fizik|kimyo|физик|хими|physic|chem/i, () => svg('#A9DCD3', `<path d="M130 34h60M142 34v52l-50 78a14 14 0 0 0 12 22h112a14 14 0 0 0 12-22l-50-78V34" fill="${W}" stroke="${G}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><path d="M116 136h88l20 34a8 8 0 0 1-7 12H103a8 8 0 0 1-7-12Z" fill="#E8623D"/><circle cx="150" cy="156" r="8" fill="${W}"/><circle cx="176" cy="148" r="5" fill="${W}"/>`)],
    [/tarix|geogr|истор|геогр|histor/i, () => svg('#F2D9A0', `<circle cx="160" cy="100" r="72" fill="#8FD0EA"/><path d="M104 64c26-22 58-10 60 10s-26 18-30 38-24 10-34-2-12-34 4-46ZM176 108c18-12 44-4 46 10s-18 42-34 40-26-38-12-50Z" fill="${G}"/><ellipse cx="160" cy="100" rx="96" ry="26" fill="none" stroke="#E8623D" stroke-width="7" transform="rotate(-18 160 100)"/>`)]
  ];
  const other = (name) => svg('#DDE9E5', `<rect x="86" y="28" width="148" height="150" rx="12" fill="${W}"/><rect x="86" y="28" width="26" height="150" fill="${G}"/><path d="M128 146h88M128 160h60" stroke="#BFD3CD" stroke-width="6" stroke-linecap="round"/>${txt(String(name || '?').replace(/[<>&"']/g, '').charAt(0).toUpperCase(), 172, 116, 72, G)}`);
  window.subjectArt = (...names) => { for (const n of names) { const f = n && SUBJECTS.find(s => s[0].test(n)); if (f) return f[1](); } return other(names.find(Boolean)); };

  // ---- O'yin rasmlari
  const card = (x, y, r, f, d = '') => `<g transform="rotate(${r} ${x + 36} ${y + 48})"><rect x="${x}" y="${y}" width="72" height="96" rx="10" fill="${f}"/>${d}</g>`;
  const star = (cx, cy, r, f) => { let p = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; p += (i ? 'L' : 'M') + (cx + q * Math.cos(a)).toFixed(1) + ' ' + (cy + q * Math.sin(a)).toFixed(1); } return `<path d="${p}Z" fill="${f}" stroke="${f}" stroke-width="6" stroke-linejoin="round"/>`; };
  const GAMES = {
    memory: () => svg('#C6C0EE', card(60, 52, -8, G) + card(124, 50, 0, W, star(160, 98, 22, '#E8623D')) + card(188, 52, 8, W, star(224, 100, 22, '#E8623D'))),
    sequence: () => svg('#FFC838', `<circle cx="66" cy="100" r="30" fill="${G}"/><path d="m130 70 32 58H98Z" transform="translate(6 0)" fill="${W}"/><circle cx="206" cy="100" r="30" fill="${G}"/><rect x="250" y="70" width="58" height="60" rx="10" fill="none" stroke="${G}" stroke-width="6" stroke-dasharray="12 10"/>`),
    missing: () => svg('#8FD0EA', `<circle cx="142" cy="88" r="52" fill="${W}" stroke="${G}" stroke-width="12"/><path d="m182 128 48 48" stroke="${G}" stroke-width="18" stroke-linecap="round"/><path d="M128 76a16 16 0 1 1 20 18c-5 2-6 5-6 10" stroke="#E8623D" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="142" cy="119" r="5.500" fill="#E8623D"/>`),
    star: () => svg(G, star(160, 106, 62, Y) + star(62, 60, 16, W) + star(262, 146, 20, W) + star(258, 48, 11, '#8FD0EA')),
    odd: () => svg('#F6B49B', [[84, 64], [160, 64], [236, 64], [84, 138], [236, 138]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="28" fill="${W}"/>`).join('') + `<rect x="134" y="112" width="52" height="52" rx="10" fill="${G}"/>`),
    numbers: () => svg('#BFE3B4', txt('1', 82, 136, 96, G) + txt('2', 160, 136, 96, W) + txt('3', 238, 136, 96, '#E8623D')),
    sort: () => svg('#F2D9A0', `<path d="M36 104h108l-12 68H48Z" fill="${G}"/><path d="M176 104h108l-12 68h-84Z" fill="#E8623D"/><circle cx="72" cy="78" r="20" fill="#2C7A4B"/><circle cx="110" cy="70" r="20" fill="#2C7A4B"/><rect x="196" y="58" width="36" height="36" rx="7" fill="${Y}"/><rect x="236" y="48" width="36" height="36" rx="7" fill="${Y}"/>`),
    count: () => svg('#A9DCD3', [[86, 78], [160, 78], [234, 78], [122, 142], [198, 142]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="27" fill="#E8623D"/><path d="M${x} ${y - 24}q2-14 14-16" stroke="${G}" stroke-width="6" stroke-linecap="round" fill="none"/>`).join('')),
    pattern: () => svg('#DDE9E5', [0, 1, 2, 3, 4, 5].map(i => [0, 1, 2].map(j => `<rect x="${52 + i * 37}" y="${46 + j * 37}" width="32" height="32" rx="6" fill="${[G, Y, '#E8623D'][(i + j) % 3]}" ${i === 5 && j === 2 ? 'opacity=".18"' : ''}/>`).join('')).join('')),
    word: () => svg('#8FD0EA', ['S', 'O', 'ʻ', 'Z'].map((c, i) => `<rect x="${40 + i * 62}" y="68" width="54" height="64" rx="9" fill="${i === 1 ? Y : W}"/>` + txt(c, 67 + i * 62, 116, 42, G)).join('')),
    maze: () => svg('#BFE3B4', `<path d="M60 168V36h200v132H120v-44h92V82H108" fill="none" stroke="${G}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="90" cy="146" r="12" fill="#E8623D"/><circle cx="184" cy="104" r="10" fill="${Y}"/>`),
    breathe: () => svg('#A9DCD3', `<circle cx="160" cy="100" r="84" fill="${W}" opacity=".35"/><circle cx="160" cy="100" r="60" fill="${W}" opacity=".6"/><circle cx="160" cy="100" r="34" fill="${G}"/>`)
  };
  window.gameArt = (url, title) => { const m = String(url || '').match(/^\/games\/([\w-]+)\.html$/); return m && GAMES[m[1]] ? GAMES[m[1]]() : other(title); };
})();
