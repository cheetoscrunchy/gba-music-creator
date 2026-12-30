'use strict';
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ===== Datos musicales =====
const CHANNELS = [
  { name: 'Melodía', full: 'Melodía (onda cuadrada 1)', lo: 36, hi: 95, center: 72 },
  { name: 'Armonía', full: 'Armonía (onda cuadrada 2)', lo: 36, hi: 95, center: 64 },
  { name: 'Bajo', full: 'Bajo (onda programable)', lo: 24, hi: 83, center: 45 },
  { name: 'Ritmo', full: 'Ritmo (ruido)', lo: 0, hi: Synth.DRUMS.length - 1 },
];
const SCALES = [
  { name: 'Mayor', steps: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'Menor', steps: [0, 2, 3, 5, 7, 8, 10], minor: true },
  { name: 'Menor armónica', steps: [0, 2, 3, 5, 7, 8, 11], minor: true },
  { name: 'Dórica', steps: [0, 2, 3, 5, 7, 9, 10], minor: true },
  { name: 'Mixolidia', steps: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'Pentatónica mayor', steps: [0, 2, 4, 7, 9] },
  { name: 'Pentatónica menor', steps: [0, 3, 5, 7, 10], minor: true },
  { name: 'Todas las notas', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];
const LETTERS = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const SHARP = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const FLAT = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const ROOT_MAJOR = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const ROOT_MINOR = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'Si♭', 'Si'];

// Nombres correctos para la tonalidad: en Re menor sale Si♭, no La♯
function noteNames(root, scaleIndex) {
  const sc = SCALES[scaleIndex];
  const rootName = (sc.minor ? ROOT_MINOR : ROOT_MAJOR)[root];
  const major = sc.minor ? (root + 3) % 12 : root;
  const names = ([5, 10, 3, 8, 1].includes(major) ? FLAT : SHARP).slice();
  if (sc.steps.length === 7) {
    const first = LETTERS.indexOf(rootName.replace(/[♯♭]/g, ''));
    sc.steps.forEach((st, i) => {
      const letter = (first + i) % 7;
      const pc = (root + st) % 12;
      const d = ((pc - LETTER_PC[letter] + 18) % 12) - 6;
      names[pc] = LETTERS[letter] + (d > 0 ? '♯'.repeat(d) : '♭'.repeat(-d));
    });
  }
  names[root] = rootName;
  return names;
}
const letterOf = (i) => String.fromCharCode(65 + i);
const MAX_PATTERNS = 26;

// ===== Canciones =====
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const emptyPattern = (bars = 2) => ({ bars, n: [[], [], [], []], chords: Array(bars).fill(null), speed: 100 });
const defaultChannels = () => [
  { duty: 1, wave: 0, decay: 0, vib: true, vol: 13, mute: false },
  { duty: 2, wave: 0, decay: 2, vib: false, vol: 9, mute: false },
  { duty: 0, wave: 0, decay: 0, vib: false, vol: 14, mute: false },
  { duty: 0, wave: 0, decay: 0, vib: false, vol: 11, mute: false },
];
const newSong = (name) => ({
  id: newId(), name, bpm: 130, root: 0, scale: 0, bar: 16,
  ch: defaultChannels(), patterns: [emptyPattern()], order: [0], loopFrom: 0,
});

// "La4:3 .:1" en notación inglesa: A4:3 .:1 (el punto es silencio)
function phrase(text) {
  const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  let s = 0;
  const out = [];
  for (const tok of text.trim().split(/\s+/)) {
    const [name, len] = tok.split(':');
    const l = Number(len);
    if (name !== '.') {
      out.push({ s, l, p: 12 * (Number(name.slice(-1)) + 1) + pc[name[0]] + (name[1] === '#' ? 1 : 0) });
    }
    s += l;
  }
  return out;
}
// Piezas de un compás de 4/4 para los ejemplos
const bass = (n) => `${n}2:2 ${n}2:2 ${n}3:2 ${n}2:2 `.repeat(2);
const stab = (a, b) => `.:2 ${a}:1 ${b}:1 `.repeat(4);
const hits = (bar, list) => list.map(([s, p]) => ({ s: s + bar * 16, l: 1, p }));
const beat = (bar) => hits(bar, [[0, 6], [2, 2], [4, 4], [6, 2], [8, 6], [10, 6], [12, 4], [14, 2]]);

