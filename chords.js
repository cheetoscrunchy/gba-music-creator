'use strict';
// Acordes: uno por compás. Se guardan como [nota raíz 0-11, tercera, quinta]
// en semitonos, sin depender de la escala, igual que las notas.

// Las pentatónicas y "todas las notas" toman los acordes de su escala mayor o menor
const CHORD_SCALE = [0, 1, 2, 3, 4, 0, 1, 0];

// Progresiones por grados (0 = acorde principal), según la escala
const PROGRESSIONS = [
  [['Luminosa', [0, 4, 5, 3]], ['Nostálgica', [0, 5, 3, 4]], ['Emotiva', [5, 3, 0, 4]], ['Clásica', [0, 3, 4, 0]],
    ['Soñadora', [0, 2, 3, 4]], ['Tierna', [3, 4, 2, 5]], ['Paseo', [0, 1, 4, 0]], ['Esperanza', [0, 3, 5, 4]]],
  [['Épica', [0, 5, 2, 6]], ['Marcha', [0, 6, 5, 6]], ['Melancólica', [0, 3, 5, 4]], ['Insistente', [0, 0, 5, 6]],
    ['Misteriosa', [0, 5, 0, 5]], ['Triunfal', [5, 6, 0, 0]], ['Trágica', [0, 2, 5, 4]], ['Persecución', [0, 6, 0, 6]]],
  [['Dramática', [0, 5, 3, 4]], ['Tensa', [0, 3, 4, 0]], ['Amenaza', [0, 4, 0, 4]],
    ['Solemne', [0, 3, 0, 4]], ['Villano', [0, 5, 0, 4]], ['Castillo', [0, 0, 3, 4]]],
  [['Viaje', [0, 3, 0, 3]], ['Aventura', [0, 2, 6, 3]], ['Regreso', [0, 6, 3, 0]],
    ['Taberna', [0, 6, 0, 6]], ['Bosque', [0, 3, 6, 0]], ['Explorar', [0, 2, 3, 0]]],
  [['Heroica', [0, 6, 3, 0]], ['Fiesta', [0, 3, 6, 0]], ['Horizonte', [0, 4, 3, 0]],
    ['Taberna', [0, 6, 0, 6]], ['Desfile', [0, 0, 6, 3]], ['Viento', [0, 1, 3, 0]]],
];

function scaleChords(root, scale) {
  const st = SCALES[CHORD_SCALE[scale]].steps;
  return st.map((r, i) => [(root + r) % 12, (st[(i + 2) % 7] - r + 12) % 12, (st[(i + 4) % 7] - r + 12) % 12]);
}
function progression(root, scale, degrees, bars) {
  const all = scaleChords(root, scale);
  return Array.from({ length: bars }, (_, i) => all[degrees[i % degrees.length]].slice());
}
const firstProgression = (root, scale, bars) => progression(root, scale, PROGRESSIONS[CHORD_SCALE[scale]][0][1], bars);

// Inventa una progresión: empieza en el acorde principal, no repite dos seguidos,
// no acaba en el principal (así pide volver a empezar) y evita los disonantes
function randomProgression(root, scale, bars) {
  const all = scaleChords(root, scale);
  const good = all.filter((c) => c[2] === 7);
  const out = [all[0]];
  while (out.length < bars) {
    const last = out[out.length - 1];
    const options = good.filter((c) => c !== last && !(out.length === bars - 1 && c === all[0]));
    out.push(options[Math.floor(Math.random() * options.length)]);
  }
  return out.map((c) => c.slice());
}

function chordName(c, root, scale) {
  const kind = c[2] === 6 ? ' dis' : c[2] === 8 ? ' aum' : c[1] === 3 ? ' m' : '';
  return noteNames(root, CHORD_SCALE[scale])[c[0]] + kind;
}
const inChord = (c, pitch) => [0, c[1], c[2]].includes((pitch - c[0] + 120) % 12);

// Las tres notas, siempre en la misma zona para que el cambio de acorde sea suave
const voicing = (c) => [0, c[1], c[2]].map((i) => 57 + (c[0] + i + 3) % 12).sort((a, b) => a - b);

