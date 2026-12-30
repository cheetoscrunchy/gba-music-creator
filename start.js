'use strict';
// Pantalla de inicio y asistente para crear canciones.

// Ambiente de cada escala, en el mismo orden que SCALES
const MOODS = [
  ['Alegre', 'pueblos, victorias'],
  ['Serio', 'combates, tristeza'],
  ['Tenso', 'jefes, castillos'],
  ['Aventurero', 'caminos, bosques'],
  ['Heroico', 'viajes, fiestas'],
  ['Sencillo y alegre', 'casi todo encaja'],
  ['Sencillo y serio', 'casi todo encaja'],
  ['Sin guía', 'las 12 notas'],
];
const TEMPOS = [['Tranquilo', 90], ['Paseo', 115], ['Aventura', 135], ['Combate', 160]];
const BASES = [
  ['En blanco', 'Empiezas tú desde cero'],
  ['Con ritmo', 'Una batería sencilla ya puesta'],
  ['Acompañamiento tranquilo', 'Ritmo, bajo y armonía suaves. Tú pones la melodía'],
  ['Acompañamiento movido', 'Ritmo, bajo y armonía con energía. Tú pones la melodía'],
];
let draft = null;

const newDraft = () => ({ step: 0, root: 0, scale: 0, bpm: 135, bar: 16, base: 3, chords: firstProgression(0, 0, 4), name: `Canción ${songs.length + 1}` });

function draftSong() {
  const s = newSong(draft.name.trim().slice(0, 60) || `Canción ${songs.length + 1}`);
  Object.assign(s, { root: draft.root, scale: draft.scale, bpm: draft.bpm, bar: draft.bar });
  const p = emptyPattern(4);
  s.patterns = [p];
  p.chords = draft.chords.map((c) => c.slice());
  const calm = draft.base === 2;
  if (draft.base >= 1) p.n[3] = [0, 1, 2, 3].flatMap((b) => baseDrums(b, calm));
  if (draft.base >= 2) {
    p.n[1] = chordHarmony(p.chords, draft.bar, calm);
    p.n[2] = chordBass(p.chords, draft.bar, calm);
  }
  return s;
}
// Bombo, charles y caja; en 3/4, a ritmo de vals
function baseDrums(barIndex, calm) {
  const hits = draft.bar === 16
    ? calm ? [[0, 6], [4, 2], [12, 2]]
      : [[0, 6], [2, 2], [4, 4], [6, 2], [8, 6], [10, 2], [12, 4], [14, 2]]
    : [[0, 6], [4, 2], [8, 2]];
  return hits.map(([s, p]) => ({ s: s + barIndex * draft.bar, l: 1, p }));
}
// ===== Escuchar las opciones =====
let demoOut = null;
function stopDemo() {
  if (demoOut) demoOut.disconnect();
  demoOut = null;
}
function playDemo(notes) {
  if (pl) return;       // no pisa la canción si está sonando
  audio();
  stopDemo();
  demoOut = ctx.createGain();
  demoOut.gain.value = 0.16;
  demoOut.connect(ctx.destination);
  const sets = defaultChannels();
  for (const n of notes) startNote(n.ch, n.p, n.dur, ctx.currentTime + 0.05 + n.t, demoOut, sets[n.ch]);
}
function demoScale() {
  const base = 60 + draft.root;
  const up = [...SCALES[draft.scale].steps, 12];
  const notes = up.map((st, i) => ({ ch: 0, p: base + st, t: i * 0.16, dur: i === up.length - 1 ? 0.6 : 0.16 }));
  playDemo(notes);
}
function demoBeat() {
  const step = 60 / draft.bpm / 4;
  playDemo([0, 1].flatMap((b) => baseDrums(b)).map((n) => ({ ch: 3, p: n.p, t: n.s * step, dur: step })));
}
function demoBase() {
  if (!draft.base) { stopDemo(); return; }
  const step = 60 / draft.bpm / 4;
  const p = draftSong().patterns[0];
  playDemo([1, 2, 3].flatMap((ch) => p.n[ch].map((n) => ({ ch, p: n.p, t: n.s * step, dur: n.l * step }))));
}

// ===== Inicio =====
function bigButton(title, sub, cls, fn) {
  const b = el('button', `big ${cls}`);
  b.type = 'button';
  b.append(el('strong', '', title), el('span', '', sub));
  b.onclick = fn;
  return b;
}
function renderHome() {
  const box = $('home-actions');
  box.textContent = '';
  if (hadData) box.append(bigButton('Seguir', song.name, 'primary', () => show('edit')));
  box.append(
    bigButton('Crear canción', 'Te guío paso a paso', hadData ? '' : 'primary', () => { draft = newDraft(); chordSel = 0; show('new'); }),
    bigButton('Cargar canción', hadData ? `Tienes ${songs.length}` : 'Hay ejemplos para escuchar', '', () => show('load')),
  );
}