// A tranquila, B movida y vuelta a A, sin cambiar el tempo
function demoCalm() {
  const song = newSong('Calma y acción');
  Object.assign(song, { id: 'ejemplo-calma', bpm: 120, root: 0, scale: 0, order: [0, 1, 0], loopFrom: 0 });
  const soft = (bar) => hits(bar, [[0, 6], [4, 2], [12, 2]]);
  song.patterns = [
    { bars: 4, n: [
      phrase(`E5:8 G5:8  A5:4 G5:4 E5:8  F5:4 A5:4 G5:4 F5:4  D5:12 .:4`),
      phrase(`C4:4 E4:4 G4:4 E4:4  A3:4 C4:4 E4:4 C4:4  A3:4 C4:4 F4:4 C4:4  B3:4 D4:4 G4:4 D4:4`),
      phrase('C3:8 G2:8  A2:8 E2:8  F2:8 C3:8  G2:8 G2:8'),
      [0, 1, 2, 3].flatMap(soft)] },
    { bars: 4, n: [
      phrase(`A5:2 G5:2 E5:2 G5:2 A5:2 C6:2 A5:4  A5:2 G5:2 F5:2 A5:2 C6:4 A5:4
        G5:2 E5:2 C5:2 E5:2 G5:2 A5:2 G5:4  D5:2 G5:2 B5:2 G5:2 D6:4 B5:2 G5:2`),
      phrase(stab('C4', 'E4') + stab('A3', 'C4') + stab('E4', 'G4') + stab('B3', 'D4')),
      phrase(bass('A') + bass('F') + bass('C') + bass('G')),
      [...[0, 1, 2].flatMap(beat),
        ...hits(3, [[0, 6], [2, 2], [4, 4], [6, 2], [8, 4], [10, 4], [12, 4], [13, 4], [14, 4], [15, 4]])]] },
  ];
  song.patterns[0].chords = progression(0, 0, [0, 5, 3, 4], 4);
  song.patterns[1].chords = progression(0, 0, [5, 3, 0, 4], 4);
  return cleanSong(song);
}
function demoSong() {
  const song = newSong('Combate de ejemplo');
  song.id = 'ejemplo-combate';  Object.assign(song, { bpm: 150, root: 9, scale: 1, order: [0, 1, 2, 1, 2], loopFrom: 1 });

  const fill = [0, 2, 4, 6, 8, 10, 12, 13, 14, 15].map((s) => ({ s, l: 1, p: s < 8 ? 5 : 4 }));
  song.patterns = [
    { bars: 1, n: [
      phrase('A5:1 E5:1 C5:1 A4:1 G5:1 D5:1 B4:1 G4:1 F5:1 C5:1 A4:1 F4:1 G#5:1 E5:1 B4:1 G#4:1'),
      phrase('A4:4 G4:4 F4:4 E4:4'),
      phrase('A2:4 G2:4 F2:4 E2:4'), fill] },
    { bars: 2, n: [
      phrase('A4:3 C5:3 E5:2 D5:2 C5:2 B4:2 C5:2 A4:3 F4:3 A4:2 C5:4 D5:2 C5:2'),
      phrase(stab('C4', 'E4') + stab('A3', 'C4')),
      phrase(bass('A') + bass('F')), [...beat(0), ...beat(1)]] },
    { bars: 2, n: [
      phrase('B4:3 D5:3 G5:2 F5:2 E5:2 D5:2 B4:2 E5:4 D5:2 C5:2 B4:4 G#4:4'),
      phrase(stab('B3', 'D4') + stab('G#3', 'B3')),
      phrase(bass('G') + bass('E')), [...beat(0), ...beat(1)]] },
  ];
  const chords = progression(9, 2, [0, 5, 4], 3);   // La m, Fa, Mi
  song.patterns[0].chords = [null];
  song.patterns[1].chords = [chords[0], chords[1]];
  song.patterns[2].chords = [[7, 4, 7], chords[2]];
  return cleanSong(song);
}

const EXAMPLES = [
  { make: demoCalm, about: 'A tranquila, B movida y vuelta a A' },
  { make: demoSong, about: 'Introducción y tema de combate en bucle' },
];

// Revisa una canción leída de un archivo o del almacenamiento
function cleanSong(raw) {
  if (!raw || !Array.isArray(raw.patterns) || !raw.patterns.length) return null;
  const int = (v, a, b, def) => (Number.isFinite(v) ? clamp(Math.round(v), a, b) : def);
  const song = newSong(String(raw.name || 'Sin nombre').slice(0, 60));
  if (typeof raw.id === 'string') song.id = raw.id;
  song.bpm = int(raw.bpm, 60, 220, 130);
  song.root = int(raw.root, 0, 11, 0);
  song.scale = int(raw.scale, 0, SCALES.length - 1, 0);
  song.bar = raw.bar === 12 ? 12 : 16;
  song.ch.forEach((c, i) => {
    const r = (raw.ch && raw.ch[i]) || c;
    c.duty = int(r.duty, 0, Synth.DUTIES.length - 1, c.duty);
    c.wave = int(r.wave, 0, Synth.WAVES.length - 1, c.wave);
    c.decay = int(r.decay, 0, Synth.DECAYS.length - 1, c.decay);
    c.vol = int(r.vol, 0, 15, c.vol);
    c.vib = !!r.vib;
    c.mute = !!r.mute;
  });
  song.patterns = raw.patterns.slice(0, MAX_PATTERNS).map((p) => {
    const bars = [1, 2, 4].includes(p && p.bars) ? p.bars : 2;
    const total = bars * song.bar;
    const n = CHANNELS.map((info, ch) => {
      const seen = new Set();
      const list = (p && p.n && Array.isArray(p.n[ch]) ? p.n[ch] : [])
        .filter((x) => x && Number.isInteger(x.s) && Number.isInteger(x.l) && Number.isInteger(x.p)
          && x.s >= 0 && x.s < total && x.l > 0 && x.p >= info.lo && x.p <= info.hi
          && !seen.has(x.s) && seen.add(x.s))
        .map((x) => ({ s: x.s, l: x.l, p: x.p }))
        .sort((a, b) => a.s - b.s);
      list.forEach((x, i) => { x.l = Math.min(x.l, (list[i + 1] ? list[i + 1].s : total) - x.s); });
      return list;
    });
    const chords = Array.from({ length: bars }, (_, i) => {
      const c = p && Array.isArray(p.chords) ? p.chords[i] : null;
      const good = Array.isArray(c) && c.length === 3 && c.every(Number.isInteger)
        && c[0] >= 0 && c[0] < 12 && [3, 4].includes(c[1]) && [6, 7, 8].includes(c[2]);
      return good ? c.slice() : null;
    });
    return { bars, n, chords, speed: int(p && p.speed, 50, 150, 100) };
  });
  const order = (Array.isArray(raw.order) ? raw.order : [])
    .filter((i) => Number.isInteger(i) && i >= 0 && i < song.patterns.length).slice(0, 400);
  song.order = order.length ? order : [0];
  song.loopFrom = int(raw.loopFrom, 0, song.order.length - 1, 0);
  return song;
}

// ===== Estado y guardado =====
const STORE = 'cuatro-canales';   // nombre antiguo de la app: si se cambia, se pierden las canciones
let songs = [];
let song = null;
let pat = 0;          // patrón que se edita
let chan = 0;         // canal que se edita
let slot = 0;         // hueco elegido en la pestaña Canción
let view = 'home';
let hadData = false;  // ya había canciones guardadas
let newLen = 2;
let zoom = 1;
let showAll = false;  // enseña también las notas de fuera de la escala
let clipboard = null;
let undoStack = [];
let redoStack = [];
const ZOOMS = [22, 32, 44];

