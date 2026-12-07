/* Importadores: ABC, MusicXML (.xml/.musicxml/.mxl), MIDI -> folha base. Inferência de acordes. */
(function (root) {
  'use strict';
  const E = root.ENGINE || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const mod = (a, n) => ((a % n) + n) % n;
  const PCN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const q16 = x => Math.round(x * 2) / 2; // grelha de semicolcheia (0,5 colcheia)

  // ---------- montar folha base a partir de notas e compassos ----------
  function build({ title, origin, meter, key, bpm, notes, chords, barLen, pickupLen, allNotes }) {
    const M = E.meterOf(meter), len0 = barLen || M.len;
    // quantizar notas e cortar sobreposições (melodia monofónica)
    let ns = notes.filter(n => n.d > 0).map(n => ({ p: n.p, s: q16(n.s), d: Math.max(0.5, q16(n.d)), tie: !!n.tie })).sort((a, b) => a.s - b.s || b.p - a.p);
    const mono = [];
    for (const n of ns) { const last = mono[mono.length - 1]; if (last && n.s < last.s + 1e-9) continue; if (last && last.s + last.d > n.s) last.d = n.s - last.s; mono.push(n); }
    ns = mono.filter(n => n.d > 0);
    const first = ns.length ? ns[0].s : 0;
    const pk0 = pickupLen && pickupLen < len0 ? pickupLen : 0;
    const shift = pk0 ? 0 : Math.floor(first / len0 + 1e-9) * len0; ns.forEach(n => n.s -= shift);
    const end = ns.length ? Math.max(...ns.map(n => n.s + n.d)) : len0;
    const pk = pickupLen && pickupLen < len0 ? pickupLen : 0;
    const bars = []; let t = 0;
    if (pk) { bars.push({ s: 0, len: pk }); t = pk; }
    while (t < end - 1e-9) { const L = Math.min(len0, Math.max(len0, 0)); bars.push({ s: t, len: L }); t += L; }
    // dividir notas nos limites de compasso (ligaduras)
    const out = [];
    ns.forEach(n => {
      let s = n.s; const e = n.s + n.d;
      while (s < e - 1e-9) { const b = bars.find(b => s >= b.s - 1e-9 && s < b.s + b.len - 1e-9) || bars[bars.length - 1]; const pe = Math.min(e, b.s + b.len); out.push({ p: n.p, s, d: pe - s, tie: pe < e - 1e-9 ? true : n.tie }); s = pe; }
    });
    let ch = (chords || []).map(c => ({ c: c.c, s: q16(c.s - shift), e: q16(c.e - shift) })).filter(c => c.e > c.s);
    const total = bars.length ? bars[bars.length - 1].s + bars[bars.length - 1].len : 0;
    ch = ch.filter(c => c.s < total).map(c => Object.assign(c, { e: Math.min(c.e, total) }));
    const song = { id: 'imp-' + Date.now().toString(36), t: title || 'Sem título', o: origin || 'Importada', meter, key, bpm: bpm || 96, tags: { oc: [], amb: [], or: [] }, bars, notes: out, chords: ch, len: total, pickup: !!pk, src: 'importada' };
    if (!song.chords.length) song.chords = inferChords(song, allNotes ? allNotes.map(n => ({ p: n.p, s: n.s - shift, d: n.d })) : null);
    return song;
  }

  // ---------- inferência de acordes ----------
  function inferChords(song, allNotes) {
    const K = E.keyInfo(song.key), M = E.meterOf(song.meter), src = allNotes || song.notes;
    const win = M.len === 8 ? 4 : M.len; // meio compasso em 4/4, compasso inteiro nos outros
    const scalePcs = Object.keys(K.scale).map(Number);
    const cands = [];
    for (let r = 0; r < 12; r++) for (const q of ['', 'm', '7']) {
      const name = E.chordName(r, q, K), c = E.parseChord(name);
      const dia = c.pcs.every(pc => scalePcs.includes(pc)) || (q === '7' && mod(r - K.tonic, 12) === 7) || (q === '' && K.minor && mod(r - K.tonic, 12) === 7);
      cands.push({ name, c, pen: dia ? 0 : 1.2, q });
    }
    const out = [];
    let prev = null;
    song.bars.forEach(b => {
      for (let w0 = b.s; w0 < b.s + b.len - 1e-9; w0 += Math.min(win, b.len)) {
        const w1 = Math.min(b.s + b.len, w0 + win), wt = new Array(12).fill(0); let low = null, lowP = 999;
        src.forEach(n => { const a = Math.max(n.s, w0), z = Math.min(n.s + n.d, w1); if (z > a) { wt[mod(n.p, 12)] += (z - a) * (Math.abs(n.s - w0) < 1e-9 ? 1.5 : 1); if (n.p < lowP) { lowP = n.p; low = mod(n.p, 12); } } });
        const tot = wt.reduce((a, x) => a + x, 0);
        if (!tot) { if (prev) out[out.length - 1].e = w1; continue; }
        let best = null, bs = -1e9;
        cands.forEach(cd => {
          let sc = 0; for (let pc = 0; pc < 12; pc++) sc += cd.c.pcs.includes(pc) ? wt[pc] : -0.6 * wt[pc];
          sc = sc / tot - cd.pen * 0.25 - (cd.q === '7' ? 0.08 : 0) + (allNotes && low === cd.c.r ? 0.15 : 0) + (prev && prev === cd.name ? 0.12 : 0) + (cd.c.r === K.tonic ? 0.03 : 0);
          if (sc > bs) { bs = sc; best = cd.name; }
        });
        if (prev === best && out.length && Math.abs(out[out.length - 1].e - w0) < 1e-9 && out[out.length - 1].s >= b.s - 1e-9) out[out.length - 1].e = w1;
        else out.push({ c: best, s: w0, e: w1 });
        prev = best;
      }
    });
    return out;
  }
  // tom pela correlação de Krumhansl
  function guessKey(notes) {
    const maj = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], min = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
    const h = new Array(12).fill(0); notes.forEach(n => h[mod(n.p, 12)] += n.d);
    let best = 'C', bs = -1e9;
    for (let r = 0; r < 12; r++) for (const [prof, mi] of [[maj, false], [min, true]]) {
      let s = 0; for (let i = 0; i < 12; i++) s += prof[i] * h[mod(r + i, 12)];
      if (s > bs) { bs = s; best = E.keyName(r, mi); }
    }
    return best;
  }

  // ---------- ABC ----------
  function abcKey(k) {
    const m = /^\s*([A-G])([#b]?)\s*([A-Za-z]*)/.exec(k || 'C'); if (!m) return { key: 'C', acc: {} };
    const tonic = mod(PCN[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), 12), mode = (m[3] || '').toLowerCase().slice(0, 3);
    const off = { '': 0, maj: 0, ion: 0, m: 9, min: 9, aeo: 9, dor: 2, phr: 4, lyd: 5, mix: 7, loc: 11 }[mode] ?? 0;
    const key = (mode === 'm' || mode === 'min' || mode === 'aeo') ? E.keyName(tonic, true) : E.keyName(mod(tonic - off, 12), false);
    return { key, info: E.keyInfo(key) };
  }
  function fromABC(text) {
    const tunes = text.split(/\n(?=X:)/); const tune = tunes.find(t => /K:/.test(t)) || text;
    const lines = tune.split(/\r?\n/);
    let title = '', meter = '4/4', Lnum = 1, Lden = 8, keyStr = 'C', bpm = 0, body = [], inBody = false, voiceSeen = null, skipVoice = false;
    for (const ln of lines) {
      const f = /^([A-Za-z]):\s*(.*)$/.exec(ln);
      if (f && (!inBody || 'KLMQV'.includes(f[1]))) {
        const [, k, v] = f;
        if (k === 'T' && !title) title = v.trim();
        else if (k === 'M') meter = v.trim() === 'C' ? '4/4' : v.trim() === 'C|' ? '2/2' : v.trim();
        else if (k === 'L') { const m = /(\d+)\/(\d+)/.exec(v); if (m) { Lnum = +m[1]; Lden = +m[2]; } }
        else if (k === 'Q') { const m = /(\d+)\s*$/.exec(v); if (m) bpm = +m[1]; }
        else if (k === 'K') { if (!inBody) keyStr = v.trim(); inBody = true; }
        else if (k === 'V') { const id = v.trim().split(/\s+/)[0]; if (voiceSeen == null) voiceSeen = id; skipVoice = id !== voiceSeen; }
        continue;
      }
      if (inBody && !/^%/.test(ln) && !/^w:/i.test(ln) && !skipVoice) body.push(ln.replace(/%.*$/, ''));
    }
    const KK = abcKey(keyStr), K = KK.info, unit = (Lnum / Lden) * 8;
    const src = body.join(' ').replace(/\[V:[^\]]*\]/g, ' ').replace(/\[[KLMQ]:[^\]]*\]/g, ' ').replace(/![^!]*!/g, '').replace(/\{[^}]*\}/g, '').replace(/\[\d/g, '');
    const notes = [], chords = [], barStarts = [0];
    let t = 0, i = 0, barAcc = {}, pendingChord = null, broken = null, tuplet = 0, tupMul = 1, lastNote = null, inChord = false, chordBuf = [];
    const re = /\s*("([^"]*)"|\||:|\]|\[|\(\d|[<>]+|-|([_^=]*)([A-Ga-g])([,']*)(\d*)(\/*\d*)|([zx])(\d*)(\/*\d*)|[()~.HLMOPSTuv])/y;
    const len = (n, s) => { let d = n ? +n : 1; if (s) { const sl = (s.match(/\//g) || []).length, dd = s.replace(/\//g, ''); d /= dd ? +dd : Math.pow(2, sl); } return d * unit; };
    while (i < src.length) {
      re.lastIndex = i; const m = re.exec(src);
      if (!m) { i++; continue; }
      i = re.lastIndex;
      const tok = m[1];
      if (m[2] != null) { const nm = m[2].replace(/[()]/g, ''); if (E.parseChord(nm) && /^[A-G]/.test(nm)) pendingChord = nm; continue; }
      if (tok === '[') { if (src[i] !== '|' && src[i] !== ':') { inChord = true; chordBuf = []; } continue; }
      if (tok === ']' && inChord) {
        inChord = false; if (!chordBuf.length) continue;
        const top = chordBuf.reduce((a, n) => n.p > a.p ? n : a), d = chordBuf[0].d;
        if (pendingChord) { if (chords.length) chords[chords.length - 1].e = t; chords.push({ c: pendingChord, s: t, e: t + 1e6 }); pendingChord = null; }
        const n = { p: top.p, s: t, d, tie: false }; notes.push(n); lastNote = n; t += d; continue;
      }
      if (tok === '|' || tok === ':' || tok === ']') { if (tok === '|' && t > barStarts[barStarts.length - 1] + 1e-9) barStarts.push(t); barAcc = {}; continue; }
      if (/^\(\d/.test(tok)) { tuplet = +tok[1]; tupMul = tuplet === 3 ? 2 / 3 : tuplet === 2 ? 3 / 2 : (tuplet - 1) / tuplet; continue; }
      if (/^[<>]+$/.test(tok)) { broken = tok; continue; }
      if (tok === '-') { if (lastNote) lastNote.tie = true; continue; }
      let d, p = null;
      if (m[4]) {
        const up = m[4].toUpperCase(); let oct = m[4] === up ? 0 : 12; for (const c of m[5]) oct += c === ',' ? -12 : 12;
        const k = up + oct; let a;
        if (m[3]) { a = (m[3].match(/\^/g) || []).length - (m[3].match(/_/g) || []).length; barAcc[k] = a; } else a = barAcc[k] ?? (K.acc[up] || 0);
        p = 60 + PCN[up] + oct + a; d = len(m[6], m[7]);
      } else if (m[8]) d = len(m[9], m[10]);
      else continue;
      if (inChord) { if (p != null) chordBuf.push({ p, d }); continue; }
      if (tuplet > 0) { d *= tupMul; tuplet--; }
      if (broken && lastNote) { const f = broken[0] === '>' ? 0.5 : -0.5, x = lastNote.d * (broken.length === 1 ? 0.5 : 0.75); if (f > 0) { lastNote.d += x / 1; d -= x / 1; } else { lastNote.d -= x; d += x; } t = lastNote.s + lastNote.d; broken = null; }
      if (pendingChord) { if (chords.length) chords[chords.length - 1].e = t; chords.push({ c: pendingChord, s: t, e: t + 1e6 }); pendingChord = null; }
      const n = { p, s: t, d, tie: false };
      if (p != null) { if (lastNote && lastNote.tie && lastNote.p === p) { lastNote.d += d; lastNote.tie = false; t += d; continue; } notes.push(n); lastNote = n; } else lastNote = null;
      t += d;
    }
    if (chords.length) chords[chords.length - 1].e = t;
    const M = E.meterOf(meter), pk = barStarts.length > 1 && barStarts[1] < M.len - 1e-9 ? barStarts[1] : 0;
    return build({ title, origin: 'Importada de ABC', meter: E.METERS[meter] ? meter : '4/4', key: KK.key, bpm, notes, chords, pickupLen: pk });
  }

  // ---------- MusicXML ----------
  const KIND = { major: '', minor: 'm', dominant: '7', 'major-seventh': 'maj7', 'minor-seventh': 'm7', diminished: 'dim', 'diminished-seventh': 'dim7', augmented: 'aug', 'suspended-fourth': 'sus4', 'suspended-second': 'sus2', 'major-sixth': '6', 'minor-sixth': 'm6', 'dominant-ninth': '9', 'half-diminished': 'm7', 'minor-major': 'm', power: '' };
  function fromMusicXML(xmlText) {
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('O ficheiro MusicXML não pôde ser lido.');
    const title = (doc.querySelector('work-title') || doc.querySelector('movement-title') || {}).textContent || '';
    const parts = [...doc.querySelectorAll('part')]; if (!parts.length) throw new Error('Sem partes no ficheiro.');
    let divisions = 1, fifths = 0, mode = 'major', meter = '4/4', bpm = 0, barLen = null, pickupLen = 0;
    const all = [], chords = [];
    const melodyByPart = [];
    let lastStart = 0;
    parts.forEach((part, pi) => {
      let t = 0, measureIdx = 0; const mel = [];
      [...part.querySelectorAll(':scope > measure')].forEach(meas => {
        const mStart = t; let pos = t, maxPos = t;
        [...meas.children].forEach(el => {
          const tag = el.tagName;
          if (tag === 'attributes') {
            const dv = el.querySelector('divisions'); if (dv) divisions = +dv.textContent;
            const fi = el.querySelector('key fifths'); if (fi && pi === 0) { fifths = +fi.textContent; const mo = el.querySelector('key mode'); mode = mo ? mo.textContent : 'major'; }
            const be = el.querySelector('time beats'), bt = el.querySelector('time beat-type');
            if (be && bt && pi === 0) { meter = be.textContent + '/' + bt.textContent; barLen = +be.textContent * 8 / +bt.textContent; }
          } else if (tag === 'direction') {
            const snd = el.querySelector('sound[tempo]'); if (snd && !bpm) bpm = Math.round(+snd.getAttribute('tempo'));
          } else if (tag === 'harmony') {
            const rs = el.querySelector('root-step'); if (!rs) return;
            const ra = +((el.querySelector('root-alter') || {}).textContent || 0), kind = (el.querySelector('kind') || {}).textContent || 'major';
            const off = +((el.querySelector('offset') || {}).textContent || 0) / divisions * 2;
            const K = E.keyInfo(keyFrom(fifths, mode)), r = mod(PCN[rs.textContent.trim()] + ra, 12);
            const bs = el.querySelector('bass-step'); let bassPc = null; if (bs) bassPc = mod(PCN[bs.textContent.trim()] + +((el.querySelector('bass-alter') || {}).textContent || 0), 12);
            chords.push({ c: E.chordName(r, KIND[kind] != null ? KIND[kind] : '', K, bassPc), s: pos + off, e: 1e9 });
          } else if (tag === 'backup') { pos -= +el.querySelector('duration').textContent / divisions * 2; }
          else if (tag === 'forward') { pos += +el.querySelector('duration').textContent / divisions * 2; maxPos = Math.max(maxPos, pos); }
          else if (tag === 'note') {
            if (el.querySelector('grace')) return;
            const isChord = !!el.querySelector('chord'), dur = +((el.querySelector('duration') || {}).textContent || 0) / divisions * 2;
            const pitch = el.querySelector('pitch');
            const voice = +((el.querySelector('voice') || {}).textContent || 1), staff = +((el.querySelector('staff') || {}).textContent || 1);
            if (pitch) {
              const st = pitch.querySelector('step').textContent, al = +((pitch.querySelector('alter') || {}).textContent || 0), oc = +pitch.querySelector('octave').textContent;
              const p = 12 * (oc + 1) + PCN[st] + Math.round(al);
              const tieStart = [...el.querySelectorAll('tie')].some(x => x.getAttribute('type') === 'start');
              const n = { p, s: isChord ? lastStart : pos, d: dur, tie: tieStart, voice, staff };
              all.push(n);
              if (staff === 1 && voice === (part.__melVoice || voice)) { part.__melVoice = voice; mel.push(n); }
            }
            if (!isChord) { lastStart = pos; pos += dur; maxPos = Math.max(maxPos, pos); }
          }
        });
        if (measureIdx === 0 && barLen && maxPos - mStart < barLen - 1e-9 && meas.getAttribute('implicit') === 'yes') pickupLen = maxPos - mStart;
        else if (measureIdx === 0 && barLen && maxPos - mStart < barLen - 1e-9 && maxPos > mStart) pickupLen = maxPos - mStart;
        t = Math.max(maxPos, mStart + (measureIdx === 0 && pickupLen ? pickupLen : (barLen || maxPos - mStart)));
        measureIdx++;
      });
      melodyByPart.push(mel);
    });
    // melodia: parte com notas mais agudas em média (normalmente a primeira)
    const cand = melodyByPart.map((m, i) => ({ i, m, avg: m.length ? m.reduce((a, n) => a + n.p, 0) / m.length : -1 })).filter(x => x.m.length);
    if (!cand.length) throw new Error('Não encontrei notas.');
    const melPart = cand.sort((a, b) => (b.i === 0 ? 1 : 0) - (a.i === 0 ? 1 : 0) || b.avg - a.avg)[0].m;
    // linha do topo (a nota mais aguda em cada início)
    const byStart = {}; melPart.forEach(n => { const k = n.s.toFixed(3); if (!byStart[k] || byStart[k].p < n.p) byStart[k] = n; });
    const notes = Object.values(byStart).sort((a, b) => a.s - b.s);
    // ligaduras
    const merged = []; notes.forEach(n => { const l = merged[merged.length - 1]; if (l && l.tie && l.p === n.p && Math.abs(l.s + l.d - n.s) < 1e-6) { l.d += n.d; l.tie = n.tie; } else merged.push(Object.assign({}, n)); });
    chords.sort((a, b) => a.s - b.s); chords.forEach((c, i) => c.e = chords[i + 1] ? chords[i + 1].s : c.s + (barLen || 8));
    const keyName = keyFrom(fifths, mode);
    return build({ title, origin: 'Importada de MusicXML', meter: E.METERS[meter] ? meter : '4/4', key: keyName, bpm, notes: merged, chords, barLen: barLen || 8, pickupLen, allNotes: all });
  }
  function keyFrom(fifths, mode) {
    const majPc = mod(fifths * 7, 12);
    return mode === 'minor' ? E.keyName(mod(majPc + 9, 12), true) : E.keyName(majPc, false);
  }

  // ---------- MIDI ----------
  function fromMIDI(buf) {
    const b = new Uint8Array(buf); let o = 0;
    const u32 = () => (b[o++] << 24 | b[o++] << 16 | b[o++] << 8 | b[o++]) >>> 0, u16 = () => b[o++] << 8 | b[o++];
    const vlq = () => { let v = 0, c; do { c = b[o++]; v = (v << 7) | (c & 0x7f); } while (c & 0x80); return v; };
    if (String.fromCharCode(...b.slice(0, 4)) !== 'MThd') throw new Error('Não é um ficheiro MIDI.');
    o = 8; u16(); const ntr = u16(), ppq = u16(); o = 14;
    let meter = '4/4', bpm = 0, keyName = null; const notes = [];
    for (let tr = 0; tr < ntr && o < b.length; tr++) {
      if (String.fromCharCode(...b.slice(o, o + 4)) !== 'MTrk') break;
      o += 4; const len = u32(), end = o + len; let t = 0, rs = 0; const on = {};
      while (o < end) {
        t += vlq(); let st = b[o];
        if (st & 0x80) o++; else st = rs;
        if (st === 0xff) { const ty = b[o++], l = vlq(), d = b.slice(o, o + l); o += l;
          if (ty === 0x51 && !bpm) bpm = Math.round(60000000 / (d[0] << 16 | d[1] << 8 | d[2]));
          if (ty === 0x58 && t === 0) meter = d[0] + '/' + Math.pow(2, d[1]);
          if (ty === 0x59 && t === 0) { const sf = d[0] > 127 ? d[0] - 256 : d[0]; keyName = keyFrom(sf, d[1] ? 'minor' : 'major'); }
          continue; }
        if (st === 0xf0 || st === 0xf7) { o += vlq(); continue; }
        rs = st; const ty = st & 0xf0, ch = st & 0x0f;
        if (ty === 0x90 || ty === 0x80) { const n = b[o++], v = b[o++]; const k = ch + ':' + n;
          if (ty === 0x90 && v > 0) on[k] = t; else if (on[k] != null) { if (ch !== 9) notes.push({ p: n, s: on[k] / ppq * 2, d: (t - on[k]) / ppq * 2, tr }); delete on[k]; } }
        else if (ty === 0xc0 || ty === 0xd0) o += 1; else o += 2;
      }
      o = end;
    }
    if (!notes.length) throw new Error('O ficheiro MIDI não tem notas.');
    // melodia pelo contorno superior
    const starts = [...new Set(notes.map(n => q16(n.s)))].sort((a, b) => a - b), mel = [];
    starts.forEach((s, i) => { const at = notes.filter(n => Math.abs(q16(n.s) - s) < 1e-9); const top = at.reduce((a, n) => n.p > a.p ? n : a); const nx = starts[i + 1]; mel.push({ p: top.p, s, d: Math.min(q16(top.d), nx != null ? nx - s : 1e9) }); });
    const key = keyName || guessKey(mel);
    return build({ title: '', origin: 'Importada de MIDI', meter: E.METERS[meter] ? meter : '4/4', key, bpm, notes: mel, chords: [], allNotes: notes });
  }

  // ---------- texto de acordes (editar) ----------
  function chordsToText(song) {
    return song.bars.map(b => { const cs = song.chords.filter(c => c.s >= b.s - 1e-9 && c.s < b.s + b.len - 1e-9).map(c => c.c); return cs.length ? cs.join(' ') : '.'; }).join(' | ');
  }
  function chordsFromText(song, text) {
    const bars = text.split('|').map(x => x.trim()); const out = [];
    song.bars.forEach((b, i) => {
      const names = (bars[i] || '.').split(/\s+/).filter(Boolean);
      if (names.length === 1 && names[0] === '.') { if (out.length) out[out.length - 1].e = b.s + b.len; return; }
      const w = b.len / names.length;
      names.forEach((n, k) => { if (n === '.') { if (out.length) out[out.length - 1].e = b.s + (k + 1) * w; return; } if (E.parseChord(n)) out.push({ c: n, s: b.s + k * w, e: b.s + (k + 1) * w }); });
    });
    return out;
  }

  // canção só com acordes (sem melodia)
  function fromChords({ title, meter, key, bpm, text }) {
    const M = E.meterOf(meter), groups = String(text || '').split('|').map(x => x.trim()).filter((x, i, a) => x || i < a.length - 1);
    const n = Math.max(1, groups.filter(Boolean).length ? groups.length : 0);
    if (!groups.some(g => g && g !== '.')) throw new Error('escreve pelo menos um acorde');
    const bars = []; for (let i = 0; i < n; i++) bars.push({ s: i * M.len, len: M.len });
    const song = { id: 'imp-' + Date.now().toString(36), t: title || 'Sem título', o: 'Só acordes', meter, key, bpm: bpm || 96, tags: { oc: [], amb: [], or: [] }, bars, notes: [], chords: [], len: n * M.len, pickup: false, src: 'importada' };
    song.chords = chordsFromText(song, groups.join(' | '));
    if (!song.chords.length) throw new Error('não reconheci os acordes (usa nomes como C, Am, G7, F#m, Bb)');
    return song;
  }

  const api = { fromChords, fromABC, fromMusicXML, fromMIDI, inferChords, guessKey, chordsToText, chordsFromText, build };
  if (typeof module !== 'undefined') module.exports = api; else root.IMPORT = api;
})(this);