// ===== Asistente =====
function option(title, sub, on, fn) {
  const b = el('button', 'opt' + (on ? ' on' : ''));
  b.type = 'button';
  b.setAttribute('aria-pressed', on);
  b.append(el('strong', '', title));
  if (sub) b.append(el('span', '', sub));
  b.onclick = fn;
  return b;
}
function renderNew() {
  const body = $('wiz-body');
  body.textContent = '';
  $('wiz-step').textContent = `Paso ${draft.step + 1} de 4`;
  $('wiz-title').textContent = ['¿Qué ambiente buscas?', '¿Qué acordes?', '¿A qué ritmo?', '¿Cómo empezamos?'][draft.step];
  $('wiz-next').textContent = draft.step === 3 ? 'Crear canción' : 'Siguiente';
  [stepScale, stepChords, stepTempo, stepBase][draft.step](body);
}
function stepScale(body) {
  const moods = el('div', 'opts two-col');
  SCALES.forEach((sc, i) => moods.append(option(MOODS[i][0], `${sc.name} - ${MOODS[i][1]}`, i === draft.scale, () => {
    draft.scale = i; resetChords(); renderNew(); demoScale();
  })));
  const keys = el('div', 'keys');
  (SCALES[draft.scale].minor ? ROOT_MINOR : ROOT_MAJOR).forEach((n, i) => keys.append(chip(n, i === draft.root, () => {
    draft.root = i; resetChords(); renderNew(); demoScale();
  })));
  body.append(el('p', 'muted', 'Toca una opción para oírla. Podrás cambiarla después.'), moods, el('h2', '', 'Tonalidad'), keys);
}
// Al cambiar de escala, los acordes elegidos antes ya no encajarían
function resetChords() {
  draft.chords = firstProgression(draft.root, draft.scale, 4);
  chordSel = 0;
}
function stepChords(body) {
  const box = el('div');
  body.append(el('p', 'muted', 'Uno por compás. Todos son de tu escala: el bajo y la armonía los seguirán.'), box);
  chordPicker(box, {
    root: draft.root, scale: draft.scale, chords: draft.chords,
    onChange: (list) => { draft.chords = list; renderNew(); },
  });
}
function stepTempo(body) {
  const list = el('div', 'opts two-col');
  TEMPOS.forEach(([name, bpm]) => list.append(option(name, `${bpm} pulsos por minuto`, bpm === draft.bpm, () => {
    draft.bpm = bpm; renderNew(); demoBeat();
  })));
  const f = el('div', 'field');
  const lab = el('label', '', 'Ajuste fino');
  const r = el('input');
  Object.assign(r, { type: 'range', min: 60, max: 220, step: 1, value: draft.bpm, id: 'wiz-bpm' });
  lab.htmlFor = r.id;
  const out = el('output', '', draft.bpm);
  r.oninput = () => { draft.bpm = Number(r.value); out.textContent = draft.bpm; };
  r.onchange = () => { renderNew(); demoBeat(); };
  f.append(lab, r, out);
  const bars = el('div', 'opts two-col');
  [['4/4', 'El más habitual', 16], ['3/4', 'Aire de vals', 12]].forEach(([n, sub, v]) => bars.append(option(n, sub, v === draft.bar, () => {
    draft.bar = v; renderNew(); demoBeat();
  })));
  body.append(list, f, el('h2', '', 'Compás'), bars);
}
function stepBase(body) {
  const list = el('div', 'opts');
  BASES.forEach(([n, sub], i) => list.append(option(n, sub, i === draft.base, () => { draft.base = i; renderNew(); demoBase(); })));
  const lab = el('label', 'name-label', 'Nombre de la canción');
  const input = el('input', 'text');
  Object.assign(input, { type: 'text', id: 'wiz-name', maxLength: 60, value: draft.name, autocomplete: 'off' });
  lab.htmlFor = input.id;
  input.oninput = () => { draft.name = input.value; };
  body.append(list, lab, input);
}
function setStep(n) {
  stopDemo();
  draft.step = n;
  renderNew();
  $('view-new').scrollTop = 0;
}
$('wiz-next').onclick = () => {
  if (draft.step < 3) { setStep(draft.step + 1); return; }
  const s = draftSong();
  songs.push(s);
  hadData = true;
  chan = 0;
  view = 'edit';
  openSong(s);
  show('edit');
};

// ===== Volver atrás (también con el botón del móvil) =====
for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => history.back();
window.addEventListener('popstate', () => {
  const dlg = document.querySelector('dialog[open]');
  if (dlg) {
    history.pushState('in', '');
    dlg.close();
    return;
  }
  if (view === 'new' && draft.step > 0) {
    history.pushState('in', '');
    setStep(draft.step - 1);
  } else show('home');
});

// ===== Arranque =====
load();
pat = song.order[Math.min(1, song.order.length - 1)];
history.replaceState(null, '');
render();