function load() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* datos ilegibles */ }
  songs = data && Array.isArray(data.songs) ? data.songs.map(cleanSong).filter(Boolean) : [];
  hadData = songs.length > 0;
  if (!songs.length) songs = [demoSong()];
  song = songs.find((s) => data && s.id === data.current) || songs[0];
}
let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  try {
    localStorage.setItem(STORE, JSON.stringify({ v: 1, current: song.id, songs }));
  } catch (e) {
    toast('No se ha podido guardar. Haz una copia de seguridad.');
  }
}
const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 400); };

// Todo cambio pasa por aquí: guarda el estado anterior para poder deshacer
function change(fn, group) {
  const before = JSON.stringify(song);
  fn();
  if (JSON.stringify(song) === before) return;
  const last = undoStack[undoStack.length - 1];
  if (!(group && last && last.group === group && Date.now() - last.t < 1500)) {
    undoStack.push({ json: before, group, t: Date.now() });
    if (undoStack.length > 80) undoStack.shift();
  } else last.t = Date.now();
  redoStack = [];
  saveSoon();
}
function restore(from, to) {
  const item = from.pop();
  if (!item) return;
  to.push({ json: JSON.stringify(song) });
  const old = JSON.parse(item.json);
  songs[songs.indexOf(song)] = old;
  song = old;
  if (ctx) updateGains();
  fixSelection();
  saveSoon();
  render();
}
function fixSelection() {
  pat = clamp(pat, 0, song.patterns.length - 1);
  slot = clamp(slot, 0, song.order.length - 1);
}
function openSong(s) {
  stop();
  solo = -1;
  song = s;
  pat = song.order[0];
  slot = 0;
  undoStack = [];
  redoStack = [];
  save();
  centered = '';
  render();
}

let toastTimer = 0;
function toast(msg) {
  $('toast').textContent = msg;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3000);
}

// ===== Reproducción =====
let ctx = null;
let gains = [];
let playMode = 'pattern';
let pl = null;
let listen = 100;     // velocidad de escucha en %, no se guarda ni afecta al WAV
let solo = -1;        // canal que se oye en solitario; tampoco se guarda

const audible = (ch) => (solo >= 0 ? ch === solo : !song.ch[ch].mute);
const liveGain = (ch) => (audible(ch) ? Synth.channelGain(ch, { ...song.ch[ch], mute: false }) : 0);

