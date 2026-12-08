/* Motor de arranjos: teoria, folha base, técnicas, modos, níveis, variação, dedilhação, ABC, áudio. */
(function (root) {
  'use strict';
  // ---------- teoria ----------
  const PCN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const LET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const MAJ_SIG = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6 };
  const REL = { Am: 'C', Em: 'G', Bm: 'D', 'F#m': 'A', 'C#m': 'E', 'G#m': 'B', Dm: 'F', Gm: 'Bb', Cm: 'Eb', Fm: 'Ab', Bbm: 'Db', Ebm: 'Gb' };
  const MAJ_BY_PC = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MIN_BY_PC = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
  const mod = (a, n) => ((a % n) + n) % n;
  const nameToPc = s => { const m = /^([A-G])([#b]?)/.exec(s); return m ? mod(PCN[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), 12) : 0; };

  function keyInfo(key) {
    const minor = /m$/.test(key), maj = minor ? REL[key] : key;
    const sig = MAJ_SIG[maj] != null ? MAJ_SIG[maj] : 0;
    const acc = {};
    if (sig > 0) 'FCGDAEB'.slice(0, sig).split('').forEach(l => acc[l] = 1);
    if (sig < 0) 'BEADGCF'.slice(0, -sig).split('').forEach(l => acc[l] = -1);
    const tonic = nameToPc(key), tl = key[0], ti = LET.indexOf(tl);
    const scale = {}; // pc -> [letter, acc]
    for (let k = 0; k < 7; k++) { const L = LET[(ti + k) % 7]; scale[mod(PCN[L] + (acc[L] || 0), 12)] = [L, acc[L] || 0]; }
    return { key, minor, sig, acc, tonic, scale, majTonic: nameToPc(maj) };
  }
  function spellPc(pc, K) {
    if (K.scale[pc]) return K.scale[pc];
    const raise = pc2 => { const s = K.scale[mod(pc2 - 1, 12)]; return s ? [s[0], s[1] + 1] : null; };
    if (K.minor && (pc === mod(K.tonic + 11, 12) || pc === mod(K.tonic + 9, 12))) { const r = raise(pc); if (r) return r; }
    if (pc === mod(K.majTonic + 10, 12)) { const s = K.scale[mod(pc + 1, 12)]; if (s) return [s[0], s[1] - 1]; }
    if (K.sig >= 0) { const r = raise(pc); if (r && Math.abs(r[1]) <= 1) return r; }
    const s = K.scale[mod(pc + 1, 12)]; if (s && Math.abs(s[1] - 1) <= 1) return [s[0], s[1] - 1];
    const r = raise(pc); return r || ['C', 0];
  }
  const accStr = a => a === 1 ? '#' : a === -1 ? 'b' : a === 2 ? '##' : a === -2 ? 'bb' : '';
  function keyName(pc, minor) { return (minor ? MIN_BY_PC : MAJ_BY_PC)[mod(pc, 12)]; }
  function transposeKey(key, semis) { const K = keyInfo(key); return keyName(K.tonic + semis, K.minor); }

  // acordes
  const QUAL = {
    '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], dim7: [0, 3, 6, 9],
    aug: [0, 4, 8], sus4: [0, 5, 7], sus2: [0, 2, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '9': [0, 4, 7, 10, 14], add9: [0, 4, 7, 14], '7sus4': [0, 5, 7, 10]
  };
  function parseChord(name) {
    const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(String(name).trim());
    if (!m) return null;
    let q = m[3] || '';
    q = q.replace(/^min$/, 'm').replace(/^M7$/, 'maj7').replace(/^°$/, 'dim').replace(/^\+$/, 'aug');
    const iv = QUAL[q] || QUAL[q.replace(/[^m7]/g, '')] || QUAL[''];
    const r = nameToPc(m[1] + m[2]);
    const third = iv.includes(4) ? 4 : iv.includes(3) ? 3 : iv.includes(5) ? 5 : 2;
    const fifth = iv.includes(7) ? 7 : iv.includes(6) ? 6 : iv.includes(8) ? 8 : 7;
    const sev = iv.includes(10) ? 10 : iv.includes(11) ? 11 : iv.includes(9) && !iv.includes(14) ? 9 : null;
    return { name, r, q, iv, pcs: [...new Set(iv.map(x => mod(r + x, 12)))], third, fifth, sev, bass: m[4] ? nameToPc(m[4]) : r };
  }
  function chordName(pc, q, K, bassPc) {
    const [L, a] = spellPc(pc, K);
    let s = L + accStr(a) + q;
    if (bassPc != null && bassPc !== pc) { const [bl, ba] = spellPc(bassPc, K); s += '/' + bl + accStr(ba); }
    return s;
  }
  function transposeChord(name, semis, K) {
    const c = parseChord(name); if (!c) return name;
    return chordName(mod(c.r + semis, 12), c.q, K, c.bass !== c.r ? mod(c.bass + semis, 12) : null);
  }

  // ---------- guitarra ----------
  const OPEN = [40, 45, 50, 55, 59, 64];
  const SHAPES = {
    C: [-1, 3, 2, 0, 1, 0], D: [-1, -1, 0, 2, 3, 2], E: [0, 2, 2, 1, 0, 0], G: [3, 2, 0, 0, 0, 3], A: [-1, 0, 2, 2, 2, 0],
    Am: [-1, 0, 2, 2, 1, 0], Dm: [-1, -1, 0, 2, 3, 1], Em: [0, 2, 2, 0, 0, 0], C7: [-1, 3, 2, 3, 1, 0], D7: [-1, -1, 0, 2, 1, 2],
    E7: [0, 2, 0, 1, 0, 0], G7: [3, 2, 0, 0, 0, 1], A7: [-1, 0, 2, 0, 2, 0], B7: [-1, 2, 1, 2, 0, 2], Am7: [-1, 0, 2, 0, 1, 0],
    Em7: [0, 2, 2, 0, 3, 0], Dm7: [-1, -1, 0, 2, 1, 1], Cmaj7: [-1, 3, 2, 0, 0, 0], Fmaj7: [-1, -1, 3, 2, 1, 0], Gmaj7: [3, 2, 0, 0, 0, 2],
    Dsus4: [-1, -1, 0, 2, 3, 3], Asus4: [-1, 0, 2, 2, 3, 0], Esus4: [0, 2, 2, 2, 0, 0], Dsus2: [-1, -1, 0, 2, 3, 0], Asus2: [-1, 0, 2, 2, 0, 0]
  };
  const ESH = { '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], maj7: [0, 2, 1, 1, 0, 0], sus4: [0, 2, 2, 2, 0, 0], '6': [0, 2, 2, 1, 2, 0] };
  const ASH = { '': [-1, 0, 2, 2, 2, 0], m: [-1, 0, 2, 2, 1, 0], '7': [-1, 0, 2, 0, 2, 0], m7: [-1, 0, 2, 0, 1, 0], maj7: [-1, 0, 2, 1, 2, 0], sus4: [-1, 0, 2, 2, 3, 0], sus2: [-1, 0, 2, 2, 0, 0], dim: [-1, 0, 1, 2, 1, -1], '6': [-1, 0, 2, 2, 2, 2] };
  function guitarShape(name) {
    const c = parseChord(name); if (!c) return null;
    const base = name.split('/')[0];
    const flat2sharp = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
    if (SHAPES[base]) return { f: SHAPES[base].slice(), barre: 0 };
    if (base === 'F') return { f: [1, 3, 3, 2, 1, 1], barre: 1 };
    if (base === 'Bb') return { f: [-1, 1, 3, 3, 3, 1], barre: 1 };
    if (base === 'Bm') return { f: [-1, 2, 4, 4, 3, 2], barre: 2 };
    if (base === 'F#m') return { f: [2, 4, 4, 2, 2, 2], barre: 2 };
    void flat2sharp;
    const q = ESH[c.q] ? c.q : (c.q.startsWith('m') ? 'm' : '');
    const eFret = mod(c.r - 4, 12) || 12, aFret = mod(c.r - 9, 12) || 12;
    const useA = ASH[c.q] && (aFret < eFret || !ESH[c.q]);
    const sh = useA ? ASH[c.q] : ESH[q], fr = useA ? aFret : eFret;
    return { f: sh.map(x => x < 0 ? -1 : x + fr), barre: fr };
  }
  function shapePitches(sh, capo) { return sh.f.map((f, i) => f < 0 ? null : OPEN[i] + f + (capo || 0)).filter(x => x != null); }
  const EASY_KEYS = ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm'];
  function capoFor(key, chords) {
    const names = chords && chords.length ? chords : null;
    let best = 0, bc = 1e9;
    for (let c = 0; c <= 7; c++) {
      const k2 = transposeKey(key, -c), K2 = keyInfo(k2);
      let hard = 0;
      if (names) names.forEach(n => { const sh = transposeChord(n, -c, K2).split('/')[0]; if (!SHAPES[sh]) hard += sh === 'F' ? 0.5 : 1; });
      else hard = EASY_KEYS.includes(k2) ? 0 : 2;
      const v = hard + c * 0.35;
      if (v < bc - 1e-9) { bc = v; best = c; }
    }
    return best;
  }
  function guitarDiagram(name, sh) {
    const frets = sh.f.filter(x => x > 0), mx = Math.max(0, ...frets), mn = Math.min(...frets.concat([99]));
    const start = mx > 4 ? mn : 1, W = 76, H = 100, x0 = 15, y0 = 26, dx = 10, dy = 14;
    const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let g = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Acorde ${e(name)} na guitarra"><text x="${W / 2}" y="12" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">${e(name)}</text>`;
    for (let i = 0; i < 6; i++) g += `<line x1="${x0 + i * dx}" y1="${y0}" x2="${x0 + i * dx}" y2="${y0 + 4 * dy}" stroke="currentColor" stroke-width=".8"/>`;
    for (let j = 0; j <= 4; j++) g += `<line x1="${x0}" y1="${y0 + j * dy}" x2="${x0 + 5 * dx}" y2="${y0 + j * dy}" stroke="currentColor" stroke-width="${j || start > 1 ? .8 : 2.4}"/>`;
    if (start > 1) g += `<text x="${x0 + 5 * dx + 4}" y="${y0 + dy * .7}" font-size="8" fill="currentColor">${start}</text>`;
    if (sh.barre) { const y = y0 + (sh.barre - start + .5) * dy; g += `<rect x="${x0 - 3}" y="${y - 3.5}" width="${5 * dx + 6}" height="7" rx="3.5" fill="currentColor"/>`; }
    sh.f.forEach((f, i) => {
      const x = x0 + i * dx;
      if (f < 0) g += `<text x="${x}" y="${y0 - 4}" text-anchor="middle" font-size="9" fill="currentColor">×</text>`;
      else if (f === 0) g += `<circle cx="${x}" cy="${y0 - 7}" r="2.6" fill="none" stroke="currentColor" stroke-width=".9"/>`;
      else if (f !== sh.barre) g += `<circle cx="${x}" cy="${y0 + (f - start + .5) * dy}" r="4" fill="currentColor"/>`;
    });
    return g + '</svg>';
  }
  function keysDiagram(name, v, f, lo0, hi0, ww0) {
    const lo = lo0 || 53, hi = hi0 || 79, WHITE = [0, 2, 4, 5, 7, 9, 11], ww = ww0 || 10, H = 50;
    const whites = []; for (let p = lo; p <= hi; p++) if (WHITE.includes(p % 12)) whites.push(p);
    const W = whites.length * ww + 2, xOf = p => whites.indexOf(p) * ww;
    const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let g = `<svg viewBox="0 0 ${W} ${H + 18}" width="${W}" height="${H + 18}" role="img" aria-label="Acorde ${e(name)} no piano"><text x="${W / 2}" y="11" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">${e(name)}</text><g transform="translate(1 16)">`;
    whites.forEach(p => { const on = v.includes(p); g += `<rect x="${xOf(p)}" y="0" width="${ww}" height="${H}" fill="${on ? '#c62f36' : '#fff'}" stroke="#333" stroke-width=".7"/>`; if (on && f) g += `<text x="${xOf(p) + ww / 2}" y="${H - 6}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">${f[v.indexOf(p)]}</text>`; });
    for (let p = lo; p <= hi; p++) if (!WHITE.includes(p % 12)) {
      const on = v.includes(p), x = xOf(p - 1) + ww - 3.5;
      g += `<rect x="${x}" y="0" width="7" height="${H * 0.6}" fill="${on ? '#c62f36' : '#222'}"/>`;
      if (on && f) g += `<text x="${x + 3.5}" y="${H * 0.6 - 4}" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">${f[v.indexOf(p)]}</text>`;
    }
    return g + '</g></svg>';
  }

  // ---------- folha base ----------
  const METERS = { '4/4': { len: 8, beat: 2, grp: 4 }, '3/4': { len: 6, beat: 2, grp: 2 }, '2/4': { len: 4, beat: 2, grp: 2 }, '6/8': { len: 6, beat: 3, grp: 3 }, '3/8': { len: 3, beat: 3, grp: 3 }, '2/2': { len: 8, beat: 4, grp: 4 }, '12/8': { len: 12, beat: 3, grp: 3 }, '9/8': { len: 9, beat: 3, grp: 3 } };
  const meterOf = m => METERS[m] || METERS['4/4'];
  const TOK = /([_^=]*)([A-Ga-gz])([,']*)(\d*)(\/\d*)?(-?)/y;
  function parseBar(str, K, at0) {
    const out = []; let i = 0, pos = 0; const barAcc = {};
    while (i < str.length) {
      if (/\s/.test(str[i])) { i++; continue; }
      TOK.lastIndex = i; const m = TOK.exec(str); if (!m || m[0] === '') throw new Error('Notação inválida: ' + str.slice(i));
      let p = null;
      if (m[2] !== 'z') {
        const up = m[2].toUpperCase(); let oct = (m[2] === up ? 0 : 12);
        for (const c of m[3]) oct += c === ',' ? -12 : 12;
        const keyA = up + oct;
        let a;
        if (m[1]) { a = (m[1].match(/\^/g) || []).length - (m[1].match(/_/g) || []).length; barAcc[keyA] = a; }
        else a = barAcc[keyA] != null ? barAcc[keyA] : (K.acc[up] || 0);
        p = 60 + PCN[up] + oct + a;
      }
      let d = m[4] ? +m[4] : 1;
      if (m[5]) d /= (m[5].length > 1 ? +m[5].slice(1) : 2);
      out.push({ p, s: at0 + pos, d, tie: !!m[6] }); pos += d; i = TOK.lastIndex;
    }
    return { notes: out, len: pos };
  }
  // entrada compacta do catálogo -> folha base
  function fromCompact(e) {
    const K = keyInfo(e.key), M = meterOf(e.meter);
    const song = { id: e.id, t: e.t, o: e.o || '', meter: e.meter, key: e.key, bpm: e.bpm || 100, tags: e.tags || {}, bars: [], notes: [], chords: [], src: e.src || 'catalogo' };
    let t = 0;
    e.m.forEach((bs, bi) => {
      const b = parseBar(bs, K, t);
      b.notes.forEach(n => { if (n.p != null) song.notes.push(n); });
      song.bars.push({ s: t, len: b.len });
      const names = (e.c[bi] || '').split(/\s+/).filter(Boolean);
      if (names.length) {
        const w = b.len / names.length;
        names.forEach((c, k) => {
          if (c === '.' || c === '%') { const last = song.chords[song.chords.length - 1]; if (last) last.e = t + (k + 1) * w; return; }
          song.chords.push({ c, s: t + k * w, e: t + (k + 1) * w });
        });
      }
      t += b.len;
    });
    // juntar acordes iguais seguidos dentro do mesmo compasso não é preciso; acordes em compassos seguidos ficam separados
    song.len = t; song.pickup = song.bars.length > 1 && song.bars[0].len < M.len;
    return song;
  }
  function transposeSong(song, semis) {
    if (!semis) return song;
    const key = transposeKey(song.key, semis), K = keyInfo(key);
    return Object.assign({}, song, { key, notes: song.notes.map(n => Object.assign({}, n, { p: n.p + semis })), chords: song.chords.map(c => Object.assign({}, c, { c: transposeChord(c.c, semis, K) })) });
  }
  // etiquetas calculadas
  function autoTags(song) {
    const ps = song.notes.map(n => n.p), span = ps.length ? Math.max(...ps) - Math.min(...ps) : 0;
    const ritmo = { '3/4': 'Valsa (3/4)', '6/8': 'Embalo (6/8)', '4/4': '4 tempos', '2/4': '2 tempos', '2/2': '2 tempos', '3/8': 'Embalo (6/8)', '12/8': 'Embalo (6/8)' }[song.meter] || song.meter;
    const modo = /m$/.test(song.key) ? 'Tom menor' : 'Tom maior';
    const and = song.bpm < 88 ? 'Lenta' : song.bpm < 118 ? 'Moderada' : 'Rápida';
    return { ritmo, modo, and, span };
  }

  // ---------- técnicas ----------
  const TECH = [
    { id: 'longas', name: 'Notas longas', d: 'Acordes e baixos seguros durante o compasso. Calmo e espaçoso.' },
    { id: 'blocos', name: 'Acordes em bloco', d: 'O acorde inteiro em cada tempo, firme como um hino.' },
    { id: 'baixo', name: 'Baixo e acorde', d: 'Baixo no tempo forte e acorde nos fracos (marcha, valsa, polca).' },
    { id: 'arpejo', name: 'Arpejo', d: 'As notas do acorde uma a uma, em ondas de colcheias.' },
    { id: 'alberti', name: 'Baixo de Alberti', d: 'Grave-agudo-médio-agudo: o padrão clássico de Mozart.' },
    { id: 'oitavas', name: 'Oitavas partidas', d: 'Baixo a saltar entre a nota e a sua oitava; dá movimento.' },
    { id: 'sincopa', name: 'Síncopa', d: 'Acentos fora do tempo (3+3+2): mais ritmo, estilo pop.' },
    { id: 'arpejado', name: 'Acordes arpejados', d: 'Acordes tocados "em harpa", de baixo para cima, deixados a soar.' }
  ];
  // padrões por compasso: [início, duração, símbolo]; L = mão esquerda (solo), R/B = acompanhamento
  const P = {
    '4/4': {
      longas: { L: [[0, 8, 'R5']], R: [[0, 8, 'C']], B: [[0, 8, 'R']] },
      blocos: { L: [[0, 4, 'c'], [4, 4, 'c']], R: [[0, 2, 'C'], [2, 2, 'C'], [4, 2, 'C'], [6, 2, 'C']], B: [[0, 4, 'R'], [4, 4, '5']] },
      baixo: { L: [[0, 2, 'R'], [2, 2, 'c2'], [4, 2, '5'], [6, 2, 'c2']], R: [[2, 2, 'C'], [6, 2, 'C']], B: [[0, 2, 'R'], [4, 2, '5']] },
      arpejo: { L: [[0, 1, 'R'], [1, 1, '5'], [2, 1, '8'], [3, 1, '10'], [4, 1, '8'], [5, 1, '5'], [6, 1, 'R'], [7, 1, '5']], R: [[0, 1, 'C0'], [1, 1, 'C1'], [2, 1, 'C2'], [3, 1, 'C3'], [4, 1, 'C2'], [5, 1, 'C1'], [6, 1, 'C0'], [7, 1, 'C1']], B: [[0, 8, 'R']] },
      alberti: { L: [[0, 1, 'a0'], [1, 1, 'a2'], [2, 1, 'a1'], [3, 1, 'a2'], [4, 1, 'a0'], [5, 1, 'a2'], [6, 1, 'a1'], [7, 1, 'a2']], R: [[0, 1, 'C0'], [1, 1, 'C2'], [2, 1, 'C1'], [3, 1, 'C2'], [4, 1, 'C0'], [5, 1, 'C2'], [6, 1, 'C1'], [7, 1, 'C2']], B: [[0, 8, 'R']] },
      oitavas: { L: [[0, 1, 'R'], [1, 1, '8'], [2, 1, 'R'], [3, 1, '8'], [4, 1, 'R'], [5, 1, '8'], [6, 1, 'R'], [7, 1, '8']], R: [[0, 4, 'C'], [4, 4, 'C']], B: [[0, 1, 'R'], [1, 1, '8'], [2, 1, 'R'], [3, 1, '8'], [4, 1, 'R'], [5, 1, '8'], [6, 1, 'R'], [7, 1, '8']] },
      sincopa: { L: [[0, 3, 'R'], [3, 3, '5'], [6, 2, '8']], R: [[0, 3, 'C'], [3, 3, 'C'], [6, 2, 'C']], B: [[0, 6, 'R'], [6, 2, '5']] },
      arpejado: { L: [[0, 8, 'roll']], R: [[0, 8, 'Croll']], B: [[0, 8, 'R8']] }
    },
    '3/4': {
      longas: { L: [[0, 6, 'R5']], R: [[0, 6, 'C']], B: [[0, 6, 'R']] },
      blocos: { L: [[0, 6, 'c']], R: [[0, 2, 'C'], [2, 2, 'C'], [4, 2, 'C']], B: [[0, 6, 'R']] },
      baixo: { L: [[0, 2, 'R'], [2, 2, 'c2'], [4, 2, 'c2']], R: [[2, 2, 'C'], [4, 2, 'C']], B: [[0, 2, 'R']] },
      arpejo: { L: [[0, 1, 'R'], [1, 1, '5'], [2, 1, '8'], [3, 1, '10'], [4, 1, '8'], [5, 1, '5']], R: [[0, 1, 'C0'], [1, 1, 'C1'], [2, 1, 'C2'], [3, 1, 'C3'], [4, 1, 'C2'], [5, 1, 'C1']], B: [[0, 6, 'R']] },
      alberti: { L: [[0, 1, 'a0'], [1, 1, 'a2'], [2, 1, 'a1'], [3, 1, 'a2'], [4, 1, 'a1'], [5, 1, 'a2']], R: [[0, 1, 'C0'], [1, 1, 'C2'], [2, 1, 'C1'], [3, 1, 'C2'], [4, 1, 'C1'], [5, 1, 'C2']], B: [[0, 6, 'R']] },
      oitavas: { L: [[0, 1, 'R'], [1, 1, '8'], [2, 1, 'R'], [3, 1, '8'], [4, 1, 'R'], [5, 1, '8']], R: [[0, 6, 'C']], B: [[0, 1, 'R'], [1, 1, '8'], [2, 1, 'R'], [3, 1, '8'], [4, 1, 'R'], [5, 1, '8']] },
      sincopa: { L: [[0, 3, 'R'], [3, 3, '5']], R: [[0, 3, 'C'], [3, 3, 'C']], B: [[0, 3, 'R'], [3, 3, '5']] },
      arpejado: { L: [[0, 6, 'roll']], R: [[0, 6, 'Croll']], B: [[0, 6, 'R8']] }
    },
    '6/8': {
      longas: { L: [[0, 6, 'R5']], R: [[0, 6, 'C']], B: [[0, 6, 'R']] },
      blocos: { L: [[0, 3, 'c'], [3, 3, 'c']], R: [[0, 3, 'C'], [3, 3, 'C']], B: [[0, 6, 'R']] },
      baixo: { L: [[0, 2, 'R'], [2, 1, 'c2'], [3, 2, '5'], [5, 1, 'c2']], R: [[2, 1, 'C'], [5, 1, 'C']], B: [[0, 2, 'R'], [3, 2, '5']] },
      arpejo: { L: [[0, 1, 'R'], [1, 1, '5'], [2, 1, '8'], [3, 1, '10'], [4, 1, '8'], [5, 1, '5']], R: [[0, 1, 'C0'], [1, 1, 'C1'], [2, 1, 'C2'], [3, 1, 'C3'], [4, 1, 'C2'], [5, 1, 'C1']], B: [[0, 6, 'R']] },
      alberti: { L: [[0, 1, 'a0'], [1, 1, 'a2'], [2, 1, 'a1'], [3, 1, 'a0'], [4, 1, 'a2'], [5, 1, 'a1']], R: [[0, 1, 'C0'], [1, 1, 'C2'], [2, 1, 'C1'], [3, 1, 'C0'], [4, 1, 'C2'], [5, 1, 'C1']], B: [[0, 6, 'R']] },
      oitavas: { L: [[0, 1, 'R'], [1, 1, '8'], [2, 1, '5'], [3, 1, 'R'], [4, 1, '8'], [5, 1, '5']], R: [[0, 3, 'C'], [3, 3, 'C']], B: [[0, 1, 'R'], [1, 1, '8'], [2, 1, '5'], [3, 1, 'R'], [4, 1, '8'], [5, 1, '5']] },
      sincopa: { L: [[0, 2, 'R'], [2, 2, '5'], [4, 2, '8']], R: [[0, 2, 'C'], [2, 2, 'C'], [4, 2, 'C']], B: [[0, 4, 'R'], [4, 2, '5']] },
      arpejado: { L: [[0, 6, 'roll']], R: [[0, 6, 'Croll']], B: [[0, 6, 'R8']] }
    },
    '2/4': {
      longas: { L: [[0, 4, 'R5']], R: [[0, 4, 'C']], B: [[0, 4, 'R']] },
      blocos: { L: [[0, 2, 'c'], [2, 2, 'c']], R: [[0, 2, 'C'], [2, 2, 'C']], B: [[0, 4, 'R']] },
      baixo: { L: [[0, 1, 'R'], [1, 1, 'c2'], [2, 1, '5'], [3, 1, 'c2']], R: [[1, 1, 'C'], [3, 1, 'C']], B: [[0, 1, 'R'], [2, 1, '5']] },
      arpejo: { L: [[0, 1, 'R'], [1, 1, '5'], [2, 1, '8'], [3, 1, '5']], R: [[0, 1, 'C0'], [1, 1, 'C1'], [2, 1, 'C2'], [3, 1, 'C1']], B: [[0, 4, 'R']] },
      alberti: { L: [[0, 1, 'a0'], [1, 1, 'a2'], [2, 1, 'a1'], [3, 1, 'a2']], R: [[0, 1, 'C0'], [1, 1, 'C2'], [2, 1, 'C1'], [3, 1, 'C2']], B: [[0, 4, 'R']] },
      oitavas: { L: [[0, 1, 'R'], [1, 1, '8'], [2, 1, 'R'], [3, 1, '8']], R: [[0, 2, 'C'], [2, 2, 'C']], B: [[0, 1, 'R'], [1, 1, '8'], [2, 1, 'R'], [3, 1, '8']] },
      sincopa: { L: [[0, 3, 'R'], [3, 1, '5']], R: [[0, 1.5, 'C'], [1.5, 1.5, 'C'], [3, 1, 'C']], B: [[0, 3, 'R'], [3, 1, '5']] },
      arpejado: { L: [[0, 4, 'roll']], R: [[0, 4, 'Croll']], B: [[0, 4, 'R8']] }
    }
  };
  // versões fáceis: sem colcheias, no máximo duas notas, mas com o carácter de cada técnica
  const FACIL = {
    '4/4': { longas: [[0, 8, 'R']], blocos: [[0, 4, 'R5'], [4, 4, 'R5']], baixo: [[0, 2, 'R'], [2, 2, 'c2'], [4, 2, '5'], [6, 2, 'c2']], arpejo: [[0, 2, 'R'], [2, 2, '5'], [4, 2, '8'], [6, 2, '5']],
      alberti: [[0, 2, 'a0'], [2, 2, 'a2'], [4, 2, 'a1'], [6, 2, 'a2']], oitavas: [[0, 2, 'R'], [2, 2, '8'], [4, 2, 'R'], [6, 2, '8']], sincopa: [[0, 3, 'R'], [3, 3, '5'], [6, 2, '8']], arpejado: [[0, 8, 'roll2']] },
    '3/4': { longas: [[0, 6, 'R']], blocos: [[0, 6, 'R5']], baixo: [[0, 2, 'R'], [2, 2, 'c2'], [4, 2, 'c2']], arpejo: [[0, 2, 'R'], [2, 2, '5'], [4, 2, '8']],
      alberti: [[0, 2, 'a0'], [2, 2, 'a2'], [4, 2, 'a1']], oitavas: [[0, 2, 'R'], [2, 2, '8'], [4, 2, '8']], sincopa: [[0, 3, 'R'], [3, 3, '5']], arpejado: [[0, 6, 'roll2']] },
    '6/8': { longas: [[0, 6, 'R']], blocos: [[0, 3, 'R5'], [3, 3, 'R5']], baixo: [[0, 3, 'R'], [3, 3, 'c2']], arpejo: [[0, 2, 'R'], [2, 1, '5'], [3, 2, '8'], [5, 1, '5']],
      alberti: [[0, 2, 'a0'], [2, 1, 'a2'], [3, 2, 'a1'], [5, 1, 'a2']], oitavas: [[0, 3, 'R'], [3, 3, '8']], sincopa: [[0, 2, 'R'], [2, 2, '5'], [4, 2, '8']], arpejado: [[0, 6, 'roll2']] },
    '2/4': { longas: [[0, 4, 'R']], blocos: [[0, 4, 'R5']], baixo: [[0, 2, 'R'], [2, 2, 'c2']], arpejo: [[0, 2, 'R'], [2, 2, '5']],
      alberti: [[0, 2, 'a0'], [2, 2, 'a2']], oitavas: [[0, 2, 'R'], [2, 2, '8']], sincopa: [[0, 3, 'R'], [3, 1, '5']], arpejado: [[0, 4, 'roll2']] }
  };
  const patMeter = m => P[m] ? m : (meterOf(m).beat === 3 ? '6/8' : meterOf(m).len === 6 ? '3/4' : meterOf(m).len === 4 ? '2/4' : '4/4');
  const FAMILY = {
    calma: ['arpejo', 'longas', 'arpejado', 'alberti'], alegre: ['baixo', 'sincopa', 'oitavas', 'blocos'],
    solene: ['blocos', 'longas', 'oitavas', 'arpejo'], 'melancólica': ['arpejo', 'alberti', 'longas', 'arpejado'],
    'para dançar': ['baixo', 'oitavas', 'sincopa', 'blocos']
  };
  function familyOf(song) { const a = (song.tags && song.tags.amb) || []; for (const x of a) if (FAMILY[x]) return FAMILY[x]; return song.meter === '3/4' ? FAMILY['para dançar'] : FAMILY.calma; }

  // ---------- aleatório reprodutível ----------
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  // ---------- vozes ----------
  function threeTones(ch) {
    if (ch.sev != null) return [ch.r, mod(ch.r + ch.third, 12), mod(ch.r + ch.sev, 12)];
    return [ch.r, mod(ch.r + ch.third, 12), mod(ch.r + ch.fifth, 12)];
  }
  function tonesN(ch, n) {
    if (n >= 4 && ch.sev != null) return [ch.r, mod(ch.r + ch.third, 12), mod(ch.r + ch.fifth, 12), mod(ch.r + ch.sev, 12)];
    if (n >= 3) return threeTones(ch);
    return ch.sev != null ? [mod(ch.r + ch.third, 12), mod(ch.r + ch.sev, 12)] : [ch.r, mod(ch.r + ch.third, 12)];
  }
  function voicings(pcs, lo, hi, top) {
    const out = [];
    for (let b = lo; b <= hi; b++) {
      if (!pcs.includes(mod(b, 12))) continue;
      const v = [b];
      for (const pc of pcs) if (pc !== mod(b, 12)) v.push(b + mod(pc - b, 12));
      v.sort((x, y) => x - y);
      if (v[v.length - 1] - v[0] <= 10 && v[v.length - 1] <= top) out.push(v);
    }
    return out;
  }
  function voiceLead(cands, prev, r, jitter) {
    let best = null, bd = 1e9;
    const sc = cands.map(v => [v, v.reduce((a, x, k) => a + Math.abs(x - (prev[k] != null ? prev[k] : prev[prev.length - 1])), 0)]);
    sc.sort((a, b) => a[1] - b[1]);
    if (!sc.length) return prev;
    const ok = sc.filter(x => x[1] <= sc[0][1] + (jitter ? 3 : 0));
    const pick = ok[Math.floor((r ? r() : 0) * ok.length)] || sc[0];
    best = pick[0]; bd = pick[1]; void bd;
    return best;
  }
  function triadFingers(v) {
    if (v.length >= 4) return [1, 2, 3, 5];
    if (v.length === 2) return [1, v[1] - v[0] <= 4 ? 3 : 5];
    const a = v[1] - v[0], b = v[2] - v[1];
    if (b >= 5) return [1, 2, 5];
    if (b <= 2) return [1, 4, 5];
    if (a <= 2) return b >= 4 ? [1, 2, 5] : [1, 2, 4];
    return [1, 3, 5];
  }

  // ---------- dedilhação (programação dinâmica) ----------
  function cost(a, f, b, g) {
    const d = b - a, e = Math.abs(d);
    if (d === 0) return f === g ? 0 : 4;
    if (f === g) return 8 + e;
    const asc = d > 0, lo = asc ? f : g, hi = asc ? g : f;
    if (hi > lo) { const span = hi - lo, min = span, max = span * 2 + (lo === 1 ? 2 : 0); return (e < min ? (min - e) * 1.5 : e > max ? (e - max) * 2 : 0) + (e <= 2 ? (span - 1) * 1.2 : 0); }
    if ((asc && g === 1) || (!asc && f === 1)) { const other = asc ? f : g; return (e <= 2 ? 2 : e <= 4 ? 3 : 3 + (e - 4) * 2) + (other === 5 ? 6 : other === 4 ? 1 : 0); }
    return 30;
  }
  function rangeOk(lo, hi, i) { const span = hi - lo; return i >= span && i <= span * 2 + (lo === 1 ? 3 : 1); }
  const isBlack = p => [1, 3, 6, 8, 10].includes(mod(p, 12));
  function states(ps, black) {
    const n = ps.length, i = ps[n - 1] - ps[0], out = [];
    if (n === 1) for (let g = 1; g <= 5; g++) out.push({ b: g, g, f: [g], c: (g === 4 ? 0.4 : 0) + (black ? (g === 1 ? 2.5 : g === 5 ? 1.2 : 0) : 0) });
    else if (n === 2) { for (let b = 1; b <= 3; b++) for (let g = b + 1; g <= 5; g++) if (rangeOk(b, g, i)) out.push({ b, g, f: [b, g], c: (b === 1 ? 0 : 0.3) + (g === 4 ? 0.2 : 0) }); }
    else for (const f of [[1, 3, 5], [1, 2, 5], [1, 2, 4], [1, 4, 5]]) if (rangeOk(1, f[2], i) && rangeOk(f[1], f[2], ps[2] - ps[1])) out.push({ b: 1, g: f[2], f, c: f[1] === 3 ? 0 : 0.5 });
    if (!out.length) out.push({ b: 1, g: 5, f: n === 2 ? [1, 5] : [1, 3, 5], c: 3 });
    return out;
  }
  function fingerHand(evs, left) {
    const seq = evs.filter(e => e.ps && !e.cont).map(e => { const ps = (left ? e.ps.map(p => -p) : e.ps.slice()).sort((a, b) => a - b).slice(-3); return { e, ps, top: ps[ps.length - 1], d: e.d, black: e.ps.length === 1 && isBlack(e.ps[0]) }; });
    if (!seq.length) return 0;
    const S = seq.map(x => states(x.ps, x.black)), C = [S[0].map(x => x.c)], Pp = [S[0].map(() => 0)];
    const trans = (A, sa, B, sb) => {
      const ca = A.ps.length > 1, cb = B.ps.length > 1;
      const one = (a, f, b, g, both) => (both && f === g && a !== b) ? 1 + Math.abs(b - a) * 0.3 : (a === b && f !== g && A.d >= 3) ? 1 : cost(a, f, b, g);
      if (!ca && !cb) return one(A.top, sa.g, B.top, sb.g, false);
      return 0.7 * one(A.top, sa.g, B.top, sb.g, ca && cb) + 0.5 * one(A.ps[0], sa.b, B.ps[0], sb.b, ca && cb);
    };
    for (let k = 1; k < seq.length; k++) {
      const c = [], p = [];
      S[k].forEach(sb => { let best = 1e9, bi = 0; S[k - 1].forEach((sa, j) => { const v = C[k - 1][j] + trans(seq[k - 1], sa, seq[k], sb); if (v < best) { best = v; bi = j; } }); c.push(best + sb.c); p.push(bi); });
      C.push(c); Pp.push(p);
    }
    let j = 0; const L = C[C.length - 1]; L.forEach((v, x) => { if (v < L[j]) j = x; });
    const total = L[j];
    for (let k = seq.length - 1; k >= 0; k--) {
      const st = S[k][j], x = seq[k];
      // dedos alinhados com as alturas originais em ordem crescente
      const orig = x.e.ps.slice().sort((a, b) => a - b), f = {};
      x.ps.forEach((np, i) => { f[left ? -np : np] = st.f[i]; });
      x.e.f = orig.map(p => f[p] || null);
      j = Pp[k][j];
    }
    return total / seq.length;
  }

  // dedilhação por posições de cinco dedos (como nos métodos para principiantes)
  function letterIdx(p, K) { const [L, a] = spellPc(mod(p, 12), K), nat = p - a; return Math.floor(nat / 12) * 7 + LET.indexOf(L); }
  function positionFinger(evs, left, K) {
    const seq = evs.filter(e => e.ps && e.ps.length && !e.cont);
    if (!seq.length) return true;
    const L = seq.map(e => { const ls = e.ps.map(p => letterIdx(p, K)); return [Math.min(...ls), Math.max(...ls)]; });
    if (L.some(([lo, hi]) => hi - lo > 4)) return false;
    const fits = (i, b) => L[i][0] >= b && L[i][1] <= b + 4;
    let base = null, changes = 0;
    for (let i = 0; i < seq.length; i++) {
      let start = false;
      if (base == null || !fits(i, base)) {
        let best = null, bs = -1;
        for (let b = L[i][1] - 4; b <= L[i][0]; b++) {
          let n = 0, mn = 1e9; while (i + n < seq.length && fits(i + n, b)) { mn = Math.min(mn, L[i + n][0]); n++; }
          const sc = n * 10 - Math.abs(b - mn) * 0.5 - (base == null ? 0 : Math.abs(b - base)) * 0.1;
          if (sc > bs) { bs = sc; best = b; }
        }
        base = best; start = true; changes++;
      }
      const e = seq[i], orig = e.ps.slice().sort((x, y) => x - y);
      e.f = orig.map(p => { const k = letterIdx(p, K) - base; return left ? 5 - k : 1 + k; });
      e.posStart = start ? { base, left } : null;
    }
    return changes <= Math.max(2, seq.length * 0.3);
  }
  const LETPT = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
  function baseName(base, K) {
    const L = LET[mod(base, 7)], a = K.acc[L] || 0;
    return LETPT[L] + (a === 1 ? '♯' : a === -1 ? '♭' : '');
  }

  // ---------- arranjo ----------
  // opts: {mode:'solo'|'guitarra'|'acordes', tech:'auto'|id, level:'facil'|'intermedio'|'avancado', vary:'fixa'|'frase', seed, semis}
  function arrange(song0, opts) {
    const song = transposeSong(song0, opts.semis || 0), K = keyInfo(song.key), M = meterOf(song.meter), pm = patMeter(song.meter);
    const R = rng(hash(song.id) ^ (opts.seed || 0) * 2654435761);
    const fam = familyOf(song), base = opts.tech && opts.tech !== 'auto' ? opts.tech : fam[0];
    const level = opts.level || 'facil', mode = opts.mode || 'solo';
    // frases
    const nb = song.bars.length, phLen = nb - (song.pickup ? 1 : 0) <= 10 ? 2 : 4;
    const phraseOf = bi => Math.floor(Math.max(0, bi - (song.pickup ? 1 : 0)) / phLen);
    const nPh = phraseOf(nb - 1) + 1, techOfPh = [];
    for (let k = 0; k < nPh; k++) {
      if (opts.vary !== 'frase' || k === 0 || k === nPh - 1) techOfPh.push(base);
      else { const pool = fam.concat([base]).filter((x, i, a) => a.indexOf(x) === i); techOfPh.push(pool[Math.floor(R() * pool.length)]); }
    }
    // acordes analisados
    const CH = song.chords.map(c => Object.assign({ p: parseChord(c.c) }, c)).filter(c => c.p);
    const chordAt = t => CH.find(c => t >= c.s - 1e-9 && t < c.e - 1e-9);
    // regiões
    const bassLo = level === 'facil' ? 43 : 40;
    const rootOf = ch => bassLo + mod(ch.p.bass - bassLo, 12);
    let prevLow = [50, 55, 59], prevMid = [60, 64, 67];
    const maxN = Math.max(2, Math.min(4, +opts.maxN || 3));
    const lowChord = ch => (prevLow = voiceLead(voicings(tonesN(ch.p, Math.min(maxN, 3)), 47, 56, 64), prevLow, R, opts.vary === 'frase'));
    const midChord = ch => (prevMid = voiceLead(voicings(tonesN(ch.p, maxN), 55, 66, 76), prevMid, R, opts.vary === 'frase'));
    const resolve = (tok, ch, memo) => {
      const r = rootOf(ch), th = ch.p.third, fi = ch.p.fifth;
      switch (tok) {
        case 'R': return [r]; case '5': return [r + fi]; case '8': return [r + 12]; case '10': return [r + 12 + th];
        case 'R5': return [r, r + fi]; case 'R8': return [r, r + 12]; case 'roll': return maxN < 3 ? [r, r + fi] : [r, r + fi, r + 12]; case 'roll2': return [r, r + fi];
        case 'c': return memo.low || (memo.low = lowChord(ch));
        case 'c2': { const v = memo.low || (memo.low = lowChord(ch)); const w = v.filter(p => mod(p, 12) !== ch.p.r); return (w.length >= 2 ? w : v.slice(1)).slice(-2); }
        case 'a0': case 'a1': case 'a2': { const v = memo.low || (memo.low = lowChord(ch)), k = +tok[1]; return [v[k % v.length] + 12 * Math.floor(k / v.length)]; }
        case 'C': case 'Croll': return memo.mid || (memo.mid = midChord(ch));
        case 'C0': case 'C1': case 'C2': case 'C3': { const v = memo.mid || (memo.mid = midChord(ch)), k = +tok[1], L = Math.min(v.length, 3); return [v[k % L] + 12 * Math.floor(k / L)]; }
      }
      return [];
    };
    const BASS = new Set(['R', '5', '8', '10', 'R5', 'R8']);
    function lvlFilter(steps, hand) {
      if (level === 'facil') {
        const keep = steps.filter(s => mod(s[0], M.beat) === 0 || s === steps[0]);
        return keep.map((s, i) => {
          const nx = keep[i + 1]; let tok = s[2];
          if (hand === 'L') tok = ['c', 'c2', 'R5', 'R8', 'roll', 'a0', 'a1', 'a2'].includes(tok) ? (i === 0 ? 'R' : '5') : tok === '10' ? '8' : tok;
          return [s[0], (nx ? nx[0] : s[0] + s[1] + 99) - s[0], tok];
        });
      }
      if (level === 'intermedio' && hand === 'L') return steps.map(s => [s[0], s[1], s[2] === 'c' ? 'c2' : s[2] === 'roll' ? 'R8' : s[2]]);
      if (level === 'avancado' && hand === 'B') return steps.map(s => [s[0], s[1], s[2] === 'R' ? 'R8' : s[2]]);
      return steps;
    }
    // gerar uma mão a partir dos padrões
    function genHand(which) {
      const out = [];
      song.bars.forEach((bar, bi) => {
        const tech = techOfPh[phraseOf(bi)];
        let steps = P[pm][tech][which];
        if (which === 'L' && (mode === 'guitarra' || level === 'facil')) {
          const src = mode === 'guitarra' && level === 'avancado' ? steps : FACIL[pm][tech];
          const BMAP = { a0: 'R', a1: '5', a2: '8', c: 'R5', roll: 'R5', '10': '8' };
          steps = mode === 'guitarra' ? src.map(s => [s[0], s[1], s[2] === 'c2' ? null : (BMAP[s[2]] || s[2])]).filter(s => s[2]) : src;
          if (!steps.length) steps = FACIL[pm].longas;
        } else steps = lvlFilter(steps, which === 'B' ? 'B' : which);
        const off = bar.len < M.len && bi === 0 ? M.len - bar.len : 0; // anacruse: alinhar ao fim do compasso
        const segs = CH.filter(c => c.s < bar.s + bar.len - 1e-9 && c.e > bar.s + 1e-9);
        for (const sg of segs) {
          const s0 = Math.max(sg.s, bar.s) - bar.s + off, e0 = Math.min(sg.e, bar.s + bar.len) - bar.s + off;
          let st = steps.filter(s => s[0] >= s0 - 1e-9 && s[0] < e0 - 1e-9);
          const needHead = !st.length || st[0][0] > s0 + 1e-9;
          if (needHead && (which !== 'R' || (s0 > 0 && !st.length) || !st.length)) {
            if (which !== 'R' || s0 > 1e-9 || !st.length) st = [[s0, (st.length ? st[0][0] : e0) - s0, which === 'R' ? 'C' : 'R']].concat(st);
          }
          const memo = {};
          st.forEach((s, k) => {
            let tok = s[2];
            if (k === 0 && (which === 'L' || which === 'B') && (tok === '5' || tok === '8' || tok === '10')) tok = 'R';
            const nx = st[k + 1], end = Math.min(e0, nx ? nx[0] : e0, s[0] + s[1]);
            const ps = resolve(tok, sg, memo);
            if (!ps.length) return;
            out.push({ s: bar.s + s[0] - off, d: end - s[0], ps: ps.slice().sort((a, b) => a - b), roll: tok === 'roll' || tok === 'roll2' || tok === 'Croll', ch: sg.c });
          });
        }
      });
      return out;
    }
    // melodia (com harmonia conforme nível)
    function genMelody(lv) {
      const out = [];
      const segStarts = new Set(CH.map(c => c.s));
      song.notes.forEach((n, i) => {
        const ps = [n.p], ch = chordAt(n.s), barS = (song.bars.find(b => n.s >= b.s && n.s < b.s + b.len) || { s: 0 }).s;
        const off = song.pickup && barS === 0 ? M.len - song.bars[0].len : 0;
        if (ch && lv !== 'facil' && !(i > 0 && song.notes[i - 1].tie && song.notes[i - 1].p === n.p)) {
          const onBeat = mod(n.s - barS + off, M.beat) === 0, segStart = segStarts.has(n.s);
          const want = Math.min(maxN - 1, lv === 'intermedio' ? (segStart ? 1 : 0) : (onBeat ? (segStart && n.d >= M.beat ? 2 : 1) : 0));
          let top = n.p;
          for (let k = 0; k < want; k++) {
            let found = null;
            for (let p = top - 3; p >= Math.max(top - 9, 53); p--) if (ch.p.pcs.includes(mod(p, 12))) { found = p; break; }
            if (found == null || n.p - found > 12) break;
            ps.unshift(found); top = found;
          }
        }
        out.push({ s: n.s, d: n.d, ps, tie: n.tie, mel: true });
      });
      return out;
    }
    // preenchimentos: nota de passagem no baixo no fim de cada frase
    function fills(L) {
      if (opts.vary !== 'frase') return L;
      for (let bi = 0; bi < nb - 1; bi++) {
        if (phraseOf(bi) === phraseOf(bi + 1) || R() < 0.35) continue;
        const bar = song.bars[bi], end = bar.s + bar.len, last = end - M.beat, nxt = chordAt(end), cur = chordAt(last);
        if (!nxt || !cur) continue;
        const target = rootOf(nxt), from = rootOf(cur);
        if (target === from) continue;
        const cands = [target - 2, target + 2, target - 1, target + 1].filter(p => p >= 38 && p <= 60 && Math.abs(p - from) <= 7);
        if (!cands.length) continue;
        const p = cands[Math.floor(R() * Math.min(2, cands.length))];
        for (let k = L.length - 1; k >= 0; k--) { const e = L[k]; if (e.s >= last - 1e-9 && e.s < end) L.splice(k, 1); else if (e.s < last && e.s + e.d > last) e.d = last - e.s; }
        L.push({ s: last, d: M.beat, ps: [p], fill: true });
      }
      return L.sort((a, b) => a.s - b.s);
    }
    let RH, LH, MEL = null;
    // melodia sozinha: três níveis próprios
    function simpleMelody() {
      const g = M.beat === 3 ? 3 : 2, out = [], N = song.notes;
      const tiedFrom = n => { const i = N.indexOf(n); return i > 0 && N[i - 1].tie && N[i - 1].p === n.p; };
      song.bars.forEach((bar, bi) => {
        const off = bi === 0 && song.pickup ? M.len - bar.len : 0, end = bar.s + bar.len, start = out.length;
        let last = null;
        for (let a = bar.s + mod(-off, g); a < end - 1e-9; a += g) {
          const b = Math.min(a + g, end);
          let n = N.find(x => x.s <= a + 1e-9 && a < x.s + x.d - 1e-9), held = !!n && (n.s < a - 1e-9 || tiedFrom(n));
          if (!n) { n = N.find(x => x.s > a && x.s < b - 1e-9); held = false; }
          if (!n) { last = null; continue; }
          if (held && last && last.ps[0] === n.p) { last.d = b - last.s; continue; }
          if (held && !last && start > 0) { const pv = out[start - 1]; if (pv.ps[0] === n.p && Math.abs(pv.s + pv.d - a) < 1e-9) pv.tie = true; }
          last = { s: a, d: b - a, ps: [n.p], tie: false, mel: true }; out.push(last);
        }
        // anacruse mais curta do que um tempo: fica como está
        if (out.length === start) N.filter(x => x.s >= bar.s - 1e-9 && x.s < end - 1e-9).forEach(x => out.push({ s: x.s, d: Math.min(x.d, end - x.s), ps: [x.p], tie: false, mel: true }));
      });
      return out;
    }
    function bassPerBar() {
      const out = [];
      song.bars.forEach(bar => CH.forEach(c => {
        const s = Math.max(c.s, bar.s), e = Math.min(c.e, bar.s + bar.len);
        if (e - s > 1e-9) out.push({ s, d: e - s, ps: [48 + mod(c.p.bass - 48, 12)] });
      }));
      return out;
    }
    const melLevel = opts.melLevel || 'normal';
    if (mode === 'melodia') { RH = melLevel === 'simples' ? simpleMelody() : genMelody('facil'); LH = melLevel === 'maos' ? bassPerBar() : []; }
    else if (mode === 'acordes') { RH = genHand('R'); LH = fills(genHand('B')); MEL = genMelody('facil'); }
    else {
      const lv = mode === 'guitarra' ? (level === 'avancado' ? 'intermedio' : 'facil') : level;
      RH = genMelody(lv); LH = fills(genHand('L'));
      if (mode === 'solo' && level === 'avancado' && song.notes.length && Math.max(...song.notes.map(n => n.p)) < 72 && Math.min(...song.notes.map(n => n.p)) < 62) RH.forEach(e => e.ps = e.ps.map(p => p + 12));
    }
    // as mãos não se podem cruzar: a esquerda fica sempre abaixo da direita
    if (RH.length && LH.length) LH.forEach(e => {
      const over = RH.filter(r => r.s < e.s + e.d - 1e-9 && r.s + r.d > e.s + 1e-9);
      if (!over.length) return;
      const minR = Math.min(...over.map(r => Math.min(...r.ps)));
      while (Math.max(...e.ps) > minR - 3 && Math.min(...e.ps) - 12 >= 31) e.ps = e.ps.map(p => p - 12);
      if (Math.max(...e.ps) > minR - 3) { const keep = e.ps.filter(p => p <= minR - 3); if (keep.length) e.ps = keep; }
    });
    // continuar ligaduras: notas ligadas não levam dedo
    for (let i = 1; i < RH.length; i++) if (RH[i - 1].tie && RH[i - 1].ps[RH[i - 1].ps.length - 1] === RH[i].ps[RH[i].ps.length - 1]) RH[i].cont = true;
    const cR = fingerHand(RH, false), cL = fingerHand(LH, true);
    RH.concat(LH).forEach(e => { if (e.ps && e.ps.length >= 4) e.f = LH.includes(e) ? [5, 3, 2, 1] : [1, 2, 3, 5]; });
    let posR = false, posL = false;
    if (opts.fingStyle !== 'livre') {
      const snapR = RH.map(e => e.f), snapL = LH.map(e => e.f);
      posR = positionFinger(RH, false, K); if (!posR) RH.forEach((e, i) => { e.f = snapR[i]; e.posStart = null; });
      posL = positionFinger(LH, true, K); if (!posL) LH.forEach((e, i) => { e.f = snapL[i]; e.posStart = null; });
    }
    // dificuldade estimada
    const secs = song.len * 30 / song.bpm, nev = RH.length + LH.length;
    const maxCh = Math.max(1, ...RH.concat(LH).map(e => e.ps.length));
    const raw = { nps: nev / secs, cost: cR + cL, maxCh };
    const diff = Math.max(1, Math.min(5, Math.round(1 + Math.max(0, raw.nps - 2) * 0.5 + raw.cost * 0.12 + (maxCh - 1) * 0.6)));
    return { song, K, M, mode, level, melLevel, techs: techOfPh, base, RH, LH, MEL, diff, raw, phLen, posR, posL };
  }

  // ---------- ABC ----------
  const STD = [8, 6, 4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
  function splitDur(d) { const out = []; let r = d; while (r > 1e-6) { const s = STD.find(x => x <= r + 1e-6) || r; out.push(s); r -= s; } return out; }
  function durStr(d) {
    if (Math.abs(d - 1) < 1e-6) return '';
    if (Number.isInteger(d)) return String(d);
    const m = { 0.5: '/2', 0.25: '/4', 1.5: '3/2', 0.75: '3/4' }[d]; if (m) return m;
    return String(d);
  }
  function speller(K) {
    let st = {};
    return {
      reset() { st = {}; },
      name(p) {
        const [L, a] = spellPc(mod(p, 12), K), nat = p - a, oct = Math.floor(nat / 12) - 1;
        const s = oct >= 5 ? L.toLowerCase() + "'".repeat(oct - 5) : L + ','.repeat(Math.max(0, 4 - oct));
        const key = L + oct, cur = st[key] != null ? st[key] : (K.acc[L] || 0);
        let pre = '';
        if (a !== cur) { pre = a === 1 ? '^' : a === -1 ? '_' : a === 2 ? '^^' : a === -2 ? '__' : '='; st[key] = a; }
        return pre + s;
      }
    };
  }
  // fingering display: 'todos' | 'essencial' | 'nenhum'
  function markFingers(evs, left, how, pos) {
    let prev = null;
    evs.forEach(e => {
      e.showF = false;
      if (!e.f || e.cont || how === 'nenhum') { if (!e.cont) prev = e; return; }
      if (pos && how === 'essencial') { e.showF = !!e.posStart; prev = e; return; }
      if (how === 'todos' || !prev || !prev.f) e.showF = true;
      else if (e.ps.length > 1 || prev.ps.length > 1) e.showF = e.ps.join() !== prev.ps.join() || e.f.join() !== prev.f.join();
      else {
        const steps = Math.round((e.ps[0] - prev.ps[0]) * 7 / 12), exp = prev.f[0] + (left ? -steps : steps);
        e.showF = e.f[0] !== exp || e.s - (prev.s + prev.d) > 2;
      }
      prev = e;
    });
  }
  function toABC(A, perLine, fing, showChords) {
    if (showChords === undefined) showChords = true;
    const single = !A.LH.length;
    const { song, K, M } = A, sp = speller(K);
    markFingers(A.RH, false, fing || 'essencial', A.posR); markFingers(A.LH, true, fing || 'essencial', A.posL);
    const chordStarts = song.chords.map(c => [c.s, c.c]);
    const off0 = song.pickup ? M.len - song.bars[0].len : 0;
    function voice(evs, withChords, lineStarts) {
      // dividir eventos nos limites de compasso e de acordes
      const cuts = new Set(song.bars.map(b => b.s).concat([song.len]));
      if (withChords) chordStarts.forEach(c => cuts.add(c[0]));
      const cutArr = [...cuts].sort((a, b) => a - b);
      const parts = [];
      evs.forEach(e => {
        let s = e.s; const end = Math.min(e.s + e.d, song.len);
        let first = true;
        for (const c of cutArr.concat([end])) {
          if (c <= s + 1e-9) continue;
          const pe = Math.min(c, end);
          parts.push(Object.assign({}, e, { s, d: pe - s, tie: pe < end - 1e-9 ? true : e.tie, showF: first && e.showF, roll: first && e.roll, posStart: first ? e.posStart : null }));
          first = false; s = pe; if (s >= end - 1e-9) break;
        }
      });
      const bars = [];
      song.bars.forEach((bar, bi) => {
        sp.reset();
        const be = bar.s + bar.len, off = bi === 0 ? off0 : 0;
        let t = bar.s, txt = '', lastEnd = -1;
        const inBar = parts.filter(p => p.s >= bar.s - 1e-9 && p.s < be - 1e-9);
        const syms = withChords ? chordStarts.filter(c => c[0] >= bar.s - 1e-9 && c[0] < be - 1e-9) : [];
        const showSym = c => { const i = chordStarts.indexOf(c); return i <= 0 || chordStarts[i - 1][1] !== c[1] || (lineStarts && lineStarts.has(bi) && Math.abs(c[0] - bar.s) < 1e-9); };
        const items = [];
        // ocupar lacunas com pausas, separadas nos acordes
        let k = 0;
        while (t < be - 1e-9) {
          const p = inBar[k];
          if (p && Math.abs(p.s - t) < 1e-9) { items.push(p); t = p.s + p.d; k++; continue; }
          const nextStart = Math.min(p ? p.s : be, ...syms.map(c => c[0]).filter(x => x > t + 1e-9).concat([be]));
          items.push({ s: t, d: nextStart - t, rest: true }); t = nextStart;
        }
        let lastGrp = null, lastShort = false;
        items.forEach(it => {
          const ds = splitDur(it.d); let s = it.s;
          ds.forEach((d, di) => {
            const sym = syms.find(c => Math.abs(c[0] - s) < 1e-9);
            const pos = s - bar.s + off, grp = Math.floor(pos / M.grp + 1e-9);
            const short = d < 2 && !it.rest;
            const sep = txt && !(short && lastShort && grp === lastGrp && Math.abs(lastEnd - s) < 1e-9) ? ' ' : '';
            let tok = sym && showSym(sym) ? '"' + sym[1] + '"' : '';
            if (it.rest) tok += 'z' + durStr(d);
            else {
              const ps = it.ps.slice().sort((x, y) => x - y);
              const names = ps.map((p, j) => (it.showF && di === 0 && it.f && it.f[j] ? '!' + it.f[j] + '!' : '') + sp.name(p));
              if (it.posStart && di === 0 && fing !== 'nenhum') tok += '"_' + (it.posStart.left ? '5' : '1') + ' em ' + baseName(it.posStart.base, K) + '"';
              if (it.roll && di === 0 && ps.length > 1) tok += '!arpeggio!';
              tok += (names.length > 1 ? '[' + names.join('') + ']' : names[0]) + durStr(d) + ((di < ds.length - 1 || it.tie) ? '-' : '');
            }
            txt += sep + tok;
            lastShort = short; lastGrp = grp; lastEnd = s + d; s += d;
          });
        });
        bars.push(txt.trim());
      });
      return bars;
    }
    const nB = song.bars.length, pk0 = song.pickup ? 1 : 0, tot0 = nB - pk0, nl0 = Math.max(1, Math.ceil(tot0 / perLine)), lineStarts = new Set();
    for (let k = 0, i = 0; k < nl0; k++) { lineStarts.add(i); i += Math.floor(tot0 / nl0) + (k < tot0 % nl0 ? 1 : 0) + (k === 0 ? pk0 : 0); }
    const rh = voice(A.RH, showChords, lineStarts);
    const lh = voice(A.LH, false);
    const head = ['X:1', 'M:' + song.meter, 'L:1/8', '%%gchordfont Helvetica 15 bold', 'K:' + song.key].concat(single ? ['V:RH clef=treble'] : ['%%score {RH | LH}', 'V:RH clef=treble', 'V:LH clef=bass']);
    const n = rh.length, pk = song.pickup ? 1 : 0, total = n - pk, nl = Math.max(1, Math.ceil(total / perLine)), lines = [];
    let i = 0;
    for (let k = 0; k < nl; k++) {
      const cnt = Math.floor(total / nl) + (k < total % nl ? 1 : 0) + (k === 0 ? pk : 0), j = i + cnt, last = j === n;
      lines.push('[V:RH] ' + rh.slice(i, j).join(' | ') + (last ? ' |]' : ' |'));
      if (!single) lines.push('[V:LH] ' + lh.slice(i, j).join(' | ') + (last ? ' |]' : ' |'));
      i = j;
    }
    return head.concat(lines).join('\n');
  }

  // ---------- áudio ----------
  const STRUMS = {
    lento: { '4/4': [0, 4], '3/4': [0], '6/8': [0, 3], '2/4': [0] },
    medio: { '4/4': [0, 2, 4, 6], '3/4': [0, 2, 4], '6/8': [0, 2, 3, 5], '2/4': [0, 2] },
    vivo: { '4/4': [0, 2, 3, 5, 6, 7], '3/4': [0, 2, 3, 4, 5], '6/8': [0, 2, 3, 5], '2/4': [0, 1, 2, 3] }
  };
  const STRUM_TXT = {
    lento: { '4/4': '↓ (1) … ↓ (3) — deixa soar', '3/4': '↓ no 1, deixa soar', '6/8': '↓ no 1 e no 4, deixa soar', '2/4': '↓ no 1, deixa soar' },
    medio: { '4/4': '↓ ↓ ↓ ↓ (um por tempo)', '3/4': '↓ ↓ ↓ (acento no 1)', '6/8': '↓ – ↓↑ ↓ – ↓↑', '2/4': '↓ ↓' },
    vivo: { '4/4': '↓ – ↓↑ – ↑↓↑', '3/4': '↓ – ↓↑ ↓↑', '6/8': '↓ – ↓↑ ↓ – ↓↑ (saltitante)', '2/4': '↓↑ ↓↑' }
  };
  function strumStyle(song) {
    const a = (song.tags && song.tags.amb) || [];
    if (a.includes('alegre') || a.includes('para dançar')) return 'vivo';
    if (a.includes('solene')) return 'medio';
    return song.bpm >= 110 ? 'medio' : 'lento';
  }
  function guitarPlan(A) {
    const names0 = [...new Set(A.song.chords.map(c => c.c))], capo = capoFor(A.song.key, names0), shapesKey = transposeKey(A.song.key, -capo), K2 = keyInfo(shapesKey);
    const names = [...new Set(A.song.chords.map(c => c.c))];
    const list = names.map(n => { const sh = transposeChord(n, -capo, K2); return { name: n, shapeName: sh, shape: guitarShape(sh) }; }).filter(x => x.shape);
    const style = strumStyle(A.song), pm = patMeter(A.song.meter);
    return { capo, shapesKey, list, style, text: STRUM_TXT[style][pm] };
  }
  function audioEvents(A, withGuitar, withMelody) {
    const ev = [];
    A.RH.forEach(e => { if (e.cont) return; e.ps.forEach((p, k) => ev.push({ p, s: e.s, d: e.d, v: e.mel && k === e.ps.length - 1 ? 1 : 0.55, roll: e.roll ? k : 0 })); });
    // juntar notas ligadas na melodia
    const merged = [];
    for (const e of ev) { const prev = merged.find(x => x.p === e.p && Math.abs(x.s + x.d - e.s) < 1e-9 && x.tieOpen); if (prev) { prev.d += e.d; } else merged.push(e); }
    A.RH.forEach(e => { if (e.tie) merged.filter(x => x.s === e.s).forEach(x => x.tieOpen = true); });
    A.LH.forEach(e => e.ps.forEach((p, k) => merged.push({ p, s: e.s, d: e.d, v: 0.6, h: 1, roll: e.roll ? k : 0 })));
    if (A.MEL && withMelody) A.MEL.forEach(e => merged.push({ p: e.ps[e.ps.length - 1], s: e.s, d: e.d, v: 0.9, mel: 1 }));
    if (withGuitar) {
      const G = guitarPlan(A), pm = patMeter(A.song.meter), hits = STRUMS[G.style][pm], M = A.M;
      const map = {}; G.list.forEach(x => map[x.name] = shapePitches(x.shape, G.capo));
      A.song.bars.forEach((bar, bi) => {
        const off = bi === 0 && A.song.pickup ? M.len - bar.len : 0;
        hits.forEach((h, hi) => {
          const t = bar.s + h - off; if (t < bar.s - 1e-9) return;
          const ch = A.song.chords.find(c => t >= c.s - 1e-9 && t < c.e - 1e-9); if (!ch || !map[ch.c]) return;
          const up = G.style === 'vivo' && !Number.isInteger(h / M.beat) && hi > 0;
          const ps = up ? map[ch.c].slice().reverse().slice(0, 4) : map[ch.c];
          const d = (hits[hi + 1] != null ? hits[hi + 1] : M.len) - h;
          ps.forEach((p, k) => merged.push({ p, s: t, d, v: h === 0 ? 0.5 : 0.35, off: k * 0.012, g: 1 }));
        });
      });
    }
    return merged;
  }
  function wav(events, lenEighths, bpm) {
    events = events.filter(e => e.s * 30 / bpm < 3600);
    const spe = 30 / bpm, sr = 22050, n = Math.ceil((lenEighths * spe + 1.5) * sr), buf = new Float32Array(n);
    for (const e of events) {
      const f = 440 * Math.pow(2, (e.p - 69) / 12), w = 2 * Math.PI * f / sr, st = e.s * spe + (e.off || 0) + (e.roll || 0) * 0.05, d = e.d * spe;
      const s0 = Math.floor(st * sr), len = Math.min(n - s0, Math.floor((d + 0.35) * sr));
      if (s0 < 0 || len <= 0) continue;
      const amp = (e.cl ? 0.5 : e.g ? 0.3 : e.h ? 0.5 : 0.8) * e.v, decay = e.cl ? 40 : e.g ? 3 + f / 300 : 1.6 + f / 400;
      for (let k = 0; k < len; k++) {
        const t = k / sr; let env = (t < 0.004 ? t / 0.004 : 1) * Math.exp(-t * decay);
        if (t > d) env *= Math.exp(-(t - d) * 14);
        const x = e.g ? Math.sin(w * k) + 0.6 * Math.sin(2 * w * k) + 0.35 * Math.sin(3 * w * k) + 0.2 * Math.sin(5 * w * k)
          : Math.sin(w * k) + 0.45 * Math.sin(2 * w * k) + 0.18 * Math.sin(3 * w * k) + 0.08 * Math.sin(4 * w * k);
        buf[s0 + k] += amp * env * x;
      }
    }
    let peak = 0; for (let k = 0; k < n; k++) peak = Math.max(peak, Math.abs(buf[k]));
    const g = peak ? 0.85 / peak : 1, dv = new DataView(new ArrayBuffer(44 + n * 2));
    const str = (o, x) => { for (let j = 0; j < x.length; j++) dv.setUint8(o + j, x.charCodeAt(j)); };
    str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 2, true);
    for (let k = 0; k < n; k++) dv.setInt16(44 + k * 2, Math.max(-1, Math.min(1, buf[k] * g)) * 32767, true);
    return dv.buffer;
  }
  // formas de piano para o modo acordes
  function pianoShapes(A) {
    const out = {}, seen = {};
    A.RH.forEach(e => { if (!e.ch || e.ps.length < 2) return; const k = e.ch; seen[k] = seen[k] || {}; const j = e.ps.join(); seen[k][j] = (seen[k][j] || 0) + 1; if (!out[k] || seen[k][j] > seen[k][out[k].v.join()]) out[k] = { v: e.ps.slice(), f: e.f || triadFingers(e.ps) }; });
    return out;
  }

  // grelha de acordes (folha da guitarra)
  function chordGridSVG(A, perRow, width) {
    const song = A.song, n = perRow || 4, W = width || 700, cw = W / n, rh = 54, rows = Math.ceil(song.bars.length / n), H = rows * rh + 8;
    const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let g = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Acordes compasso a compasso" style="width:100%;height:auto">`;
    let prev = null;
    song.bars.forEach((b, i) => {
      const x = (i % n) * cw, y = Math.floor(i / n) * rh + 4;
      g += `<line x1="${x}" y1="${y + 6}" x2="${x}" y2="${y + rh - 6}" stroke="#18261f" stroke-width="1.5"/>`;
      if (i % n === n - 1 || i === song.bars.length - 1) g += `<line x1="${x + cw - 1}" y1="${y + 6}" x2="${x + cw - 1}" y2="${y + rh - 6}" stroke="#18261f" stroke-width="${i === song.bars.length - 1 ? 3 : 1.5}"/>`;
      g += `<text x="${x + 5}" y="${y + 16}" font-size="10" fill="#8a948e" font-family="Helvetica,Arial">${i + 1}</text>`;
      const cs = song.chords.filter(c => c.s >= b.s - 1e-9 && c.s < b.s + b.len - 1e-9);
      const txt = cs.length ? cs.map(c => c.c).join('   ') : (prev ? '%' : '');
      if (cs.length) prev = cs[cs.length - 1].c;
      g += `<text x="${x + 14}" y="${y + 38}" font-size="${cs.length > 1 ? 18 : 22}" font-weight="700" fill="#18261f" font-family="Helvetica,Arial">${e(txt)}</text>`;
    });
    return g + '</svg>';
  }

  // acorde no teclado na posição fundamental (para aprender o acorde)
  function chordKeys(name, maxN) {
    const c = parseChord(name); if (!c) return null;
    const pcs = tonesN(c, maxN || 4), b0 = 60 + pcs[0];
    const v = pcs.map(pc => b0 + mod(pc - pcs[0], 12));
    const f = v.length === 4 ? [1, 2, 3, 5] : v.length === 3 ? [1, 3, 5] : [1, v[1] - v[0] <= 4 ? 3 : v[1] - v[0] <= 7 ? 4 : 5];
    return { v, f };
  }

  const api = { chordKeys, chordGridSVG, keyInfo, spellPc, parseChord, chordName, transposeChord, transposeKey, keyName, guitarShape, guitarDiagram, keysDiagram, capoFor,
    fromCompact, transposeSong, autoTags, TECH, FAMILY, familyOf, arrange, toABC, audioEvents, wav, guitarPlan, pianoShapes, meterOf, parseBar, METERS, MAJ_BY_PC, MIN_BY_PC, mod };
  if (typeof module !== 'undefined') module.exports = api; else root.ENGINE = api;
})(this);
