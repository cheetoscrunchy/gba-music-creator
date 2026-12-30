'use strict';
// Vista de la canción entera: los cuatro canales a la vez, de izquierda a derecha.
// Solo se dibuja el trozo visible, así que da igual lo larga que sea la canción.
const ROLL_ZOOMS = [4, 9, 18];     // píxeles por semicorchea
const ROLL_TOP = 42;               // franja con las secciones y los acordes
const ROLL_DRUM = 6;               // alto de cada fila de la batería
let rollZoom = 1;
let rollSlot = -1;
let rollTouched = 0;
let roll = null;

const rollColor = (() => {
  const css = getComputedStyle(document.documentElement);
  return (name) => css.getPropertyValue(name).trim();
})();

function renderRoll() {
  const parts = [];
  let steps = 0;
  let lo = 127;
  let hi = 0;
  for (const i of song.order) {
    const p = song.patterns[i];
    parts.push({ p, i, start: steps, len: p.bars * song.bar });
    steps += p.bars * song.bar;
    for (const ch of [0, 1, 2]) for (const n of p.n[ch]) { lo = Math.min(lo, n.p); hi = Math.max(hi, n.p); }
  }
  if (lo > hi) { lo = 48; hi = 72; }
  roll = { parts, steps, lo: lo - 1, hi: hi + 1 };
  const box = $('roll');
  $('roll-space').style.width = `${steps * ROLL_ZOOMS[rollZoom]}px`;
  if (slot !== rollSlot && !pl) {
    const x = parts[slot].start * ROLL_ZOOMS[rollZoom];
    if (x < box.scrollLeft || x > box.scrollLeft + box.clientWidth - 60) box.scrollLeft = x;
  }
  rollSlot = slot;
  drawRoll();
}

// pos: { oi, step } de lo que suena ahora, o nada si está parada
function drawRoll(pos) {
  const box = $('roll');
  const w = box.clientWidth;
  const h = box.clientHeight;
  if (!roll || !w || !h) return;
  const cw = ROLL_ZOOMS[rollZoom];
  const head = pos && roll.parts[pos.oi] ? roll.parts[pos.oi].start + pos.step : -1;
  if (head >= 0 && Date.now() - rollTouched > 2000) box.scrollLeft = head * cw - w * 0.35;
  const left = box.scrollLeft;

  const cv = $('roll-canvas');
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;
  }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = rollColor('--bg');
  g.fillRect(0, 0, w, h);
  g.font = '24px m3x6, "m3x6 extra", monospace';
  g.textBaseline = 'alphabetic';

  const drumTop = h - Synth.DRUMS.length * ROLL_DRUM - 4;
  const rh = (drumTop - 6 - ROLL_TOP) / (roll.hi - roll.lo + 1);
  const rowY = (p) => ROLL_TOP + (roll.hi - p) * rh;

  // Líneas de la nota principal, para orientarse
  g.fillStyle = rollColor('--panel');
  for (let p = roll.lo; p <= roll.hi; p++) if (p % 12 === song.root) g.fillRect(0, rowY(p), w, Math.max(2, rh));

  roll.parts.forEach((part, oi) => {
    const x0 = part.start * cw - left;
    const wide = part.len * cw;
    if (x0 > w || x0 + wide < 0) return;

    // Cabecera: letra de la sección y acordes
    const now = head >= 0 ? oi === pos.oi : oi === slot;
    g.fillStyle = now ? rollColor('--line') : rollColor('--panel');
    g.fillRect(x0 + 1, 0, wide - 2, ROLL_TOP - 4);
    g.fillStyle = now ? rollColor('--accent') : rollColor('--text');
    // La letra se queda a la vista aunque el principio de la sección ya haya pasado
    g.fillText(letterOf(part.i), Math.min(Math.max(x0, 0) + 6, x0 + wide - 16), 15);
    for (let b = 0; b < part.p.bars; b++) {
      const bx = x0 + b * song.bar * cw;
      g.fillStyle = rollColor(b ? '--panel' : '--dim');
      g.fillRect(bx, b ? ROLL_TOP : 0, b ? 1 : 2, h);
      const c = part.p.chords[b];
      if (c && song.bar * cw > 54) {
        g.fillStyle = rollColor('--muted');
        g.fillText(chordName(c, song.root, song.scale), bx + 6, 33);
      }
    }
    if (oi === song.loopFrom) {
      g.fillStyle = rollColor('--c2');
      g.fillRect(x0, 0, 4, h);
    }

    for (const ch of [3, 2, 1, 0]) {
      g.globalAlpha = song.ch[ch].mute ? 0.25 : 1;
      for (const n of part.p.n[ch]) {
        const x = x0 + n.s * cw;
        const len = n.l * cw;
        if (x > w || x + len < 0) continue;
        const at = part.start + n.s;
        const sounding = head >= at && head < at + n.l;
        g.fillStyle = sounding ? rollColor('--text') : rollColor(`--c${ch}`);
        if (ch === 3) g.fillRect(x, drumTop + n.p * ROLL_DRUM, Math.max(3, len - 2), ROLL_DRUM - 1);
        else g.fillRect(x, rowY(n.p), Math.max(3, len - 1), Math.max(3, rh - 1));
      }
      g.globalAlpha = 1;
    }
  });
  g.fillStyle = rollColor('--line');
  g.fillRect(0, drumTop - 4, w, 2);
  if (head >= 0) {
    g.fillStyle = rollColor('--accent');
    g.fillRect(Math.round(head * cw - left), 0, 2, h);
  }
}

const rollTouch = () => { rollTouched = Date.now(); };
for (const ev of ['pointerdown', 'touchmove', 'wheel']) $('roll').addEventListener(ev, rollTouch, { passive: true });
$('roll').addEventListener('scroll', () => { if (!pl || playMode !== 'song') drawRoll(); });
// Tocar una sección la elige; si la canción está sonando, salta a ella
$('roll').addEventListener('click', (e) => {
  const x = e.clientX - $('roll').getBoundingClientRect().left + $('roll').scrollLeft;
  const step = x / ROLL_ZOOMS[rollZoom];
  const i = roll.parts.findIndex((p) => step >= p.start && step < p.start + p.len);
  if (i < 0) return;
  const jump = pl && playMode === 'song';
  if (jump) stop();
  slot = i;
  rollSlot = i;
  renderSong();
  if (jump) { rollTouched = 0; play(); }
});
$('roll-zoom').onclick = () => {
  const box = $('roll');
  const mid = (box.scrollLeft + box.clientWidth / 2) / ROLL_ZOOMS[rollZoom];
  rollZoom = (rollZoom + 1) % ROLL_ZOOMS.length;
  renderRoll();
  box.scrollLeft = mid * ROLL_ZOOMS[rollZoom] - box.clientWidth / 2;
  drawRoll();
};
window.addEventListener('resize', () => { if (view === 'song') drawRoll(); });
if (document.fonts) document.fonts.load('24px "m3x6 extra"', '♯').then(() => { if (view === 'song') drawRoll(); }).catch(() => {});