// ===== Acompañamiento =====
function chordBass(chords, bar, calm) {
  const out = [];
  chords.forEach((c, b) => {
    if (!c) return;
    const at = b * bar;
    const low = 36 + c[0];
    if (!calm) {
      for (let s = 0; s < bar; s += 2) out.push({ s: at + s, l: 2, p: low + (s % 4 ? 12 : 0) });
    } else if (bar === 16) {
      out.push({ s: at, l: 8, p: low }, { s: at + 8, l: 8, p: low + c[2] - (c[0] >= 5 ? 12 : 0) });
    } else out.push({ s: at, l: bar, p: low });
  });
  return out;
}
function chordHarmony(chords, bar, calm) {
  const out = [];
  chords.forEach((c, b) => {
    if (!c) return;
    const at = b * bar;
    const v = voicing(c);
    for (let beat = 0; beat < bar / 4; beat++) {
      const s = at + beat * 4;
      if (calm) out.push({ s, l: 4, p: v[[0, 1, 2, 1][beat]] });
      else out.push({ s: s + 2, l: 1, p: v[beat % 2] }, { s: s + 3, l: 1, p: v[beat % 2 + 1] });
    }
  });
  return out;
}

// ===== Escuchar =====
function chordNotes(c, t, dur) {
  return [...voicing(c).map((p) => ({ ch: 1, p, t, dur })), { ch: 2, p: 36 + c[0], t, dur }];
}
const playChords = (chords) => playDemo(chords.filter(Boolean).flatMap((c, i) => chordNotes(c, i * 0.7, 0.65)));

// ===== Selector (lo usan el asistente y el editor) =====
let chordSel = 0;
function chordPicker(box, { root, scale, chords, onChange }) {
  box.textContent = '';
  chordSel = clamp(chordSel, 0, chords.length - 1);
  const name = (c) => (c ? chordName(c, root, scale) : '—');

  const slots = el('div', 'slots');
  chords.forEach((c, i) => {
    const b = option(name(c), `Compás ${i + 1}`, i === chordSel, () => {
      chordSel = i;
      onChange(chords);
      if (c) playChords([c]);
    });
    slots.append(b);
  });
  const all = el('div', 'keys seven');
  scaleChords(root, scale).forEach((c) => all.append(chip(name(c), String(c) === String(chords[chordSel]), () => {
    const next = chords.slice();
    next[chordSel] = c;
    chordSel = (chordSel + 1) % chords.length;
    onChange(next);
    playChords([c]);
  })));
  const listen = el('button', 'btn', '▶ Escuchar los acordes');
  listen.type = 'button';
  listen.disabled = !chords.some(Boolean);
  listen.onclick = () => playChords(chords);
  box.append(slots, el('p', 'muted pick', `Acorde para el compás ${chordSel + 1}:`), all, listen);

  if (chords.length > 1) {
    const ready = el('div', 'opts two-col');
    for (const [title, degrees] of PROGRESSIONS[CHORD_SCALE[scale]]) {
      const list = progression(root, scale, degrees, chords.length);
      ready.append(option(title, list.map(name).join(' - '), String(list) === String(chords), () => {
        onChange(list);
        playChords(list);
      }));
    }
    const dice = el('button', 'btn full', 'Inventar otra');
    dice.type = 'button';
    dice.onclick = () => {
      let list;
      do list = randomProgression(root, scale, chords.length); while (String(list) === String(chords));
      onChange(list);
      playChords(list);
    };
    box.append(el('h2', '', 'O usa una ya hecha'), ready, dice);
  }
}

// ===== Ventana de acordes del editor =====
function renderChordDialog() {
  const p = song.patterns[pat];
  $('chord-title').textContent = `Acordes de ${letterOf(pat)}`;
  chordPicker($('chord-body'), {
    root: song.root, scale: song.scale, chords: p.chords,
    onChange: (list) => { change(() => { p.chords = list; }); renderChordDialog(); },
  });
  for (const id of ['fill-calm', 'fill-busy']) $(id).disabled = !p.chords.some(Boolean);
}
$('chords').onclick = () => {
  chordSel = 0;
  renderChordDialog();
  $('chord-dlg').showModal();
};
function fillPattern(calm) {
  const p = song.patterns[pat];
  change(() => {
    p.n[1] = chordHarmony(p.chords, song.bar, calm);
    p.n[2] = chordBass(p.chords, song.bar, calm);
  });
  $('chord-dlg').close();
  toast('Bajo y armonía cambiados. Puedes deshacerlo.');
}
$('fill-calm').onclick = () => fillPattern(true);
$('fill-busy').onclick = () => fillPattern(false);
$('chord-close').onclick = () => $('chord-dlg').close();
$('chord-dlg').addEventListener('close', () => { stopDemo(); render(); });