function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    gains = CHANNELS.map(() => { const g = ctx.createGain(); g.connect(ctx.destination); return g; });
  }
  if (ctx.state !== 'running') ctx.resume();
  updateGains();
}
function updateGains() {
  gains.forEach((g, i) => g.gain.setTargetAtTime(liveGain(i), ctx.currentTime, 0.01));
}
function startNote(ch, pitch, dur, when, out, set = song.ch[ch]) {
  const data = Synth.note(ch, pitch, dur, set);
  const buf = ctx.createBuffer(1, data.length, Synth.SR);
  buf.copyToChannel(data, 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(out || gains[ch]);
  src.start(when);
  return src;
}
let previewSrc = null;
function preview(ch, pitch) {
  if (pl) return;       // con la música en marcha ya se oye en su sitio
  audio();
  if (previewSrc) try { previewSrc.stop(); } catch (e) { /* ya había terminado */ }
  previewSrc = startNote(ch, pitch, 0.3, ctx.currentTime);
}

function play() {
  audio();
  const oi = view === 'song' ? slot : 0;
  pl = {
    oi, pat: playMode === 'song' ? song.order[oi] : pat,
    step: 0, next: ctx.currentTime + 0.08, queue: [], last: [], now: null,
  };
  pl.timer = setInterval(schedule, 25);
  schedule();
  document.body.classList.add('playing');
  $('play').setAttribute('aria-label', 'Parar');
  requestAnimationFrame(drawHead);
}
function stop() {
  if (!pl) return;
  clearInterval(pl.timer);
  pl.last.forEach((s) => { try { s.stop(); } catch (e) { /* ya había terminado */ } });
  pl = null;
  document.body.classList.remove('playing');
  $('play').setAttribute('aria-label', 'Reproducir');
  if (view === 'song') { renderOrder(); drawRoll(); }
  const h = $('sheet').querySelector('.head');
  if (h) h.hidden = true;
}
function schedule() {
  // Si el móvil se ha quedado parado, no intenta recuperar las notas perdidas
  if (pl.next < ctx.currentTime - 0.1) pl.next = ctx.currentTime + 0.05;
  while (pl.next < ctx.currentTime + 0.15) {
    const p = song.patterns[pl.pat];
    if (!p || pl.step >= p.bars * song.bar) { nextPattern(); continue; }
    const dur = 60 / Synth.bpmOf(song, p) / 4 / (listen / 100);
    for (let ch = 0; ch < 4; ch++) {
      const n = p.n[ch].find((x) => x.s === pl.step);
      if (!n) continue;
      if (pl.last[ch]) try { pl.last[ch].stop(pl.next); } catch (e) { /* ya había terminado */ }
      pl.last[ch] = startNote(ch, n.p, n.l * dur, pl.next);
    }
    pl.queue.push({ t: pl.next, dur, pat: pl.pat, step: pl.step, oi: pl.oi });
    pl.next += dur;
    pl.step++;
  }
}
function nextPattern() {
  pl.step = 0;
  if (playMode === 'song') {
    pl.oi++;
    if (pl.oi >= song.order.length) pl.oi = song.loopFrom;
    pl.pat = song.order[pl.oi];
  } else pl.pat = pat;
}
let touched = 0;
function drawHead() {
  if (!pl) return;
  const t = ctx.currentTime;
  while (pl.queue.length > 1 && pl.queue[1].t <= t) pl.queue.shift();
  const q = pl.queue[0];
  if (q && q.t <= t) {
    if (view === 'song' && playMode === 'song') drawRoll({ oi: q.oi, step: q.step + clamp((t - q.t) / q.dur, 0, 1) });
    if (view === 'song' && playMode === 'song' && pl.now !== q.oi) {
      pl.now = q.oi;
      [...$('order').children].forEach((c, i) => c.classList.toggle('now', i === q.oi));
    }
    if (view === 'edit') {
      const h = $('sheet').querySelector('.head');
      h.hidden = q.pat !== pat;
      if (!h.hidden) {
        const cw = ZOOMS[zoom];
        const x = (q.step + clamp((t - q.t) / q.dur, 0, 1)) * cw;
        h.style.transform = `translateX(${LABEL + x}px)`;
        const g = $('grid');
        const wide = g.clientWidth - LABEL;
        if (Date.now() - touched > 2000 && !drag && (x < g.scrollLeft || x > g.scrollLeft + wide - 4)) g.scrollLeft = x - 4;
      }
    }
  }
  requestAnimationFrame(drawHead);
}

// ===== Cuadrícula =====
const LABEL = 72;
let rows = [];        // altura de cada fila, de arriba (agudo) a abajo (grave)
let centered = '';
let drag = null;
let ignoreClick = 0;

function buildRows() {
  if (chan === 3) return Synth.DRUMS.map((_, i) => i);
  const { lo, hi } = CHANNELS[chan];
  const used = new Set(song.patterns[pat].n[chan].map((n) => n.p));
  const out = [];
  for (let p = hi; p >= lo; p--) {
    if (showAll || SCALES[song.scale].steps.includes((p - song.root + 120) % 12) || used.has(p)) out.push(p);
  }
  return out;
}
const rowHeight = () => (chan === 3 ? 40 : 28);
// Fila de una nota, o la más cercana por debajo si esa altura no se muestra
function rowOf(p) {
  const i = rows.findIndex((r) => (chan === 3 ? r === p : r <= p));
  return i < 0 ? rows.length - 1 : i;
}

function renderGrid() {
  const p = song.patterns[pat];
  const cw = ZOOMS[zoom];
  const rh = rowHeight();
  const total = p.bars * song.bar;
  const names = noteNames(song.root, song.scale);
  const sheet = $('sheet');
  const grid = $('grid');

  // Conserva la nota que se ve arriba aunque cambie el número de filas
  const sameView = centered === `${chan}`;
  const topPitch = sameView ? rows[Math.floor(grid.scrollTop / rh)] : null;
  const topRest = grid.scrollTop % rh;

  rows = buildRows();
  sheet.style.cssText = `width:${LABEL + total * cw}px;--cw:${cw}px;--rh:${rh}px;--bar:${song.bar};--c:var(--c${chan})`;
  sheet.textContent = '';

  const ruler = el('div', 'ruler');
  ruler.append(el('b'));
  for (let b = 0; b < total; b += 4) {
    const s = el('span', '', b % song.bar ? `${Math.floor(b / song.bar) + 1}.${b % song.bar / 4 + 1}` : `${b / song.bar + 1}`);
    s.style.left = `${LABEL + b * cw}px`;
    const c = b % song.bar ? null : p.chords[b / song.bar];
    if (c) s.append(el('strong', '', chordName(c, song.root, song.scale)));
    ruler.append(s);
  }
  sheet.append(ruler);

  rows.forEach((pitch) => {
    const row = el('div', 'row');
    let label;
    if (chan === 3) label = Synth.DRUMS[pitch].name;
    else {
      const pc = pitch % 12;
      if (pc === song.root) row.classList.add('tonic');
      if (!SCALES[song.scale].steps.includes((pc - song.root + 12) % 12)) row.classList.add('outside');
      label = `${names[pc]} ${Math.floor(pitch / 12) - 1}`;
    }
    const key = el('button', 'key', label);
    key.type = 'button';
    key.dataset.pitch = pitch;
    row.append(key);
    sheet.append(row);
  });

  // Ilumina en cada compás las notas de su acorde
  if (chan !== 3) {
    p.chords.forEach((c, b) => {
      if (!c) return;
      rows.forEach((pitch, r) => {
        if (!inChord(c, pitch)) return;
        const t = el('div', 'tone');
        t.style.cssText = `left:${LABEL + b * song.bar * cw}px;width:${song.bar * cw}px;top:${22 + r * rh}px`;
        sheet.append(t);
      });
    });
  }

  // Notas de los otros canales, tenues, como referencia para la armonía
  if (chan !== 3) {
    for (let c = 0; c < 3; c++) {
      if (c === chan) continue;
      for (const n of p.n[c]) {
        const r = rows.indexOf(n.p);
        if (r < 0) continue;
        const g = el('div', 'ghost');
        g.style.cssText = `--c:var(--c${c});left:${LABEL + n.s * cw}px;width:${n.l * cw - 2}px;top:${22 + r * rh + rh - 7}px`;
        sheet.append(g);
      }
    }
  }
  p.n[chan].forEach((n) => {
    const d = el('div', 'note');
    d.noteRef = n;
    if (chan !== 3) d.append(el('i'));
    placeNote(d, n.s, n.l, rowOf(n.p));
    sheet.append(d);
  });
  const head = el('div', 'head');
  head.hidden = true;
  sheet.append(head);

  if (!sameView) {
    centered = `${chan}`;
    const notes = p.n[chan];
    const mid = notes.length ? notes.reduce((a, n) => a + n.p, 0) / notes.length : CHANNELS[chan].center;
    grid.scrollTop = chan === 3 ? 0 : rowOf(mid) * rh - grid.clientHeight / 2 + rh;
  } else if (topPitch != null) grid.scrollTop = rowOf(topPitch) * rh + topRest;
}
function placeNote(d, s, l, row) {
  const cw = ZOOMS[zoom];
  d.style.left = `${LABEL + s * cw + 1}px`;
  d.style.width = `${l * cw - 1}px`;
  d.style.top = `${22 + row * rowHeight() + 1}px`;
}

// Coloca una nota. Cada canal suena de una en una: la anterior se acorta si hace falta
function putNote(list, n) {
  const kept = list.filter((x) => x.s < n.s || x.s >= n.s + n.l);
  for (const x of kept) if (x.s < n.s) x.l = Math.min(x.l, n.s - x.s);
  kept.push(n);
  kept.sort((a, b) => a.s - b.s);
  list.splice(0, list.length, ...kept);
}

$('grid').addEventListener('click', (e) => {
  if (Date.now() < ignoreClick) return;
  const key = e.target.closest('.key');
  if (key) { preview(chan, Number(key.dataset.pitch)); return; }
  const list = song.patterns[pat].n[chan];
  const noteEl = e.target.closest('.note');
  if (noteEl) {
    // Tocar una nota la borra; en el ritmo, tocar otra fila la sustituye
    change(() => list.splice(list.indexOf(noteEl.noteRef), 1));
    render();
    return;
  }
  const rect = $('sheet').getBoundingClientRect();
  const total = song.patterns[pat].bars * song.bar;
  const s = Math.floor((e.clientX - rect.left - LABEL) / ZOOMS[zoom]);
  const r = Math.floor((e.clientY - rect.top - 22) / rowHeight());
  if (s < 0 || s >= total || r < 0 || r >= rows.length || e.target.closest('.ruler')) return;
  const next = list.find((x) => x.s > s);
  const l = chan === 3 ? 1 : Math.min(newLen, (next ? next.s : total) - s);
  const pitch = rows[r];
  change(() => putNote(list, { s, l, p: pitch }));
  render();
  preview(chan, pitch);
});

$('grid').addEventListener('pointerdown', (e) => {
  touched = Date.now();
  const d = e.target.closest('.note');
  if (!d || drag || e.button) return;
  const n = d.noteRef;
  const list = song.patterns[pat].n[chan];
  const total = song.patterns[pat].bars * song.bar;
  const next = list.find((x) => x.s > n.s);
  drag = {
    d, n, id: e.pointerId, x: e.clientX, y: e.clientY, total,
    size: e.target.tagName === 'I', maxLen: (next ? next.s : total) - n.s,
    s: n.s, l: n.l, row: rowOf(n.p), moved: false,
  };
  drag.row0 = drag.row;
  try { d.setPointerCapture(e.pointerId); } catch (err) { /* puntero simulado */ }
});
$('grid').addEventListener('pointermove', (e) => {
  touched = Date.now();
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 8) return;
  drag.moved = true;
  drag.d.classList.add('drag');
  const ds = Math.round(dx / ZOOMS[zoom]);
  if (drag.size) drag.l = clamp(drag.n.l + ds, 1, drag.maxLen);
  else {
    drag.s = clamp(drag.n.s + ds, 0, drag.total - drag.n.l);
    const row = clamp(drag.row0 + Math.round(dy / rowHeight()), 0, rows.length - 1);
    if (row !== drag.row) { drag.row = row; preview(chan, rows[row]); }
  }
  placeNote(drag.d, drag.s, drag.l, drag.row);
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const g = drag;
  drag = null;
  if (!g.moved) return;                 // un toque sin mover lo gestiona "click"
  ignoreClick = Date.now() + 300;
  if (e.type === 'pointerup') {
    change(() => {
      const list = song.patterns[pat].n[chan];
      list.splice(list.indexOf(g.n), 1);
      putNote(list, { s: g.s, l: g.l, p: rows[g.row] });
    });
    if (g.size && [1, 2, 4, 8].includes(g.l)) newLen = g.l;
  }
  render();
}
$('grid').addEventListener('pointerup', endDrag);
$('grid').addEventListener('pointercancel', endDrag);

// ===== Pantallas =====
function chip(text, on, fn) {
  const b = el('button', 'chip' + (on ? ' on' : ''), text);
  b.type = 'button';
  b.onclick = fn;
  return b;
}
function addPattern(p) {
  if (song.patterns.length >= MAX_PATTERNS) { toast('Has llegado al máximo de patrones.'); return; }
  change(() => song.patterns.push(p));
  pat = song.patterns.length - 1;
  render();
}
function renderEdit() {
  const pats = $('pats');
  const left = pats.scrollLeft;
  pats.textContent = '';
  song.patterns.forEach((_, i) => pats.append(chip(letterOf(i), i === pat, () => { pat = i; render(); })));
  const add = chip('+', false, () => addPattern(emptyPattern(song.patterns[pat].bars)));
  add.setAttribute('aria-label', 'Patrón nuevo');
  pats.append(add);
  pats.scrollLeft = left;
  $('bars').value = song.patterns[pat].bars;

  $('chans').textContent = '';
  CHANNELS.forEach((c, i) => {
    const on = audible(i);
    const b = el('button', 'chan' + (i === chan ? ' on' : '') + (on ? '' : ' muted-ch'), c.name);
    b.type = 'button';
    b.dataset.ch = i;
    b.style.setProperty('--c', `var(--c${i})`);
    if (i === chan || !on) b.append(pixelIcon(on ? 'speaker' : 'muted'));
    b.setAttribute('aria-label', `${c.name}${i === chan ? ', abierto' : ''}${on ? '' : ', silenciado'}`);
    $('chans').append(b);
  });
  $('lens').style.visibility = chan === 3 ? 'hidden' : '';
  $('hint').hidden = song.patterns[pat].n[chan].length > 0;
  $('hint').textContent = chan === 3
    ? 'Toca un hueco para poner un golpe y ▶ para escuchar.'
    : song.patterns[pat].chords.some(Boolean)
      ? 'Toca un hueco para poner una nota. Las filas claras son las del acorde: son las más seguras.'
      : 'Toca un hueco para poner una nota y ▶ para escuchar. Amarillo: la nota principal.';
  for (const b of $('lens').children) b.classList.toggle('on', Number(b.dataset.len) === newLen);
  renderGrid();
}

// Tocar un canal lo abre; tocar el que ya está abierto lo silencia;
// mantenerlo pulsado deja sonando solo ese
let holdTimer = 0;
let held = false;
function openChannel(i) {
  if (i !== chan) {
    chan = i;
    if (solo >= 0) solo = i;      // el "solo" acompaña al canal que miras
  } else if (solo >= 0) {
    solo = -1;
    toast('Vuelven a sonar los demás canales.');
  } else {
    change(() => { song.ch[i].mute = !song.ch[i].mute; });
    toast(song.ch[i].mute ? `${CHANNELS[i].name}: silenciado. Tócalo otra vez para oírlo.` : `${CHANNELS[i].name}: activado.`);
  }
  if (ctx) updateGains();
  render();
}
function soloChannel(i) {
  solo = solo === i ? -1 : i;
  chan = i;
  toast(solo < 0 ? 'Vuelven a sonar los demás canales.' : `Solo suena: ${CHANNELS[i].name}. Tócalo para volver.`);
  if (ctx) updateGains();
  render();
}
$('chans').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.chan');
  held = false;
  clearTimeout(holdTimer);
  if (b) holdTimer = setTimeout(() => { held = true; soloChannel(Number(b.dataset.ch)); }, 450);
});
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('chans').addEventListener(ev, () => clearTimeout(holdTimer));
$('chans').addEventListener('contextmenu', (e) => e.preventDefault());
$('chans').addEventListener('click', (e) => {
  const b = e.target.closest('.chan');
  if (held) { held = false; return; }
  if (b) openChannel(Number(b.dataset.ch));
});

