// Sintetizador de los 4 canales clásicos de Game Boy / GBA.
// Cada nota se calcula muestra a muestra. La reproducción en directo y el WAV
// usan exactamente las mismas funciones, así que suenan igual.
const Synth = (() => {
  const SR = 44100;
  const OVERSAMPLE = 4;          // suaviza el aliasing de las ondas cuadradas
  const GAIN = [0.16, 0.16, 0.2, 0.15];

  const DUTIES = [0.125, 0.25, 0.5];

  // Onda programable: 32 muestras de 4 bits (0-15), como en la consola
  const ramp = (f) => Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(15, Math.round(f(i)))));
  const WAVES = [
    { name: 'Triángulo', data: ramp((i) => (i < 16 ? i : 31 - i)) },
    { name: 'Sierra', data: ramp((i) => i / 31 * 15) },
    { name: 'Órgano', data: ramp((i) => 7.5 + 4.5 * Math.sin(i / 16 * Math.PI) + 3 * Math.sin(i / 8 * Math.PI)) },
    { name: 'Cuadrada', data: ramp((i) => (i < 16 ? 15 : 0)) },
  ];

  // Caída del volumen: cada escalón dura n/64 s (0 = la nota se mantiene)
  const DECAYS = [
    { name: 'Sostenida', n: 0 },
    { name: 'Suave', n: 5 },
    { name: 'Corta', n: 2 },
    { name: 'Punteada', n: 1 },
  ];

  // seq: [frecuencia del ruido, fotogramas de 1/60 s]; la última se mantiene
  const DRUMS = [
    { name: 'Platillo', seq: [[32768, 1]], vol: 13, n: 5 },
    { name: 'Charles ab.', seq: [[65536, 1]], vol: 9, n: 2 },
    { name: 'Charles', seq: [[65536, 1]], vol: 6, n: 1 },
    { name: 'Metal', seq: [[32768, 1]], vol: 10, n: 2, short: true },
    { name: 'Caja', seq: [[32768, 1], [16384, 2], [8192, 1]], vol: 14, n: 1 },
    { name: 'Tom', seq: [[8192, 2], [4096, 3], [2048, 1]], vol: 15, n: 2 },
    { name: 'Bombo', seq: [[8192, 1], [2048, 2], [1024, 1]], vol: 15, n: 1 },
  ];

  const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // La consola solo admite 2048 valores de frecuencia: se redondea igual
  function chipHz(f, base) {
    const x = Math.max(0, Math.min(2047, Math.round(2048 - base / f)));
    return base / (2048 - x);
  }

  // Entrada y salida de 3 ms para evitar chasquidos, y un hueco mínimo entre notas
  function smoothEdges(out, gap) {
    const end = Math.max(0, out.length - gap);
    out.fill(0, end);
    const f = Math.min(Math.round(SR * 0.003), end >> 1);
    for (let i = 0; i < f; i++) {
      out[i] *= i / f;
      out[end - 1 - i] *= i / f;
    }
    return out;
  }

  function tone(ch, midi, dur, set) {
    const isWave = ch === 2;
    const out = new Float32Array(Math.max(1, Math.round(dur * SR)));
    const base = isWave ? 65536 : 131072;
    const duty = DUTIES[set.duty] || 0.5;
    const table = WAVES[set.wave] ? WAVES[set.wave].data : WAVES[0].data;
    const mean = table.reduce((a, b) => a + b, 0) / 32;
    const pace = DECAYS[set.decay].n / 64;
    const frame = Math.round(SR / 60);
    let phase = 0;
    let inc = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / SR;
      if (i % frame === 0) {
        const bend = set.vib && t > 0.18 ? 0.22 * Math.sin(2 * Math.PI * 6 * (t - 0.18)) : 0;
        inc = chipHz(midiHz(midi + bend), base) / (SR * OVERSAMPLE);
      }
      let vol = 1;
      if (pace) {
        vol = isWave
          ? [1, 0.75, 0.5, 0.25][Math.floor(t / (pace * 4))] || 0   // niveles de volumen de la GBA
          : Math.max(0, 15 - Math.floor(t / pace)) / 15;
        if (!vol) break;
      }
      let s = 0;
      for (let k = 0; k < OVERSAMPLE; k++) {
        phase += inc;
        if (phase >= 1) phase -= 1;
        s += isWave ? (table[Math.floor(phase * 32)] - mean) / 7.5 : ((phase < duty ? 1 : 0) - duty) * 2;
      }
      out[i] = s / OVERSAMPLE * vol;
    }
    return smoothEdges(out, Math.min(Math.round(SR * 0.008), out.length >> 2));
  }

  function drum(index) {
    const d = DRUMS[index] || DRUMS[0];
    const pace = d.n / 64;
    const out = new Float32Array(Math.round(d.vol * pace * SR));
    let lfsr = 0x7fff;
    let acc = 0;
    let part = 0;
    let partEnd = d.seq[0][1] / 60;
    let bit = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / SR;
      while (part < d.seq.length - 1 && t >= partEnd) partEnd += d.seq[++part][1] / 60;
      acc += d.seq[part][0] / SR;
      let sum = 0;
      let n = 0;
      while (acc >= 1) {
        acc -= 1;
        const x = (lfsr ^ (lfsr >> 1)) & 1;
        lfsr = (lfsr >> 1) | (x << 14);
        if (d.short) lfsr = (lfsr & ~0x40) | (x << 6);
        bit = lfsr & 1;
        sum += bit ? -1 : 1;
        n++;
      }
      const s = n ? sum / n : (bit ? -1 : 1);
      out[i] = s * Math.max(0, d.vol - Math.floor(t / pace)) / 15;
    }
    return smoothEdges(out, 0);
  }

  const cache = new Map();
  // Devuelve las muestras de una nota (sin el volumen del canal)
  function note(ch, pitch, dur, set) {
    const key = ch === 3 ? `3|${pitch}`
      : [ch, pitch, dur.toFixed(4), set.duty, set.wave, set.decay, set.vib].join('|');
    let data = cache.get(key);
    if (!data) {
      if (cache.size > 300) cache.clear();
      data = ch === 3 ? drum(pitch) : tone(ch, pitch, dur, set);
      cache.set(key, data);
    }
    return data;
  }

  const channelGain = (ch, set) => (set.mute ? 0 : GAIN[ch] * set.vol / 15);

  // Velocidad real de una sección: la de la canción por su porcentaje
  const bpmOf = (song, p) => Math.round(song.bpm * p.speed / 100);

  // Mezcla la canción entera una vez. Devuelve también dónde empieza el bucle.
  function mixSong(song) {
    const parts = [];
    let time = 0;
    for (const i of song.order) {
      const p = song.patterns[i];
      const step = 60 / bpmOf(song, p) / 4;
      parts.push({ p, step, time });
      time += p.bars * song.bar * step;
    }
    const at = (t) => Math.round(t * SR);
    const mix = new Float32Array(at(time));
    for (let ch = 0; ch < 4; ch++) {
      const g = channelGain(ch, song.ch[ch]);
      if (!g) continue;
      const events = parts.flatMap(({ p, step, time: t0 }) => p.n[ch]
        .map((n) => ({ from: at(t0 + n.s * step), dur: n.l * step, p: n.p })));
      events.sort((a, b) => a.from - b.from);
      events.forEach((e, i) => {
        const data = note(ch, e.p, e.dur, song.ch[ch]);
        const limit = i + 1 < events.length ? events[i + 1].from : mix.length;
        const end = Math.min(e.from + data.length, limit, mix.length);
        for (let k = e.from; k < end; k++) mix[k] += data[k - e.from] * g;
      });
    }
    return { data: mix, loopStart: at(parts[song.loopFrom] ? parts[song.loopFrom].time : 0) };
  }

  // WAV mono de 16 bits, con el punto de bucle dentro (bloque "smpl")
  function wav(song) {
    const { data, loopStart } = mixSong(song);
    const bytes = data.length * 2;
    const v = new DataView(new ArrayBuffer(44 + bytes + 68));
    let o = 0;
    const str = (s) => { for (const c of s) v.setUint8(o++, c.charCodeAt(0)); };
    const u32 = (n) => { v.setUint32(o, n, true); o += 4; };
    const u16 = (n) => { v.setUint16(o, n, true); o += 2; };
    str('RIFF'); u32(36 + bytes + 68); str('WAVE');
    str('fmt '); u32(16); u16(1); u16(1); u32(SR); u32(SR * 2); u16(2); u16(16);
    str('data'); u32(bytes);
    for (let i = 0; i < data.length; i++) {
      v.setInt16(o, Math.max(-1, Math.min(1, data[i])) * 32767, true);
      o += 2;
    }
    str('smpl'); u32(60);
    u32(0); u32(0); u32(Math.round(1e9 / SR)); u32(60); u32(0); u32(0); u32(0); u32(1); u32(0);
    u32(0); u32(0); u32(loopStart); u32(Math.max(0, data.length - 1)); u32(0); u32(0);
    return new Blob([v.buffer], { type: 'audio/wav' });
  }

  return { SR, DUTIES, WAVES, DECAYS, DRUMS, note, channelGain, bpmOf, mixSong, wav };
})();