function renderOrder() {
  const box = $('order');
  box.textContent = '';
  song.order.forEach((p, i) => {
    const b = el('button', 'slot' + (i === slot ? ' on' : ''), letterOf(p));
    b.type = 'button';
    if (i === song.loopFrom) b.append(el('em', '', '↻ bucle'));
    const { speed } = song.patterns[p];
    if (speed !== 100) b.append(el('small', '', speed > 100 ? 'rápida' : 'lenta'));
    b.onclick = () => { slot = i; renderSong(); };
    box.append(b);
  });
  if (pl) pl.now = null;
}
function renderSong() {
  renderOrder();
  renderRoll();
  const tools = $('slot-tools');
  tools.textContent = '';
  const tool = (label, off, fn) => {
    const b = el('button', 'btn', label);
    b.type = 'button';
    b.disabled = off;
    b.style.opacity = off ? 0.4 : 1;
    b.onclick = fn;
    tools.append(b);
  };
  const move = (d) => {
    change(() => {
      const [x] = song.order.splice(slot, 1);
      song.order.splice(slot + d, 0, x);
    });
    slot += d;
    render();
  };
  tool('← Mover', slot === 0, () => move(-1));
  tool('Mover →', slot === song.order.length - 1, () => move(1));
  tool('Repetir', false, () => {
    change(() => {
      song.order.splice(slot + 1, 0, song.order[slot]);
      if (song.loopFrom > slot) song.loopFrom++;
    });
    slot++;
    render();
  });
  tool('Quitar', song.order.length === 1, () => {
    change(() => removeSlots((_, i) => i === slot));
    fixSelection();
    render();
  });
  tool('Bucle desde aquí', song.loopFrom === slot, () => { change(() => { song.loopFrom = slot; }); render(); });
  tool(`Editar ${letterOf(song.order[slot])}`, false, () => { pat = song.order[slot]; show('edit'); });

  $('palette').textContent = '';
  song.patterns.forEach((_, i) => $('palette').append(chip(letterOf(i), false, () => {
    change(() => song.order.push(i));
    slot = song.order.length - 1;
    render();
  })));
  const sec = Math.round(song.order.reduce((a, i) => {
    const p = song.patterns[i];
    return a + p.bars * song.bar * 15 / Synth.bpmOf(song, p);
  }, 0));
  $('song-len').textContent = `Duración: ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  $('song-len').style.marginTop = '16px';
}
function removeSlots(test) {
  const before = song.order.slice(0, song.loopFrom).filter((p, i) => !test(p, i)).length;
  song.order = song.order.filter((p, i) => !test(p, i));
  if (!song.order.length) song.order = [0];
  song.loopFrom = clamp(before, 0, song.order.length - 1);
}

function fillSelect(sel, names, value) {
  sel.textContent = '';
  names.forEach((n, i) => { const o = el('option', '', n); o.value = i; sel.append(o); });
  sel.value = value;
}
const SPEEDS = [[70, 'Mucho más lenta'], [85, 'Un poco más lenta'], [100, 'Normal'], [115, 'Un poco más rápida'], [130, 'Mucho más rápida']];
function renderSpeeds() {
  const box = $('speeds');
  box.textContent = '';
  song.patterns.forEach((p, i) => {
    const f = el('div', 'field two');
    const lab = el('label', '', `Sección ${letterOf(i)}`);
    const sel = el('select');
    sel.id = `speed${i}`;
    lab.htmlFor = sel.id;
    for (const [v, name] of SPEEDS) {
      const o = el('option', '', `${name} (${Synth.bpmOf(song, { speed: v })})`);
      o.value = v;
      sel.append(o);
    }
    sel.value = p.speed;
    sel.onchange = () => { change(() => { p.speed = Number(sel.value); }); renderUndo(); };
    f.append(lab, sel);
    box.append(f);
  });
}
function renderSound() {
  renderSpeeds();
  $('bpm').value = song.bpm;
  $('bpm-out').textContent = song.bpm;
  fillSelect($('root'), SCALES[song.scale].minor ? ROOT_MINOR : ROOT_MAJOR, song.root);
  fillSelect($('scale'), SCALES.map((s) => s.name), song.scale);
  $('bar').value = song.bar;

  const box = $('mixer');
  box.textContent = '';
  CHANNELS.forEach((info, i) => {
    const c = song.ch[i];
    const panel = el('div', 'panel ch');
    panel.style.setProperty('--c', `var(--c${i})`);
    const head = el('div', 'panel-head');
    const mute = el('button', 'btn', c.mute ? 'Activar' : 'Silenciar');
    mute.type = 'button';
    mute.onclick = () => { change(() => { c.mute = !c.mute; }); if (ctx) updateGains(); render(); };
    head.append(el('h2', '', info.full), mute);
    panel.append(head);

    const vol = el('div', 'field');
    const lab = el('label', '', 'Volumen');
    const range = el('input');
    const out = el('output', '', c.vol);
    Object.assign(range, { type: 'range', min: 0, max: 15, step: 1, value: c.vol, id: `vol${i}` });
    lab.htmlFor = range.id;
    range.oninput = () => {
      change(() => { c.vol = Number(range.value); }, `vol${i}`);
      out.textContent = c.vol;
      if (ctx) updateGains();
      renderUndo();
    };
    vol.append(lab, range, out);
    panel.append(vol);

    const choose = (label, names, key, bool) => {
      const f = el('div', 'field two');
      const l = el('label', '', label);
      const s = el('select');
      s.id = `${key}${i}`;
      l.htmlFor = s.id;
      fillSelect(s, names, Number(c[key]));
      s.onchange = () => {
        change(() => { c[key] = bool ? s.value === '1' : Number(s.value); });
        renderUndo();
        preview(i, info.center);
      };
      f.append(l, s);
      panel.append(f);
    };
    if (i < 2) choose('Timbre', ['Fino (12,5 %)', 'Clásico (25 %)', 'Lleno (50 %)'], 'duty');
    if (i === 2) choose('Timbre', Synth.WAVES.map((w) => w.name), 'wave');
    if (i < 3) {
      choose('Nota', Synth.DECAYS.map((d) => d.name), 'decay');
      choose('Vibrato', ['No', 'Sí, en notas largas'], 'vib', true);
    }
    box.append(panel);
  });
}

function renderFiles() {
  $('file-name').textContent = song.name;
}
function renderLoad() {
  // Un ejemplo abierto pasa a ser una canción más; si se borra, vuelve a ofrecerse
  const box = $('examples');
  box.textContent = '';
  for (const ex of EXAMPLES) {
    const s = ex.make();
    if (songs.some((x) => x.id === s.id || x.name === s.name)) continue;
    box.append(bigButton(s.name, ex.about, '', () => {
      songs.push(s);
      hadData = true;
      chan = 0;
      openSong(s);
      show('song');
    }));
  }
  $('examples-title').hidden = !box.children.length;
  const ul = $('songs');
  ul.textContent = '';
  songs.forEach((s) => {
    const li = el('li', s === song ? 'on' : '');
    const open = el('button', 'open', s.name);
    open.type = 'button';
    open.onclick = () => { hadData = true; if (s !== song) openSong(s); show('edit'); };
    const ren = el('button', 'btn', 'Nombre');
    ren.type = 'button';
    ren.onclick = () => {
      const name = prompt('Nombre de la canción', s.name);
      if (!name || !name.trim()) return;
      s.name = name.trim().slice(0, 60);
      save();
      render();
    };
    const del = el('button', 'btn', 'Borrar');
    del.type = 'button';
    del.onclick = () => {
      if (!confirm(`¿Borrar "${s.name}"? No se puede deshacer.`)) return;
      songs.splice(songs.indexOf(s), 1);
      if (!songs.length) songs.push(newSong('Canción 1'));
      if (s === song) openSong(songs[0]); else { save(); render(); }
    };
    li.append(open, ren, del);
    ul.append(li);
  });
}
function renderUndo() {
  $('listen').textContent = `${listen}%`;
  $('listen').classList.toggle('slow', listen !== 100);
  $('undo').disabled = !undoStack.length;
  $('redo').disabled = !redoStack.length;
}
function render() {
  for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.view === view);
  for (const v of ['home', 'new', 'load', 'edit', 'song', 'sound', 'files']) $(`view-${v}`).hidden = v !== view;
  document.body.classList.toggle('bare', BARE.includes(view));
  for (const b of $('mode').children) b.classList.toggle('on', b.dataset.mode === playMode);
  renderUndo();
  ({
    home: renderHome, new: renderNew, load: renderLoad,
    edit: renderEdit, song: renderSong, sound: renderSound, files: renderFiles,
  })[view]();
}
const BARE = ['home', 'new', 'load'];   // pantallas sin controles de edición
function show(v) {
  stopDemo();
  if (BARE.includes(v)) stop();
  // Una sola entrada en el historial: "atrás" siempre lleva al inicio
  if (v !== 'home' && history.state !== 'in') history.pushState('in', '');
  if (v !== view && v === 'edit') centered = '';
  view = v;
  // Sin música sonando, cada pantalla propone lo que tiene sentido escuchar
  if (!pl && v === 'song') playMode = 'song';
  if (!pl && v === 'edit') playMode = 'pattern';
  render();
}

// ===== Botones =====
$('play').onclick = () => (pl ? stop() : play());
$('undo').onclick = () => restore(undoStack, redoStack);
$('redo').onclick = () => restore(redoStack, undoStack);
for (const b of $('mode').children) {
  b.onclick = () => {
    if (playMode === b.dataset.mode) return;
    const was = !!pl;
    stop();
    playMode = b.dataset.mode;
    render();
    if (was) play();
  };
}
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => show(b.dataset.view);
const LEN_TEXT = {
  1: 'semicorchea, 1 casilla', 2: 'corchea, 2 casillas (medio tiempo)',
  4: 'negra, 4 casillas (un tiempo)', 8: 'blanca, 8 casillas (dos tiempos)',
};
for (const b of $('lens').children) {
  b.onclick = () => {
    newLen = Number(b.dataset.len);
    toast(`Notas nuevas: ${LEN_TEXT[newLen]}`);
    render();
  };
}
$('listen').onclick = () => {
  listen = { 100: 75, 75: 50, 50: 100 }[listen];
  toast(listen === 100 ? 'Velocidad normal.' : `Escuchas al ${listen}%. La canción y el WAV no cambian.`);
  renderUndo();
};

// Recorta las notas que ya no caben al acortar un patrón
function fit(p) {
  const total = p.bars * song.bar;
  p.chords = Array.from({ length: p.bars }, (_, i) => p.chords[i] || null);
  p.n = p.n.map((list) => list.filter((n) => n.s < total).map((n) => ({ ...n, l: Math.min(n.l, total - n.s) })));
}
$('bars').onchange = () => {
  change(() => { const p = song.patterns[pat]; p.bars = Number($('bars').value); fit(p); });
  render();
};
$('bar').onchange = () => {
  change(() => { song.bar = Number($('bar').value); song.patterns.forEach(fit); });
  render();
};
$('bpm').oninput = () => {
  change(() => { song.bpm = Number($('bpm').value); }, 'bpm');
  $('bpm-out').textContent = song.bpm;
  renderSpeeds();
  renderUndo();
};
$('root').onchange = () => { change(() => { song.root = Number($('root').value); }); render(); };
$('scale').onchange = () => { change(() => { song.scale = Number($('scale').value); }); render(); };

$('more').onclick = () => {
  $('menu-title').textContent = `Patrón ${letterOf(pat)} - ${CHANNELS[chan].name}`;
  const off = {
    paste: !clipboard || clipboard.drums !== (chan === 3),
    up: chan === 3, down: chan === 3, all: chan === 3, del: song.patterns.length === 1,
  };
  for (const b of $('menu').querySelectorAll('[data-act]')) b.disabled = !!off[b.dataset.act];
  $('menu').querySelector('[data-act=all]').textContent = showAll ? 'Ver solo la escala' : 'Ver todas las notas';
  $('menu').showModal();
};
function octave(d) {
  const list = song.patterns[pat].n[chan];
  const { lo, hi } = CHANNELS[chan];
  if (list.some((n) => n.p + d < lo || n.p + d > hi)) { toast('No cabe: alguna nota se saldría del canal.'); return; }
  change(() => list.forEach((n) => { n.p += d; }));
  centered = '';
}
const actions = {
  copy() {
    clipboard = { drums: chan === 3, notes: JSON.parse(JSON.stringify(song.patterns[pat].n[chan])) };
    toast('Copiado. Elige otro patrón o canal y pega.');
  },
  paste() {
    const p = song.patterns[pat];
    const { lo, hi } = CHANNELS[chan];
    change(() => {
      // Si una nota no cabe en el registro del canal, se acerca por octavas
      p.n[chan] = clipboard.notes.map((n) => {
        let q = n.p;
        while (chan !== 3 && q > hi) q -= 12;
        while (chan !== 3 && q < lo) q += 12;
        return { s: n.s, l: n.l, p: q };
      });
      fit(p);
    });
    centered = '';
  },
  up() { octave(12); },
  down() { octave(-12); },
  clear() { change(() => { song.patterns[pat].n[chan] = []; }); },
  dup() { addPattern(JSON.parse(JSON.stringify(song.patterns[pat]))); },
  del() {
    change(() => {
      song.patterns.splice(pat, 1);
      removeSlots((p) => p === pat);
      song.order = song.order.map((p) => (p > pat ? p - 1 : p));
    });
    fixSelection();
  },
  all() {
    showAll = !showAll;
    toast(showAll ? 'Las filas oscuras son de fuera de la escala.' : 'Solo la escala. Las notas que pusiste fuera siguen ahí.');
  },
  zoom() { zoom = (zoom + 1) % ZOOMS.length; },
  close() {},
};
$('menu').addEventListener('click', (e) => {
  const act = e.target.dataset.act;
  if (e.target !== $('menu') && !act) return;
  $('menu').close();
  if (act) { actions[act](); render(); }
});

$('dup-song').onclick = () => {
  const s = JSON.parse(JSON.stringify(song));
  s.id = newId();
  s.name = `${song.name} (copia)`.slice(0, 60);
  songs.push(s);
  openSong(s);
};

function download(blob, name) {
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const fileName = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').toLowerCase() || 'cancion';
$('wav').onclick = () => {
  toast('Creando el WAV…');
  setTimeout(() => {
    download(Synth.wav(song), `${fileName(song.name)}.wav`);
    const off = CHANNELS.filter((_, i) => song.ch[i].mute).map((c) => c.name);
    toast(off.length ? `WAV creado SIN : está silenciado.` : 'WAV creado. Míralo en Descargas.');
  }, 50);
};
$('backup').onclick = () => {
  const blob = new Blob([JSON.stringify({ app: STORE, v: 1, songs }, null, 1)], { type: 'application/json' });
  download(blob, `gba-music-creator-${new Date().toISOString().slice(0, 10)}.json`);
};
$('restore').onclick = () => $('file').click();
$('file').onchange = async () => {
  const f = $('file').files[0];
  $('file').value = '';
  if (!f) return;
  let list = [];
  try {
    const data = JSON.parse(await f.text());
    if (data.app === STORE && Array.isArray(data.songs)) list = data.songs.map(cleanSong).filter(Boolean);
  } catch (e) { /* no es un JSON válido */ }
  if (!list.length) { toast('Ese archivo no es una copia de esta app.'); return; }
  // Nunca pisa lo que ya tienes: si la canción existe y es distinta, entra como copia
  let added = 0;
  for (const s of list) {
    const same = songs.find((x) => x.id === s.id);
    if (same && JSON.stringify(same) === JSON.stringify(s)) continue;
    if (same) { s.id = newId(); s.name = `${s.name} (importada)`.slice(0, 60); }
    songs.push(s);
    added++;
  }
  save();
  render();
  toast(added ? `Canciones importadas: ${added}` : 'Ya tenías todas esas canciones.');
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stop(); stopDemo(); if (saveTimer) save(); }
});
window.addEventListener('resize', () => { if (view === 'edit' && !drag) renderGrid(); });

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
