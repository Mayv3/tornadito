(() => {
  "use strict";

  // ═══════════════════════════════════════════════════════════════════════
  // ÍNDICE — buscá el título en MAYÚSCULAS (Ctrl+F) para saltar a esa parte
  //  1. AUDIO                         14. CULTIVOS (render)
  //  2. PALETA DE COLORES             15. PROPS (render)
  //  3. CANVAS Y DIBUJO BASE          16. ANIMALES (render y comportamiento)
  //  4. CÁMARA Y PROYECCIÓN           17. TRÁFICO Y POBLACIÓN
  //  5. PROGRESIÓN (niveles/xp)       18. EL CAZADOR
  //  6. INTERFAZ DE SUBIDA DE NIVEL   19. EFECTOS DE CLASE
  //  7. ESTADO DEL MUNDO              20. PARTÍCULAS GENÉRICAS
  //  8. MAPA Y ZONAS                  21. CLIMA
  //  9. PROPS (definiciones)          22. HUD
  // 10. ANIMALES (definiciones)       23. BUCLE PRINCIPAL DEL JUEGO
  // 11. CIELO                        24. CONEXIÓN DE EVENTOS Y ARRANQUE
  // 12. SUELO
  // 13. EMBUDO DEL TORNADO
  // ═══════════════════════════════════════════════════════════════════════
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const pick = arr => arr[(Math.random() * arr.length) | 0];
  const el = id => document.getElementById(id);

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: AUDIO — sonido 8-bit
  // Motor de sonido: ruido estilo NES, tonos, y el generador de música metal procedural.
  // ═══════════════════════════════════════════════════════════════════════
  const Audio8 = (() => {
    let ac = null, master = null, pan = null, sfx = null;
    let roarF = null, roarG = null, rumbleG = null, whistOsc = null, whistG = null;
    let noiseBuf = null, on = false, volume = 0.55, lastBlip = 0;

    function crunchNoise(dur, holdHz, levels) {
      const sr = ac.sampleRate;
      const hold = Math.max(1, Math.round(sr / holdHz));
      const n = Math.floor(sr * dur);
      const buf = ac.createBuffer(1, n, sr);
      const d = buf.getChannelData(0);
      let v = 0, reg = 0x7f;
      for (let i = 0; i < n; i++) {
        if (i % hold === 0) {
          const bit = ((reg ^ (reg >> 1)) & 1);   // NES 15-bit LFSR taps
          reg = (reg >> 1) | (bit << 14);
          v = Math.round(((reg & 1) * 2 - 1) * Math.random() * levels) / levels;
        }
        d[i] = v;
      }
      return buf;
    }

    function pulseWave(duty) {
      const n = 24, real = new Float32Array(n), imag = new Float32Array(n);
      for (let i = 1; i < n; i++) imag[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
      return ac.createPeriodicWave(real, imag);
    }

    function boot() {
      const AC = window.AudioContext || window.webkitAudioContext;
      ac = new AC();
      master = ac.createGain(); master.gain.value = volume; master.connect(ac.destination);
      sfx = ac.createGain(); sfx.gain.value = 0; sfx.connect(master);
      pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
      pan.connect(sfx);
      noiseBuf = crunchNoise(2.5, 7800, 7);

      const roarSrc = ac.createBufferSource();
      roarSrc.buffer = noiseBuf; roarSrc.loop = true;
      roarF = ac.createBiquadFilter(); roarF.type = "bandpass"; roarF.frequency.value = 220; roarF.Q.value = 0.7;
      roarG = ac.createGain(); roarG.gain.value = 0;
      roarSrc.connect(roarF).connect(roarG).connect(pan);
      roarSrc.start();

      const rumSrc = ac.createBufferSource();
      rumSrc.buffer = noiseBuf; rumSrc.loop = true;
      const rumF = ac.createBiquadFilter(); rumF.type = "lowpass"; rumF.frequency.value = 95;
      rumbleG = ac.createGain(); rumbleG.gain.value = 0;
      rumSrc.connect(rumF).connect(rumbleG).connect(sfx);
      rumSrc.start();

      whistOsc = ac.createOscillator();
      whistOsc.setPeriodicWave(pulseWave(0.125));
      whistOsc.frequency.value = 480;
      whistG = ac.createGain(); whistG.gain.value = 0;
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.63;
      const lfoG = ac.createGain(); lfoG.gain.value = 55;
      lfo.connect(lfoG).connect(whistOsc.frequency);
      whistOsc.connect(whistG).connect(pan);
      whistOsc.start(); lfo.start();
    }

    function burst(dur, filterType, f0, f1, peak, panv) {
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = 0.6 + Math.random() * 0.8;
      const f = ac.createBiquadFilter(); f.type = filterType;
      f.frequency.setValueAtTime(f0, ac.currentTime);
      f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), ac.currentTime + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(peak, ac.currentTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
      if (p.pan) p.pan.value = clamp(panv, -1, 1);
      src.connect(f).connect(g).connect(p).connect(sfx);
      src.start(); src.stop(ac.currentTime + dur + 0.05);
    }

    function tone(f0, f1, dur, peak, panv, wave) {
      const o = ac.createOscillator();
      o.type = wave || "square";
      o.frequency.setValueAtTime(f0, ac.currentTime);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), ac.currentTime + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(peak, ac.currentTime + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
      if (p.pan) p.pan.value = clamp(panv, -1, 1);
      o.connect(g).connect(p).connect(sfx);
      o.start(); o.stop(ac.currentTime + dur + 0.05);
    }

    // — secuenciador de música: patrones de riff, línea de bajo, voz lead y batería, según el peligro —
    const M = {
      on: false, timer: null, nextT: 0, step: 0,
      bus: null, gBass: null, gArp: null, gLead: null, gPerc: null,
      w125: null, w25: null, w50: null, intensity: 0, mode: 0
    };
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    // DOOM-style chug: E pedal in straight sixteenths, answered by tritone and
    // minor-second stabs. Four bars, each with its own answer phrase.
    const E = 28;                                    // E1
    const BARS = [
      { pedal: E, answer: [null, null, null, null, E + 3, E + 5, null, null] },      // E … G-A
      { pedal: E, answer: [null, null, E + 6, E + 5, null, null, E + 3, null] },     // tritone
      { pedal: E, answer: [null, null, null, null, E + 8, E + 6, null, null] },
      { pedal: E, answer: [E + 1, null, E + 1, null, E + 3, E + 6, E + 8, E + 10] }  // chromatic climb
    ];
    // lead: the pentatonic-with-b5 wail that sits over the riff
    const LEAD = [
      [67, null, 70, 67, null, 74, 72, 67],
      [null, 67, 70, 72, 73, 72, 70, null],
      [74, null, 72, 70, null, 67, 70, null],
      [79, 77, 74, 72, 70, 67, 66, 67]
    ];
    const KICK = [0, 2, 3, 6, 8, 10, 11, 14], SNARE = [4, 12];

    // hard-clipping curve: turns the saw into a palm-muted guitar snarl
    function distCurve(amount) {
      const n = 1024, c = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * 2 - 1;
        c[i] = Math.tanh(x * amount) * 0.86;
      }
      return c;
    }

    function musicBoot() {
      M.w125 = pulseWave(0.125); M.w25 = pulseWave(0.25); M.w50 = pulseWave(0.5);
      M.bus = ac.createGain(); M.bus.gain.value = 0; M.bus.connect(master);

      // guitar chain: distortion → cabinet-ish band → mix
      M.gArp = ac.createGain(); M.gArp.gain.value = 0;
      const shaper = ac.createWaveShaper();
      shaper.curve = distCurve(9);
      shaper.oversample = "4x";
      const cab = ac.createBiquadFilter(); cab.type = "lowpass"; cab.frequency.value = 2600; cab.Q.value = 0.8;
      const cut = ac.createBiquadFilter(); cut.type = "highpass"; cut.frequency.value = 90;
      M.gArp.connect(shaper).connect(cab).connect(cut).connect(M.bus);

      M.gBass = ac.createGain(); M.gBass.gain.value = 0.5; M.gBass.connect(M.bus);
      M.gLead = ac.createGain(); M.gLead.gain.value = 0;
      const leadShaper = ac.createWaveShaper();
      leadShaper.curve = distCurve(4);
      M.gLead.connect(leadShaper).connect(M.bus);
      M.gPerc = ac.createGain(); M.gPerc.gain.value = 0; M.gPerc.connect(M.bus);
    }

    function voice(dest, wave, f0, f1, time, dur, peak) {
      const o = ac.createOscillator();
      if (typeof wave === "string") o.type = wave; else o.setPeriodicWave(wave);
      o.frequency.setValueAtTime(f0, time);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, time + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      o.connect(g).connect(dest);
      o.start(time); o.stop(time + dur + 0.02);
    }

    function drum(time, kind) {
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = kind === "hat" ? 1.9 : kind === "crash" ? 2.4 : 1;
      const f = ac.createBiquadFilter();
      f.type = kind === "hat" || kind === "crash" ? "highpass" : kind === "snare" ? "bandpass" : "lowpass";
      f.frequency.value = kind === "hat" ? 6500 : kind === "crash" ? 3800 : kind === "snare" ? 1900 : 200;
      const g = ac.createGain();
      const dur = kind === "hat" ? 0.03 : kind === "crash" ? 0.9 : kind === "snare" ? 0.13 : 0.09;
      const peak = kind === "hat" ? 0.05 : kind === "crash" ? 0.22 : kind === "snare" ? 0.36 : 0.4;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      src.connect(f).connect(g).connect(M.gPerc);
      src.start(time); src.stop(time + dur + 0.02);
      // thick kick: pitch-dropping sine under the noise transient
      if (kind === "kick") voice(M.gPerc, "sine", 145, 38, time, 0.14, 0.5);
      if (kind === "snare") voice(M.gPerc, "triangle", 240, 160, time, 0.07, 0.16);
    }

    function scheduleStep(s, time) {
      const barI = (s >> 4) & 3;
      const bar = BARS[barI];
      const b = s & 15;
      const tp = M.mode;                                   // class transpose

      // rhythm guitar: sixteenth-note chugs on the low E, with answer notes
      // punching through. Power chord = root + fifth + octave.
      const ans = bar.answer[b >> 1];
      const note = (b % 2 === 0 && ans !== null && ans !== undefined) ? ans : bar.pedal;
      const chug = note === bar.pedal;
      const dur = chug ? 0.075 : 0.15;
      voice(M.gArp, "sawtooth", hz(note + tp), 0, time, dur, chug ? 0.34 : 0.46);
      voice(M.gArp, "sawtooth", hz(note + tp + 7), 0, time, dur, 0.2);
      voice(M.gArp, "square", hz(note + tp + 12), 0, time, dur, 0.1);

      // bass doubles the riff an octave down on the eighths
      if (b % 2 === 0) voice(M.gBass, "triangle", hz(note + tp - 12), 0, time, 0.16, 0.6);

      // lead wail: pentatonic with the flat five
      if (b % 2 === 0) {
        const n = LEAD[barI][b >> 1];
        if (n !== null && n !== undefined) {
          voice(M.gLead, M.w25, hz(n + tp), 0, time, 0.22, 0.2);
          voice(M.gLead, M.w125, hz(n + tp + 12), 0, time, 0.16, 0.06);
        }
      }

      if (KICK.includes(b)) drum(time, "kick");
      if (SNARE.includes(b)) drum(time, "snare");
      if (b % 2 === 1) drum(time, "hat");
      if (b === 15 && barI === 3) drum(time, "crash");
    }

    function musicTick() {
      if (!M.on || !ac) return;
      const bpm = 138 + M.intensity * 34;              // metal tempo, pushes to ~172
      const sixteenth = (60 / bpm) / 4;
      while (M.nextT < ac.currentTime + 0.14) {
        if (M.nextT < ac.currentTime) M.nextT = ac.currentTime + 0.02;
        scheduleStep(M.step, M.nextT);
        M.nextT += sixteenth;
        M.step = (M.step + 1) & 63;
      }
    }

    function musicLayers(x) {
      if (!M.on || !ac) return;
      const now = ac.currentTime;
      const ramp = (a, b) => clamp((x - a) / (b - a), 0, 1);
      // riff and drums carry the floor; the lead only shows up when it gets bad
      M.gPerc.gain.setTargetAtTime(0.3 + 0.5 * ramp(0.05, 0.5), now, 0.5);
      M.gArp.gain.setTargetAtTime(0.28 + 0.6 * ramp(0.1, 0.7), now, 0.6);
      M.gLead.gain.setTargetAtTime(0.85 * ramp(0.45, 0.9), now, 0.7);
      M.gBass.gain.setTargetAtTime(0.5 + 0.3 * ramp(0, 0.6), now, 0.5);
    }

    return {
      get on() { return on; },
      get music() { return M.on; },
      get tension() { return M.intensity; },
      setMode(semitones) { M.mode = semitones; },
      toggleMusic() {
        if (!ac) { boot(); musicBoot(); }
        if (!M.bus) musicBoot();
        if (ac.state === "suspended") ac.resume();
        M.on = !M.on;
        M.bus.gain.setTargetAtTime(M.on ? 0.55 : 0, ac.currentTime, 0.25);
        if (M.on && !M.timer) { M.nextT = ac.currentTime + 0.06; M.timer = setInterval(musicTick, 25); }
        else if (!M.on && M.timer) { clearInterval(M.timer); M.timer = null; }
        return M.on;
      },
      toggle() {
        if (!ac) { boot(); musicBoot(); }
        on = !on;
        if (on && ac.state === "suspended") ac.resume();
        sfx.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.08);
        return on;
      },
      setVolume(v) { volume = v; if (ac) master.gain.setTargetAtTime(volume, ac.currentTime, 0.05); },
      update(pwr, near, panv, active) {
        if (!ac) return;
        M.intensity = clamp(near * 0.72 + ((pwr - 0.35) / 1.8) * 0.5, 0, 1) * (active ? 1 : 0.3);
        musicLayers(M.intensity);
        if (!on) return;
        const now = ac.currentTime;
        if (pan.pan) pan.pan.setTargetAtTime(clamp(panv, -1, 1), now, 0.12);
        const drive = active ? 1 : 0.25;
        roarF.frequency.setTargetAtTime(110 + 250 * pwr, now, 0.2);
        roarG.gain.setTargetAtTime((0.05 + 0.5 * near) * pwr * drive, now, 0.25);
        rumbleG.gain.setTargetAtTime((0.12 + 0.7 * near) * pwr * drive, now, 0.3);
        whistOsc.frequency.setTargetAtTime(360 + 340 * pwr, now, 0.3);
        whistG.gain.setTargetAtTime(0.016 * near * drive, now, 0.3);
      },
      impact(size, panv) {
        if (!on || !ac) return;
        burst(0.22 + size * 0.25, "lowpass", 1800, 120, 0.35 * size, panv);
        tone(150 * (1 + size), 38, 0.26 + size * 0.2, 0.22 * size, panv);
      },
      blip(panv, hi) {
        if (!on || !ac) return;
        const now = ac.currentTime;
        if (now - lastBlip < 0.055) return;
        lastBlip = now;
        tone(hi ? 1150 : 720, hi ? 420 : 260, 0.05, 0.05, panv);
      },
      thunder() { if (on && ac) burst(1.5, "lowpass", 420, 55, 0.3, rand(-0.5, 0.5)); },
      snap(panv) { if (on && ac) burst(0.09, "highpass", 900, 2600, 0.14, panv); },
      zap(panv) { if (on && ac) { burst(0.3, "bandpass", 3400, 700, 0.3, panv); tone(1600, 180, 0.22, 0.14, panv, "sawtooth"); } },
      bite(panv) { if (on && ac) { burst(0.16, "bandpass", 900, 220, 0.3, panv); tone(90, 44, 0.2, 0.2, panv, "triangle"); } },
      levelUp() {
        if (!on || !ac) return;
        [0, 0.09, 0.18, 0.30].forEach((d, i) => setTimeout(() => tone([523, 659, 784, 1046][i], [523, 659, 784, 1046][i], 0.16, 0.16, 0), d * 1000));
      }
    };
  })();

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: PALETA DE COLORES
  // Todos los colores del juego, agrupados por tema (cielo, cultivos, animales, ciudad, clases).
  // ═══════════════════════════════════════════════════════════════════════
  // Celeste-leaning: saturated, warm/cool contrast, dark violet outline on
  // everything so sprites stay readable against the storm.
  const P = {
    out:   "#120c1c", void: "#0c0715",
    sky0:  "#17102b", sky1: "#241a3d", sky2: "#35254f", sky3: "#4a3162",
    sky4:  "#6b3f6e", sky5: "#94526f", sky6: "#c2706b", sky7: "#e39a6f", sky8: "#f2c98a",
    cl0:   "#1e1435", cl1: "#2f2050", cl2: "#453064", cl3: "#63447d", cl4: "#8a5d90",
    soil0: "#2a1a10", soil1: "#3f2718", soil2: "#5a3822", soil3: "#7a4c2c", soil4: "#9c6538",
    grass0:"#1c3a24", grass1:"#2c5732", grass2:"#3f7a3f", grass3:"#5aa04e", grass4:"#86c95f",
    wht0:  "#6b4a18", wht1: "#a37a24", wht2: "#d9b444", wht3: "#f0dc7a", wht4: "#fff3b0",
    corn0: "#2f5a2a", corn1: "#4a8a35", corn2: "#6fb444", corn3: "#f0dc7a",
    sun0:  "#3f6b2a", sun1: "#d99a20", sun2: "#f2c53d", sun3: "#ffe97a", sun4: "#7a4a1a",
    lav0:  "#4a3a72", lav1: "#6b54a0", lav2: "#9a7ed0", lav3: "#c9b0f0",
    pmp0:  "#2c5732", pmp1: "#b4531e", pmp2: "#e0782a", pmp3: "#f2a54a",
    wood0: "#2a1a10", wood1: "#4a3020", wood2: "#6b452a", wood3: "#96683c",
    barn0: "#5a1c18", barn1: "#8a2a22", barn2: "#c2402e", barn3: "#e86a48",
    met0:  "#2a3040", met1: "#4a5468", met2: "#78859c", met3: "#b0bcd0", met4: "#e0e8f0",
    tree0: "#14261a", tree1: "#1e3a24", tree2: "#2c5732", tree3: "#3f7a3f",
    stone0:"#33304a", stone1: "#4f4a66", stone2: "#6e6890", stone3: "#9a94b8",
    cow0:  "#1a1622", cow1: "#f5ead0", cow2: "#d9a0a8",
    pig0:  "#a34a58", pig1: "#e08a94", pig2: "#f5c0c6",
    hen0:  "#c2402e", hen1: "#f5ead0", hen2: "#f2c53d",
    horse0:"#3a1f14", horse1:"#6b3a22", horse2:"#96683c",
    sheep0:"#8a7a70", sheep1:"#e8e0d0", sheep2:"#f5ead0",
    acid0: "#1e3a12", acid1: "#3f7a1e", acid2: "#6fc72a", acid3: "#b8f04a", acid4: "#e4ff9a",
    blood0:"#3a0a12", blood1:"#7a1020", blood2:"#c8203a", blood3:"#f04a5a", blood4:"#ff9aa0",
    volt0: "#1e2a6b", volt1: "#3f5cc2", volt2: "#7a9aff", volt3: "#c2d8ff", volt4: "#f0f6ff",
    shk0:  "#22303f", shk1: "#3a5068", shk2: "#5f7d96", shk3: "#93aabd", shk4: "#d0dde8",
    fun0:  "#332844", fun1: "#4b3d5e", fun2: "#6b5d80", fun3: "#8e80a0", fun4: "#b8aac8",
    dust0: "#4a3a30", dust1: "#6b5545", dust2: "#93785e",
    paper: "#f5ead0", white: "#fffbea", ink: "#120c1c", alert: "#ff5c3c", gold: "#f2c53d",
    // --- city ---
    road0: "#181624", road1: "#24222f", road2: "#302d3d", road3: "#3d3a4c",
    kerb0: "#4a4658", kerb1: "#6e6a80", kerb2: "#948fa8",
    conc0: "#2e2b3d", conc1: "#464259", conc2: "#645f7c", conc3: "#8b85a4", conc4: "#b4aecb",
    brick0:"#4a2430", brick1:"#6e3440", brick2:"#96505a",
    glass0:"#1e3a5c", glass1:"#2f5c8a", glass2:"#4e8cc2", glass3:"#8fc4e8",
    lit0:  "#8a6a20", lit1: "#f2c53d", lit2: "#ffe97a",
    neon0: "#c2208a", neon1: "#ff5cc2", neon2: "#20c2b4", neon3: "#5cffe8",
    car0:  "#2a2438", car1: "#c2402e", car2: "#3f5cc2", car3: "#3f7a3f", car4: "#e0782a",
    fire0: "#7a2010", fire1: "#d94f1e", fire2: "#f2a54a", fire3: "#ffe97a", fire4: "#fff7cc",
    skin0: "#8a5a3a", skin1: "#c28a5c", skin2: "#e8b48a",
    cloth0:"#3f5cc2", cloth1:"#c2402e", cloth2:"#3f7a3f", cloth3:"#9a7ed0", cloth4:"#f2c53d",
    // --- clases nuevas: escarcha, magma, arcoíris, tornados gemelos ---
    lava0: "#2a0a06",
    ice0:  "#173a52", ice1: "#2d6a8a", ice2: "#6fc2e8", ice3: "#c8f0ff", ice4: "#ffffff",
    rain0: "#4a1a5c", rain1: "#c22884", rain2: "#f2903d", rain3: "#f5f06a", rain4: "#8ff0ff",
    twin0: "#241a52", twin1: "#4a3f9c", twin2: "#7a8ff0", twin3: "#c2f0f5", twin4: "#9af0ff"
  };
  // — clases de tornado: color y modo musical de cada clase (ácido, shark, sangre, rayo) —
  const CLASSES = {
    normal:   { name: "Vórtice", tint: [P.fun1, P.fun2, P.fun3, P.fun4], accent: P.fun4, mode: 0 },
    acido:    { name: "Ácido", tint: [P.acid0, P.acid1, P.acid2, P.acid3], accent: P.acid3, mode: 1 },
    shark:    { name: "Shark", tint: [P.shk0, P.shk1, P.shk2, P.shk3], accent: P.shk4, mode: -2 },
    sangre:   { name: "Sangre", tint: [P.blood0, P.blood1, P.blood2, P.blood3], accent: P.blood3, mode: -1 },
    rayo:     { name: "Tormenta", tint: [P.volt0, P.volt1, P.volt2, P.volt3], accent: P.volt3, mode: 2 },
    escarcha: { name: "Escarcha", tint: [P.ice0, P.ice1, P.ice2, P.ice3], accent: P.ice4, mode: -3 },
    magma:    { name: "Magma", tint: [P.lava0, P.fire1, P.fire2, P.fire3], accent: P.fire4, mode: 3 },
    arcoiris: { name: "Arcoíris", tint: [P.rain0, P.rain1, P.rain2, P.rain3], accent: P.rain4, mode: 4 },
    gemelos:  { name: "Tornados Gemelos", tint: [P.twin0, P.twin1, P.twin2, P.twin3], accent: P.twin4, mode: -4 }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: CANVAS Y DIBUJO BASE
  // Configuración del lienzo, funciones de dibujo pixel-perfect y patrones de dithering.
  // ═══════════════════════════════════════════════════════════════════════
  const view = el("c");
  const vctx = view.getContext("2d", { alpha: false });
  const buf = document.createElement("canvas");
  let ctx = buf.getContext("2d", { alpha: false });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let W = 0, H = 0, horizon = 0, SCALE = 4, BARH = 18;

  function R(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0));
  }
  const PXL = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, 1, 1); };

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const patCache = new Map();
  function dither(color, level) {
    const lv = clamp(Math.round(level), 0, 16);
    if (lv <= 0) return null;
    const key = color + lv;
    let p = patCache.get(key);
    if (p) return p;
    const c = document.createElement("canvas");
    c.width = c.height = 4;
    const cx = c.getContext("2d");
    cx.fillStyle = color;
    for (let i = 0; i < 16; i++) if (BAYER[i] < lv) cx.fillRect(i % 4, (i / 4) | 0, 1, 1);
    p = ctx.createPattern(c, "repeat");
    patCache.set(key, p);
    return p;
  }
  function ditherRect(x, y, w, h, color, level) {
    const p = dither(color, level);
    if (!p) return;
    ctx.fillStyle = p;
    ctx.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0));
  }
  function ditherEllipse(cx, cy, rx, ry, color, level) {
    const p = dither(color, level);
    if (!p || rx < 1) return;
    ctx.fillStyle = p;
    const r = Math.max(1, ry | 0);
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.sqrt(Math.max(0, 1 - (dy / (ry || 1)) ** 2)) * rx;
      if (w < 0.5) continue;
      ctx.fillRect((cx - w) | 0, (cy + dy) | 0, Math.max(1, (w * 2) | 0), 1);
    }
  }
  // filled rect with a 1px outline — the Celeste sprite look
  function box(x, y, w, h, fill, line) {
    R(x - 1, y - 1, w + 2, h + 2, line || P.out);
    R(x, y, w, h, fill);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: CÁMARA Y PROYECCIÓN
  // Perspectiva falsa 3D: convierte coordenadas del mundo a pantalla y viceversa.
  // ═══════════════════════════════════════════════════════════════════════
  const cam = { x: 0, shake: 0 };
  let follow = true, zoomPref = 4;
  const addShake = a => { cam.shake = Math.min(5, cam.shake + a); };

  const persp = z => Math.pow(1 - z, 1.7);
  const groundY = z => horizon + (H - BARH - horizon) * persp(z);
  const scaleAt = z => 0.14 + 0.86 * persp(z);
  const screenX = (x, z) => W / 2 + (x - cam.x) * scaleAt(z);
  const worldAt = (sx, z) => cam.x + (sx - W / 2) / scaleAt(z);

  function resize() {
    SCALE = clamp(zoomPref, 2, 8);
    W = Math.ceil(innerWidth / SCALE);
    H = Math.ceil(innerHeight / SCALE);
    buf.width = W; buf.height = H;
    view.width = Math.round(W * SCALE);
    view.height = Math.round(H * SCALE);
    ctx = buf.getContext("2d", { alpha: false });
    ctx.imageSmoothingEnabled = false;
    vctx.imageSmoothingEnabled = false;
    BARH = 18;
    horizon = Math.round((H - BARH) * 0.44);
    patCache.clear();
    buildSkyBands();
    buildTitle();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: PROGRESIÓN — niveles, experiencia y habilidades
  // Árbol de skills por clase, cálculo de estadísticas derivadas y subida de experiencia.
  // ═══════════════════════════════════════════════════════════════════════
  const SKILLS = {
    // generic branch — always offered whatever the class
    gen: [
      { id: "ancho", name: "Envergadura", max: 5, desc: "+18% radio de succión." },
      { id: "veloz", name: "Ímpetu", max: 5, desc: "+14% velocidad de avance." },
      { id: "succion", name: "Corriente", max: 5, desc: "Los cultivos se doblan y ceden desde más lejos." },
      { id: "erudito", name: "Registro", max: 3, desc: "+25% experiencia de todo." },
      { id: "subvort", name: "Multivórtice", max: 3, desc: "+1 subvórtice de succión." },
      { id: "coloso", name: "Coloso", max: 3, desc: "+12% altura y potencia del embudo." },
      { id: "divino", name: "Rayos Divinos", max: 1, desc: "Thor invoca 3 rayos pasivos que caen del cielo cada cierto tiempo." },
      { id: "burger", name: "Lluvia de Hamburguesas", max: 1, desc: "Llueven hamburguesas cada tanto e invocan más gente." },
      { id: "lunaexplo", name: "Luna Explosiva", max: 1, desc: "La luna se pone de tu lado y dispara rayos láser cada cierto tiempo." }
    ],
    acido: [
      { id: "a_lluvia", name: "Lluvia corrosiva", max: 3, desc: "Gotas de ácido caen del embudo y disuelven cultivos." },
      { id: "a_charco", name: "Charcos", max: 2, desc: "El ácido se queda en el suelo y sigue comiendo campo.", req: ["a_lluvia", 1] },
      { id: "a_espora", name: "Esporas", max: 3, desc: "Escupe esporas que estallan al tocar una estructura." },
      { id: "a_niebla", name: "Niebla tóxica", max: 2, desc: "Halo verde: +30% radio contra cultivos.", req: ["a_espora", 1] },
      { id: "a_corros", name: "Corrosión", max: 2, desc: "+60% experiencia por estructura disuelta." },
      { id: "a_geiser", name: "Géiser", max: 1, desc: "Chorros de ácido salen del suelo en la base.", req: ["a_charco", 1] },
      { id: "a_monstruo", name: "Monstruos Ácidos", max: 3, desc: "Invoca monstruos de ácido que atacan y devoran gente." },
      { id: "a_nieblaexp", name: "Niebla Explosiva", max: 1, desc: "La niebla tóxica se vuelve explosiva y destruye más.", req: ["a_niebla", 1] },
      { id: "a_multiplic", name: "Ácido Multiplicativo", max: 1, desc: "Lo que el ácido toca se convierte en más ácido y sigue destruyendo." }
    ],
    shark: [
      { id: "s_cardumen", name: "Cardumen", max: 3, desc: "+2 tiburones orbitando el embudo." },
      { id: "s_mordisco", name: "Mordisco", max: 2, desc: "Los tiburones destrozan lo que tocan.", req: ["s_cardumen", 1] },
      { id: "s_salto", name: "Salto", max: 2, desc: "Saltan fuera del embudo en arco y vuelven." },
      { id: "s_frenesi", name: "Frenesí", max: 2, desc: "Cada presa acelera el tornado unos segundos." },
      { id: "s_mega", name: "Megalodón", max: 1, desc: "Un tiburón enorme que traga estructuras enteras.", req: ["s_mordisco", 1] },
      { id: "s_dientes", name: "Dentellada", max: 2, desc: "Dientes sueltos siegan el trigo alrededor." },
      { id: "s_boomer", name: "Boomerang", max: 2, desc: "Los tiburones salen disparados y vuelven rompiendo también a la vuelta.", req: ["s_salto", 1] },
      { id: "s_element", name: "Tiburones Elementales", max: 1, desc: "Los tiburones se vuelven elementales y sus mordiscos hacen más destrozo." },
      { id: "s_ancest", name: "Tiburones Ancestrales", max: 1, desc: "Llueven tiburones cada cierto tiempo que explotan al tocar el suelo." }
    ],
    sangre: [
      { id: "b_hemo", name: "Hemorragia", max: 3, desc: "Lluvia carmesí que marchita el cultivo que toca." },
      { id: "b_vampiro", name: "Vampírico", max: 2, desc: "+80% experiencia por animal absorbido." },
      { id: "b_coagulo", name: "Coágulos", max: 3, desc: "Lanza coágulos que revientan al aterrizar." },
      { id: "b_marea", name: "Marea roja", max: 2, desc: "Tiñe el suelo; sobre tierra teñida ganas radio.", req: ["b_hemo", 1] },
      { id: "b_furia", name: "Furia", max: 2, desc: "Cuanto más destruís, más rápido vas (el impulso decae solo)." },
      { id: "b_carnic", name: "Carnicería", max: 1, desc: "Los animales estallan y arrastran a los vecinos.", req: ["b_vampiro", 1] },
      { id: "b_murcielago", name: "Tormenta de Murciélagos", max: 1, desc: "Un enjambre aparte junta más sangre y destruye alrededor." },
      { id: "b_absorcion", name: "Absorción de Sangre", max: 1, desc: "Todo ser con sangre es absorbido y refuerza tu Furia.", req: ["b_furia", 1] },
      { id: "b_infeccion", name: "Infección Sanguínea", max: 1, desc: "Cada salpicadura genera más salpicaduras alrededor, que también absorben." }
    ],
    rayo: [
      { id: "r_descarga", name: "Descarga", max: 3, desc: "Invoca rayos que caen junto al embudo." },
      { id: "r_cadena", name: "Cadena", max: 2, desc: "Cada rayo salta a 2 objetivos más.", req: ["r_descarga", 1] },
      { id: "r_ioniza", name: "Ionización", max: 2, desc: "El suelo golpeado queda cargado y da experiencia." },
      { id: "r_seca", name: "Tormenta seca", max: 3, desc: "Los rayos caen mucho más seguido." },
      { id: "r_impacto", name: "Impacto directo", max: 2, desc: "Los rayos revientan edificios de un golpe.", req: ["r_descarga", 2] },
      { id: "r_fulgor", name: "Fulgor", max: 1, desc: "Cada rayo lanza una onda que arrasa el campo.", req: ["r_cadena", 1] },
      { id: "r_destello", name: "Destellante", max: 1, desc: "Cada tanto un haz de luz genera una onda expansiva que destruye alrededor." },
      { id: "r_rebote", name: "Rebote", max: 1, desc: "Los rayos que impactan seres vivos rebotan entre ellos." },
      { id: "r_explo", name: "Explosiva", max: 1, desc: "Los rayos que destruyen un objeto generan una explosión que arrasa alrededor." }
    ],
    escarcha: [
      { id: "h_ventisca", name: "Ventisca", max: 3, desc: "Viento helado: +radio de succión contra cultivos." },
      { id: "h_cristal", name: "Cristalización", max: 3, desc: "Lo que destruís queda congelado: +experiencia por estructura." },
      { id: "h_carambano", name: "Carámbanos", max: 2, desc: "Lanza carámbanos afilados que empalan estructuras a distancia.", req: ["h_cristal", 1] },
      { id: "h_permafrost", name: "Permafrost", max: 2, desc: "El suelo que pisás queda congelado y frena lo que lo cruza." },
      { id: "h_granizo", name: "Granizada", max: 3, desc: "Granizo cae del embudo dañando estructuras y animales." },
      { id: "h_absoluto", name: "Cero Absoluto", max: 2, desc: "Lo congelado tiene chance de estallar en esquirlas.", req: ["h_permafrost", 1] },
      { id: "h_glaciar", name: "Glaciar Ancestral", max: 1, desc: "Un glaciar arrastra detrás del tornado, congelando el camino." },
      { id: "h_blizzard", name: "Ventisca Eterna", max: 1, desc: "Tormenta de nieve permanente: granizadas mucho más grandes." },
      { id: "h_dragon", name: "Dragón de Hielo", max: 1, desc: "Un dragón de hielo sobrevuela y congela zonas lejanas." }
    ],
    magma: [
      { id: "m_lava", name: "Rastro de Lava", max: 3, desc: "Deja un camino de lava que quema cultivo y estructuras." },
      { id: "m_ascuas", name: "Lluvia de Ascuas", max: 3, desc: "Caen ascuas del embudo que prenden fuego cerca." },
      { id: "m_piroclasto", name: "Piroclasto", max: 2, desc: "Lo que arde da más experiencia al ser destruido.", req: ["m_ascuas", 1] },
      { id: "m_geiser", name: "Géiser de Magma", max: 2, desc: "Chorros de magma emergen del suelo dañando en área." },
      { id: "m_corteza", name: "Corteza Fundida", max: 3, desc: "El calor derrite cultivo cercano sin tocarlo." },
      { id: "m_erupcion", name: "Erupción", max: 2, desc: "El embudo lanza rocas ardientes hacia estructuras cercanas.", req: ["m_geiser", 1] },
      { id: "m_volcan", name: "Volcán Andante", max: 1, desc: "El tornado se vuelve un rato un volcán que arrasa alrededor." },
      { id: "m_meteoro", name: "Lluvia de Meteoros", max: 1, desc: "Meteoritos caen del cielo e impactan zonas al azar." },
      { id: "m_nucleo", name: "Núcleo Fundido", max: 1, desc: "El centro es magma puro: +potencia del embudo." }
    ],
    arcoiris: [
      { id: "ar_prisma", name: "Prisma", max: 3, desc: "Destellos que marean: +radio de succión contra cultivos." },
      { id: "ar_confeti", name: "Confeti Explosivo", max: 3, desc: "Chance de experiencia triple al destruir una estructura." },
      { id: "ar_doble", name: "Doble Arcoíris", max: 2, desc: "Un segundo arco duplica el radio de los efectos de color.", req: ["ar_prisma", 1] },
      { id: "ar_suerte", name: "Suerte del Duende", max: 2, desc: "Chance de experiencia triple en cualquier fuente." },
      { id: "ar_caos", name: "Caos Cromático", max: 3, desc: "Cada estructura destruida estalla en un color al azar." },
      { id: "ar_fiesta", name: "Fiesta Permanente", max: 2, desc: "Aparecen animales y gente extra atraídos por la fiesta.", req: ["ar_suerte", 1] },
      { id: "ar_unicornio", name: "Estampida de Unicornios", max: 1, desc: "Unicornios arrasan una franja de cultivo cada tanto." },
      { id: "ar_potedeoro", name: "Pote de Oro", max: 1, desc: "Cada tanto aparece un pote de oro: explosión de experiencia." },
      { id: "ar_caostotal", name: "Caos Total", max: 1, desc: "Caos Cromático se activa siempre, no por chance.", req: ["ar_caos", 1] }
    ],
    gemelos: [
      { id: "t_division", name: "División", max: 3, desc: "Un segundo embudo más chico orbita cerca y también succiona." },
      { id: "t_sincronia", name: "Sincronía", max: 3, desc: "El gemelo orbita más rápido y cubre más terreno.", req: ["t_division", 1] },
      { id: "t_espejo", name: "Espejo", max: 2, desc: "El gemelo succiona mucho más seguido.", req: ["t_division", 1] },
      { id: "t_resonancia", name: "Resonancia", max: 2, desc: "Al acercarse, los dos tornados generan una onda que destruye alrededor." },
      { id: "t_vinculo", name: "Vínculo", max: 3, desc: "Parte de la experiencia del gemelo refuerza tu estabilidad." },
      { id: "t_fusion", name: "Fusión Momentánea", max: 2, desc: "Cada tanto ambos tornados se fusionan un instante, mucho más fuertes.", req: ["t_resonancia", 1] },
      { id: "t_trillizos", name: "Trillizos", max: 1, desc: "Aparece un tercer tornado gemelo, más chico pero igual de letal." },
      { id: "t_fusiontot", name: "Fusión Total", max: 1, desc: "La fusión momentánea se vuelve permanente." },
      { id: "t_eco", name: "Eco Infinito", max: 1, desc: "Cada estructura que destruye el principal, el gemelo la repite con retraso." }
    ]
  };

  const G = {
    level: 1, xp: 0, xpNext: 55, cls: "normal", ranks: {},
    kills: 0, propsLost: 0, animals: 0, uprooted: 0, track: 0,
    cars: 0, people: 0, chasers: 0,
    stability: 100, hitFlash: 0,
    pendingLevels: 0, frenzy: 0, fusion: 0, fury: 0
  };
  const rank = id => G.ranks[id] || 0;

  // derived stats — recomputed whenever a skill lands
  const S = {};
  function recompute() {
    S.radius = (1 + 0.18 * rank("ancho")) * (1 + 0.06 * (G.level - 1));
    S.power = 0.75 + 0.055 * (G.level - 1) + 0.12 * rank("coloso");
    // player-driven now: this is the top speed WASD can reach, not autopilot
    S.speed = (26 + 2.2 * (G.level - 1)) * (1 + 0.14 * rank("veloz")) * (1 + G.frenzy * 0.5);
    if (G.cls === "magma" && rank("m_nucleo")) S.power *= 1.25;
    if (G.cls === "gemelos" && G.fusion) { S.power *= 1.6; S.radius *= 1.4; }
    S.pull = 300 * (1 + 0.22 * rank("succion"));
    S.xpMult = 1 + 0.25 * rank("erudito");
    S.cropRadius = S.radius * (1 + 0.3 * rank("a_niebla") * 0.5);
    S.subs = (S.power < 0.9 ? 1 : S.power < 1.2 ? 2 : 3) + rank("subvort");
    seedSubs();
    Audio8.setMode(CLASSES[G.cls].mode);
  }

  function addXp(n) {
    if (G.cls === "arcoiris" && rank("ar_suerte") && Math.random() < 0.08 * rank("ar_suerte")) n *= 3;
    G.xp += n * S.xpMult;
    while (G.xp >= G.xpNext) {
      G.xp -= G.xpNext;
      G.level++;
      G.xpNext = Math.round(G.xpNext * 1.90 + 80);
      G.pendingLevels++;
    }
    if (G.pendingLevels > 0 && !levelUpOpen) openLevelUp();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: INTERFAZ DE SUBIDA DE NIVEL
  // Construye y maneja las tarjetas de elección al subir de nivel o elegir clase.
  // ═══════════════════════════════════════════════════════════════════════
  const luRoot = el("levelup"), luCards = el("lu-cards"), luTitle = el("lu-title"), luSub = el("lu-sub");
  let levelUpOpen = false, luChoices = [];

  function available() {
    if (G.cls === "normal") {
      return Object.keys(CLASSES).filter(k => k !== "normal").map(k => ({
        kind: "class", id: k, name: "Tornado " + CLASSES[k].name, color: CLASSES[k].accent,
        desc: {
          acido: "Embudo corrosivo. Disuelve cultivo y estructura. Rama: lluvia, esporas, charcos.",
          shark: "Tiburones orbitando dentro del vórtice. Rama: cardumen, mordisco, megalodón.",
          sangre: "Vórtice carmesí que se ceba con los animales. Rama: hemorragia, coágulos, furia.",
          rayo: "Invoca rayos desde la pared de nube. Rama: descarga, cadena, impacto.",
          escarcha: "Embudo helado que ralentiza y congela. Rama: ventisca, permafrost, granizo.",
          magma: "Deja un rastro ardiente que quema todo. Rama: lava, ascuas, géiser.",
          arcoiris: "Caos festivo y experiencia al azar. Rama: prisma, confeti, fiesta.",
          gemelos: "Un segundo embudo te acompaña y succiona. Rama: división, resonancia, fusión."
        }[k]
      }));
    }
    const pool = SKILLS.gen.concat(SKILLS[G.cls] || []);
    return pool.filter(s => {
      if (rank(s.id) >= s.max) return false;
      if (s.req && rank(s.req[0]) < s.req[1]) return false;
      return true;
    }).map(s => ({
      kind: "skill", id: s.id, name: s.name, desc: s.desc, max: s.max,
      color: SKILLS.gen.includes(s) ? P.gold : CLASSES[G.cls].accent
    }));
  }

  function openLevelUp() {
    const opts = available();
    if (!opts.length) { G.pendingLevels = 0; return; }
    levelUpOpen = true;
    luChoices = [];
    const bag = opts.slice();
    const n = Math.min(G.cls === "normal" ? 4 : 3, bag.length);
    for (let i = 0; i < n; i++) luChoices.push(bag.splice((Math.random() * bag.length) | 0, 1)[0]);

    luTitle.textContent = G.cls === "normal" ? "ELIGE TU CLASE" : "NIVEL " + G.level;
    luSub.textContent = G.cls === "normal"
      ? "La clase es única: las demás ramas quedan cerradas para siempre"
      : "Rama de " + CLASSES[G.cls].name + " · mejoras restantes: " + (opts.length);

    luCards.innerHTML = "";
    luChoices.forEach((c, i) => {
      const b = document.createElement("button");
      b.className = "lu-card";
      b.type = "button";
      b.style.borderLeftColor = c.color;
      const rk = c.kind === "skill" ? `<span class="lu-rank">RANGO ${rank(c.id) + 1} / ${c.max}</span>` : `<span class="lu-rank">CLASE ÚNICA</span>`;
      b.innerHTML = `<span class="lu-key">[${i + 1}]</span><span class="lu-name" style="color:${c.color}">${c.name}</span><span class="lu-desc">${c.desc}</span>${rk}`;
      b.addEventListener("click", () => choose(i));
      luCards.appendChild(b);
    });
    luRoot.hidden = false;
    luCards.firstChild && luCards.firstChild.focus();
    Audio8.levelUp();
  }

  function choose(i) {
    const c = luChoices[i];
    if (!c) return;
    if (c.kind === "class") {
      G.cls = c.id;
      classIntro();
    } else {
      G.ranks[c.id] = rank(c.id) + 1;
      onSkill(c.id);
    }
    G.pendingLevels--;
    levelUpOpen = false;
    luRoot.hidden = true;
    recompute();
    if (G.pendingLevels > 0) setTimeout(openLevelUp, 120);
  }

  function onSkill(id) {
    if (id === "s_cardumen" || id === "s_mega") seedSharks();
    if (id === "t_trillizos") seedTwins();
  }

  function classIntro() {
    seedSharks();
    seedTwins();
    for (let i = 0; i < 40; i++) {
      puffs.push({ x: rand(0, W), y: rand(horizon, H - BARH), r: rand(2, 6), life: 1, v: rand(6, 14), c: CLASSES[G.cls].accent });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: ESTADO DEL MUNDO — tornado y entidades
  // Variables globales del tornado, listas de entidades activas y sub-vórtices.
  // ═══════════════════════════════════════════════════════════════════════
  const T = { x: 0, z: 0.62, dir: 1, vx: 0, vz: 0 };
  let paused = false, t = 0;
  const subs = [], sharks = [], twins = [];
  let stalks = [], props = [], animals = [], debris = [], flung = [], puffs = [],
      birds = [], specks = [], drips = [], pools = [], strikes = [], clots = [],
      cars = [], people = [], chasers = [], canisters = [], frost = [], lava = [];
  const keys = Object.create(null);
  let flash = 0, flashNext = 4, thunderIn = 0, bolt = null, boltT = 0;
  let dripT = 0, strikeT = 0, sporeT = 0, clotT = 0, legT = 0, genT1 = 0, genT2 = 0, genT3 = 0;

  const funnelR = h => 24 + Math.pow(h / 620, 1.9) * 330;
  const funnelTop = () => horizon - (H - BARH) * (0.36 + 0.04 * rank("coloso"));
  const tor = () => ({ x: screenX(T.x, T.z), y: groundY(T.z), s: scaleAt(T.z) });

  function seedSubs() {
    subs.length = 0;
    for (let i = 0; i < S.subs; i++) subs.push({ a: (i / S.subs) * Math.PI * 2, r: rand(0.55, 1), w: rand(0.85, 1.25) });
  }

  function seedSharks() {
    sharks.length = 0;
    if (G.cls !== "shark") return;
    const n = 2 + 2 * rank("s_cardumen");
    for (let i = 0; i < n; i++) sharks.push({ a: (i / n) * Math.PI * 2, h: rand(40, 400), vh: rand(-20, 40), big: false, leap: null });
    if (rank("s_mega")) sharks.push({ a: 0, h: 150, vh: 10, big: true, leap: null });
  }

  function seedTwins() {
    twins.length = 0;
    if (G.cls !== "gemelos") return;
    twins.push({ a: 0 });
    if (rank("t_trillizos")) twins.push({ a: Math.PI });
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: MAPA Y ZONAS
  // Ciclo de zonas (campo / afueras / granja) y qué cultivo u objeto corresponde a cada punto del mapa.
  // ═══════════════════════════════════════════════════════════════════════
  // The world runs in 2600-unit zones on a fixed cycle, so the storm crosses
  // open fields, then the outskirts, then straight through the working farm.
  const ZONE_CYCLE = ["campo", "campo", "campo", "afueras", "granja", "granja", "afueras"];
  const ZONE_W = 2600;
  const ZONE_NAME = { campo: "CAMPO", afueras: "HUERTA", granja: "HACIENDA" };
  const zoneIndex = x => Math.floor(x / ZONE_W);
  const zoneOf = i => ZONE_CYCLE[((i % ZONE_CYCLE.length) + ZONE_CYCLE.length) % ZONE_CYCLE.length];
  const zoneAt = x => zoneOf(zoneIndex(x));
  const hash1 = n => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

  // inverse perspective: which depth is drawn at this scanline
  function zAtY(y) {
    const p = clamp((y - horizon) / Math.max(1, (H - BARH - horizon)), 0, 1);
    return 1 - Math.pow(p, 1 / 1.7);
  }

  // ground cover per zone
  const CROP_KINDS = ["trigo", "maiz", "girasol", "lavanda", "calabaza", "cebada"];
  const SUBURB_KINDS = ["seto", "cesped", "buzon", "trigo", "girasol", "banco"];
  const FARM_EDGE = ["valla_baja", "abrevadero", "fardo", "espantapajaros", "cesped"];
  const PLOT_W = 300, EDGE_W = 34;

  function cropAt(x) {
    const z = zoneAt(x);
    if (z === "granja") {
      const plot = Math.floor(x / PLOT_W);
      const local = ((x % PLOT_W) + PLOT_W) % PLOT_W;
      if (local < EDGE_W) return FARM_EDGE[(hash1(plot * 7.3) * FARM_EDGE.length) | 0];
      return CROP_KINDS[(hash1(plot) * CROP_KINDS.length) | 0];   // un solo cultivo por parcela
    }
    if (z === "afueras") return SUBURB_KINDS[(hash1(Math.floor(x / 90)) * SUBURB_KINDS.length) | 0];
    const band = Math.floor(x / 620);
    return CROP_KINDS[(hash1(band) * CROP_KINDS.length) | 0];
  }

  // where the street surface sits, in depth
  const ROAD_Z0 = 0.30, ROAD_Z1 = 0.56;

  const CROP_DEF = {
    trigo:    { h: [9, 16], stem: [P.wht0, P.wht1], head: [P.wht2, P.wht3, P.wht4], xp: 1 },
    cebada:   { h: [8, 13], stem: [P.wht0, P.wht1], head: [P.wht1, P.wht2, P.wht3], xp: 1 },
    maiz:     { h: [17, 26], stem: [P.corn0, P.corn1], head: [P.corn2, P.corn3, P.wht4], xp: 2 },
    girasol:  { h: [13, 21], stem: [P.sun0, P.corn1], head: [P.sun1, P.sun2, P.sun3], xp: 2 },
    lavanda:  { h: [7, 12], stem: [P.lav0, P.grass1], head: [P.lav1, P.lav2, P.lav3], xp: 1 },
    calabaza: { h: [4, 8], stem: [P.pmp0, P.grass2], head: [P.pmp1, P.pmp2, P.pmp3], xp: 3 },
    // farm/street furniture: drawn as sprites, not stalks
    vacio:    { h: [1, 1], stem: [P.soil2, P.soil2], head: [P.soil2, P.soil2, P.soil3], xp: 0, sprite: "none" },
    cesped:   { h: [2, 4], stem: [P.grass1, P.grass2], head: [P.grass2, P.grass3, P.grass4], xp: 1 },
    seto:     { h: [4, 6], stem: [P.tree1, P.tree2], head: [P.tree2, P.tree3, P.grass3], xp: 2, sprite: "seto" },
    banco:    { h: [3, 4], stem: [P.wood1, P.wood2], head: [P.wood2, P.wood3, P.met2], xp: 3, sprite: "banco" },
    buzon:    { h: [4, 5], stem: [P.met1, P.met2], head: [P.volt1, P.volt2, P.white], xp: 3, sprite: "buzon" },
    valla_baja:     { h: [3, 4], stem: [P.wood1, P.wood2], head: [P.wood2, P.wood3, P.paper], xp: 3, sprite: "valla_baja" },
    abrevadero:     { h: [3, 4], stem: [P.wood1, P.wood2], head: [P.wood2, P.wood3, P.volt2], xp: 3, sprite: "abrevadero" },
    fardo:          { h: [3, 5], stem: [P.wht0, P.wht1], head: [P.wht1, P.wht2, P.wht3], xp: 3, sprite: "fardo" },
    espantapajaros: { h: [7, 9], stem: [P.wood1, P.wood2], head: [P.cloth1, P.wht2, P.paper], xp: 5, sprite: "espantapajaros" }
  };

  function newStalk(z, x) {
    const tidy = zoneAt(x) === "granja";
    if (tidy) x = Math.round(x / 7) * 7;                       // hileras alineadas
    const kind = cropAt(x);
    const def = CROP_DEF[kind];
    const hm = (def.h[0] + def.h[1]) / 2;
    return {
      x, z, kind,
      h: tidy ? hm + rand(-1, 1) : rand(def.h[0], def.h[1]),   // altura pareja = cultivo cuidado
      lean: rand(-0.12, 0.12) * (tidy ? 0.25 : 1),
      tone: (Math.random() * 3) | 0, sway: Math.random() * Math.PI * 2
    };
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: PROPS — definiciones
  // Catálogo de estructuras rurales y de granja (postes, casas, graneros, corrales...) y su probabilidad de aparición.
  // ═══════════════════════════════════════════════════════════════════════
  const PROP_KINDS = [
    { k: "poste", z: [0.30, 0.55], w: 3, xp: 6 },
    { k: "valla", z: [0.20, 0.60], w: 4, xp: 4 },
    { k: "bala", z: [0.15, 0.72], w: 4, xp: 5 },
    { k: "arbol", z: [0.55, 0.85], w: 3, xp: 9 },
    { k: "casa", z: [0.60, 0.86], w: 2, xp: 40 },
    { k: "granero", z: [0.62, 0.86], w: 2, xp: 45 },
    { k: "silo", z: [0.66, 0.88], w: 1, xp: 38 },
    { k: "molino", z: [0.70, 0.90], w: 1, xp: 55 },
    { k: "invernadero", z: [0.55, 0.80], w: 1, xp: 30 },
    { k: "torre", z: [0.68, 0.90], w: 1, xp: 34 },
    { k: "tractor", z: [0.30, 0.62], w: 2, xp: 22 },
    { k: "establo", z: [0.58, 0.84], w: 1, xp: 36 }
  ];
  const FARM_PROPS = [
    { k: "granero",     z: [0.60, 0.88], w: 4, xp: 45 },
    { k: "establo",     z: [0.56, 0.84], w: 4, xp: 36 },
    { k: "corral",      z: [0.44, 0.78], w: 4, xp: 30 },
    { k: "silo",        z: [0.64, 0.90], w: 3, xp: 38 },
    { k: "gallinero",   z: [0.40, 0.72], w: 3, xp: 18 },
    { k: "pajar",       z: [0.30, 0.70], w: 3, xp: 20 },
    { k: "tractor",     z: [0.30, 0.62], w: 3, xp: 22 },
    { k: "remolque",    z: [0.26, 0.55], w: 3, xp: 16 },
    { k: "valla",       z: [0.20, 0.60], w: 4, xp: 4 },
    { k: "invernadero", z: [0.55, 0.80], w: 2, xp: 30 },
    { k: "torre",       z: [0.68, 0.90], w: 2, xp: 34 },
    { k: "casa",        z: [0.60, 0.86], w: 2, xp: 40 },
    { k: "molino",      z: [0.70, 0.90], w: 1, xp: 55 }
  ];
  const SUBURB_PROPS = ["casa", "valla", "arbol", "poste", "invernadero", "tractor", "gallinero", "corral", "remolque"];

  const PROP_XP = {};
  PROP_KINDS.concat(FARM_PROPS).forEach(p => PROP_XP[p.k] = p.xp);

  const POOL_RURAL = [], POOL_FARM = [], POOL_SUB = [];
  PROP_KINDS.forEach(p => { for (let i = 0; i < p.w; i++) POOL_RURAL.push(p); });
  FARM_PROPS.forEach(p => { for (let i = 0; i < p.w; i++) POOL_FARM.push(p); });
  PROP_KINDS.concat(FARM_PROPS).forEach(p => { if (SUBURB_PROPS.includes(p.k)) POOL_SUB.push(p); });

  function spawnProp(x) {
    const zone = zoneAt(x);
    const pool = zone === "granja" ? POOL_FARM : zone === "afueras" ? POOL_SUB : POOL_RURAL;
    const kind = pool[(Math.random() * pool.length) | 0];
    props.push({ kind: kind.k, x, z: rand(kind.z[0], kind.z[1]), seed: Math.random(), lean: 0, dead: false, spin: 0 });
    props.sort((a, b) => b.z - a.z);
    if (kind.k === "corral") {
      for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) spawnAnimal(x + rand(-14, 14));
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: ANIMALES — definiciones
  // Catálogo de animales, sus colores y el spawner que puebla el campo.
  // ═══════════════════════════════════════════════════════════════════════
  const ANIMALS = {
    vaca:    { w: 7, h: 5, xp: 12, body: P.cow1, dark: P.cow0, extra: P.cow2 },
    oveja:   { w: 5, h: 4, xp: 10, body: P.sheep1, dark: P.sheep0, extra: P.sheep2 },
    cerdo:   { w: 5, h: 4, xp: 10, body: P.pig1, dark: P.pig0, extra: P.pig2 },
    gallina: { w: 3, h: 3, xp: 6, body: P.hen1, dark: P.hen0, extra: P.hen2 },
    caballo: { w: 7, h: 6, xp: 14, body: P.horse1, dark: P.horse0, extra: P.horse2 }
  };
  const ANIMAL_KINDS = Object.keys(ANIMALS);

  function spawnAnimal(x) {
    const kind = pick(ANIMAL_KINDS);
    animals.push({ kind, x, z: rand(0.25, 0.78), vx: rand(-8, 8), ph: Math.random() * 6, panic: 0 });
  }

  function plantField() {
    stalks = []; debris = []; flung = []; puffs = []; props = []; birds = []; specks = [];
    animals = []; drips = []; pools = []; strikes = []; clots = []; frost = []; lava = [];
    cars = []; people = []; chasers = []; canisters = [];
    T.x = 0; cam.x = -W * 0.18;
    const count = clamp(Math.round(W * 2.4), 600, 2600);
    for (let i = 0; i < count; i++) {
      const z = Math.pow(Math.random(), 0.5);
      stalks.push(newStalk(z, worldAt(rand(-20, W + 20), z)));
    }
    stalks.sort((a, b) => b.z - a.z);
    for (let i = 0; i < 26; i++) spawnProp(worldAt(rand(-120, W + 120), 0.5));
    for (let i = 0; i < 20; i++) spawnAnimal(worldAt(rand(-40, W + 40), 0.5));
    for (let i = 0; i < 220; i++) {
      const z = Math.random();
      specks.push({ x: worldAt(rand(0, W), z), z, c: Math.random() < 0.5 ? P.soil1 : P.soil3 });
    }
    for (let i = 0; i < 8; i++) birds.push({ x: worldAt(rand(0, W), 0.9), y: rand(14, horizon - 20), z: 0.9, ph: Math.random() * 6 });
    for (let i = 0; i < 10; i++) spawnCar(worldAt(rand(-200, W + 200), 0.45));
    for (let i = 0; i < 16; i++) spawnPerson(worldAt(rand(-100, W + 100), 0.45));
    seedSubs(); seedSharks(); seedTwins();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: CIELO
  // Bandas de color del cielo, nubes de fondo y la pared de nubes del embudo.
  // ═══════════════════════════════════════════════════════════════════════
  let skyBands = [];
  function buildSkyBands() {
    const ramp = [P.sky0, P.sky0, P.sky1, P.sky2, P.sky2, P.sky3, P.sky4, P.sky5, P.sky6, P.sky7, P.sky8];
    skyBands = [];
    const n = ramp.length;
    for (let i = 0; i < n; i++) {
      skyBands.push({
        y0: Math.round(horizon * Math.pow(i / n, 1.25)),
        y1: Math.round(horizon * Math.pow((i + 1) / n, 1.25)),
        c: ramp[i], next: ramp[Math.min(n - 1, i + 1)]
      });
    }
  }

  function drawSky() {
    for (const b of skyBands) {
      R(0, b.y0, W, b.y1 - b.y0 + 1, b.c);
      const seam = Math.min(3, Math.max(1, ((b.y1 - b.y0) / 3) | 0));
      for (let k = 0; k < seam; k++) ditherRect(0, b.y1 - seam + k + 1, W, 1, b.next, 4 + k * 5);
    }
    // class wash over the whole sky
    if (G.cls !== "normal") ditherRect(0, 0, W, horizon, CLASSES[G.cls].tint[1], 3);

    const px = -cam.x * scaleAt(0.95) * 0.5;
    for (let i = 0; i < 24; i++) {
      const a = t * 0.14 + i * 0.71;
      const cx = (((px + i * 97 + Math.cos(a) * 14) % (W + 260)) + W + 260) % (W + 260) - 130;
      const cy = Math.round(horizon * 0.28 + (i % 6) * 7 + Math.sin(a * 1.4) * 3);
      const rw = 26 + (i % 5) * 16, rh = 3 + (i % 3) * 2;
      ditherEllipse(cx, cy, rw, rh, i % 2 ? P.cl2 : P.cl3, 12);
      ditherEllipse(cx + 4, cy + rh, rw * 0.7, 1.5, P.cl0, 9);
      if (i % 4 === 0) ditherEllipse(cx - 5, cy - rh, rw * 0.5, 1.5, P.cl4, 7);   // lit tops
    }
  }

  function drawWallCloud() {
    const T0 = tor();
    const top = funnelTop();
    const tint = CLASSES[G.cls].tint;
    for (let i = 0; i < 28; i++) {
      const a = t * 0.5 + i * 0.63;
      const cx = T0.x + Math.cos(a) * (10 + i * 1.6) - 6;
      const cy = top - 8 + Math.sin(a * 1.3) * 4 - (i % 4) * 3;
      ditherEllipse(cx, cy, 22 + (i % 5) * 12, 4 + (i % 3) * 2, i % 3 ? P.cl1 : P.cl0, 13);
      if (G.cls !== "normal" && i % 3 === 0) ditherEllipse(cx, cy + 2, 18 + (i % 4) * 9, 2, tint[1], 5);
    }
    for (let k = 0; k < 26; k++) ditherRect(T0.x + 18 + k, top - 22, 1, 30, P.sky5, 2 + ((k / 3) | 0));
  }

  // far horizon: a low treeline everywhere, with the occasional barn/silo
  // silhouette rising out of it near the farm
  function drawTreeline() {
    const y = Math.round(groundY(0.985));
    const zf = 0.985;
    for (let x = 0; x < W; x++) {
      const wx = worldAt(x, zf);
      const zone = zoneAt(wx);
      const off = -cam.x * scaleAt(zf);
      const n = Math.sin((x + off) * 0.11) + Math.sin((x + off) * 0.037 + 2) * 0.8 + Math.sin((x + off) * 0.29) * 0.4;
      let h = Math.max(1, Math.round(2.4 + n * 1.7));
      if (zone !== "campo") {
        const slot = Math.floor(wx / 46), hh = hash1(slot);
        const local = ((wx % 46) + 46) % 46;
        if (hh > 0.6 && local < 10 + hh * 16) h = Math.max(h, Math.round(hh > 0.9 ? 5 + hh * 10 : 4 + hh * 5));
      }
      R(x, y - h, 1, h, P.tree0);
      if (h > 3 && (((x + off) | 0) % 5 === 0)) PXL(x, y - h - 1, P.tree1);
    }
    R(0, y, W, 1, P.soil0);
  }

  // camino de tierra con banquinas de pasto y roderas de carro, sobre los lotes de la hacienda
  function drawDirtRoad() {
    const yTop = Math.round(groundY(0.94));
    const yBot = Math.round(groundY(0));
    const i0 = zoneIndex(worldAt(-40, 0.02)) - 1, i1 = zoneIndex(worldAt(W + 40, 0.94)) + 1;

    for (let i = i0; i <= i1; i++) {
      const zone = zoneOf(i);
      if (zone === "campo") continue;
      const wa = i * ZONE_W, wb = wa + ZONE_W;
      for (let y = yTop; y <= yBot; y++) {
        const z = zAtY(y);
        const xa = screenX(wa, z), xb = screenX(wb, z);
        if (xb < 0 || xa > W) continue;
        const x0 = Math.max(0, Math.round(xa)), x1 = Math.min(W, Math.round(xb));
        if (x1 <= x0) continue;
        if (z > ROAD_Z1 + 0.06 || z < ROAD_Z0 - 0.06) {
          // lotes: tierra trabajada en la hacienda, más clara en las afueras
          R(x0, y, x1 - x0, 1, zone === "granja" ? P.soil3 : P.soil2);
          if (zone === "granja" && (y & 3) === 0) ditherRect(x0, y, x1 - x0, 1, P.soil4, 7);
        } else if (z > ROAD_Z1 || z < ROAD_Z0) {
          R(x0, y, x1 - x0, 1, P.grass1);                       // banquina de pasto
          if ((y & 1) === 0) ditherRect(x0, y, x1 - x0, 1, P.grass2, 6);
        } else {
          R(x0, y, x1 - x0, 1, y % 5 === 0 ? P.soil3 : P.soil2); // tierra apisonada
          if ((y & 3) === 1) ditherRect(x0, y, x1 - x0, 1, P.dust1, 9);   // polvo suelto
        }
      }
      // roderas de carro: dos huellas entrecortadas en vez de la línea pintada
      for (const zr of [ROAD_Z0 + 0.07, ROAD_Z1 - 0.08]) {
        const yr = Math.round(groundY(zr));
        for (let wx = Math.floor(wa / 24) * 24; wx < wb; wx += 24) {
          if (hash1(wx * 0.13 + zr * 40) < 0.22) continue;       // huella entrecortada
          const a = screenX(wx, zr), b = screenX(wx + 18, zr);
          if (b < 0 || a > W) continue;
          R(a, yr, Math.max(1, b - a), 1, P.soil1);
        }
      }
      // guardaganado de tablones a la entrada de la hacienda
      if (zone === "granja") {
        for (let k = 0; k < 6; k++) {
          const wx = wa + 120 + k * 22;
          const cy0 = Math.round(groundY(ROAD_Z1)), cy1 = Math.round(groundY(ROAD_Z0));
          for (let y = cy1; y <= cy0; y++) {
            const z = zAtY(y);
            const a = screenX(wx, z), b = screenX(wx + 9, z);
            R(a, y, Math.max(1, b - a), 1, k & 1 ? P.wood1 : P.wood2);
          }
        }
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: SUELO — terreno, caminos y horizonte
  // Dibuja el horizonte (árboles y siluetas de granja), el camino de tierra y el suelo.
  // ═══════════════════════════════════════════════════════════════════════
  function drawGround() {
    const bands = [
      { z: 1.00, c: P.soil4 }, { z: 0.74, c: P.soil3 },
      { z: 0.46, c: P.soil2 }, { z: 0.2, c: P.soil1 }, { z: 0.0, c: P.soil0 }
    ];
    for (let i = 0; i < bands.length - 1; i++) {
      const y0 = Math.round(groundY(bands[i].z)), y1 = Math.round(groundY(bands[i + 1].z));
      R(0, y0, W, y1 - y0 + 1, bands[i].c);
      for (let k = 0; k < 3; k++) ditherRect(0, y1 - 2 + k, W, 1, bands[i + 1].c, 5 + k * 4);
    }
    R(0, Math.round(groundY(0)), W, H, P.soil0);

    // grass fringe on the near band
    for (let x = 0; x < W; x += 2) {
      const y = groundY(0.02) - 1;
      if (((x + (cam.x | 0)) & 7) < 3) PXL(x, y, P.grass1);
    }

    // furrows toward the vanishing point, colour-coded by the crop band
    const step = 620;
    const first = Math.floor((cam.x - 5200) / step) * step;
    for (let wx = first; wx < cam.x + 5200; wx += step) {
      const x0 = screenX(wx, 0.02), x1 = screenX(wx, 0.94);
      if (Math.max(x0, x1) < -4 || Math.min(x0, x1) > W + 4) continue;
      const y0 = groundY(0.02), y1 = groundY(0.94);
      const steps = Math.max(2, Math.round(y0 - y1));
      for (let k = 0; k < steps; k++) {
        const f = k / steps;
        if ((k & 1) === 0) PXL(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, P.soil1);
      }
    }

    for (const s of specks) {
      let sx = screenX(s.x, s.z);
      if (sx < -2) { s.x = worldAt(W + 2, s.z); sx = screenX(s.x, s.z); }
      else if (sx > W + 2) { s.x = worldAt(-2, s.z); sx = screenX(s.x, s.z); }
      PXL(sx, groundY(s.z), s.c);
    }

    // scoured track
    const T0 = tor();
    const back = screenX(T.x - T.dir * 9000, T.z);
    const x0 = Math.min(back, T0.x), x1 = Math.max(back, T0.x);
    const w = Math.max(2, 8 * T0.s * S.power);
    const ty = Math.round(T0.y);
    const stain = G.cls === "sangre" && rank("b_marea") ? P.blood0 : G.cls === "acido" && rank("a_charco") ? P.acid0 : null;
    for (let x = Math.max(0, x0 | 0); x < Math.min(W, x1 | 0); x++) {
      const age = clamp(Math.abs(T0.x - x) / 160, 0, 1);
      R(x, ty - 1, 1, w, age > 0.6 ? P.soil2 : P.soil1);
      if (stain) ditherRect(x, ty - 1, 1, w, stain, 10 - Math.round(age * 5));
      if (((x * 7) & 15) < 5) PXL(x, ty + ((x * 3) & 3), P.wht0);
    }
  }

  function drawInflow() {
    const T0 = tor();
    const c = G.cls === "normal" ? P.dust1 : CLASSES[G.cls].tint[2];
    for (let i = 0; i < 46; i++) {
      const f = ((i * 0.0143 + t * 0.5) % 1);
      const side = i % 2 ? 1 : -1;
      const z = 0.2 + ((i * 37) % 60) / 100;
      const y = groundY(z) - 1 - ((i * 5) % 3);
      const x = T0.x + side * 220 * (1 - f) * scaleAt(z) * 1.6;
      const len = Math.max(1, Math.round(5 * (1 - f) * scaleAt(z) + 1));
      ditherRect(Math.min(x, x - side * len), y, len, 1, c, Math.round(10 * f * (1 - f) * 4));
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: EMBUDO DEL TORNADO
  // Render del tornado: su forma, sub-vórtices, tiburones y efectos propios de cada clase.
  // ═══════════════════════════════════════════════════════════════════════
  function drawFunnel(backPass) {
    const T0 = tor();
    const top = Math.round(funnelTop());
    const base = Math.round(T0.y);
    const span = base - top;
    if (span < 4) return;
    const tint = CLASSES[G.cls].tint;

    for (let y = base; y >= top; y--) {
      const f = (base - y) / span;
      const wob = Math.round(Math.sin(t * 2.1 + f * 5.4) * 3 * f + Math.sin(t * 0.9 + f * 2.2) * 5 * f);
      const cx = Math.round(T0.x + wob);
      const r = Math.max(1, Math.round(funnelR(f * 620) * T0.s * S.power * S.radius * 0.5 * (0.9 + 0.1 * Math.sin(t * 3 + f * 9))));

      if (backPass) { ditherRect(cx - r, y, r * 2, 1, tint[1], 4); continue; }
      const core = f > 0.75 ? tint[2] : f > 0.4 ? tint[1] : tint[0];
      const edge = f > 0.6 ? tint[3] : tint[2];
      R(cx - r, y, r * 2, 1, core);
      R(cx + r - Math.max(1, (r * 0.3) | 0), y, Math.max(1, (r * 0.3) | 0), 1, edge);
      R(cx - r, y, Math.max(1, (r * 0.22) | 0), 1, tint[0]);
      ditherRect(cx - r - 2, y, 2, 1, core, 7);
      ditherRect(cx + r, y, 2, 1, core, 7);
    }
  }

  function drawFunnelStreaks() {
    const T0 = tor();
    const top = funnelTop(), span = T0.y - top;
    const tint = CLASSES[G.cls].tint;
    for (let i = 0; i < 140; i++) {
      const f = ((i * 0.0137 + t * 0.36) % 1);
      const y = T0.y - span * f;
      const wob = Math.sin(t * 2.1 + f * 5.4) * 3 * f + Math.sin(t * 0.9 + f * 2.2) * 5 * f;
      const r = funnelR(f * 620) * T0.s * S.power * S.radius * 0.5;
      const a = t * (5.6 - f * 2.7) + i * 2.399;
      const depth = Math.sin(a);
      const px = T0.x + wob + Math.cos(a) * r;
      R(px, y, 1, 1 + (depth > 0.6 ? 1 : 0), depth > 0.35 ? tint[3] : depth > -0.2 ? tint[2] : tint[1]);
    }
  }

  function drawSubs() {
    const T0 = tor();
    const tint = CLASSES[G.cls].tint;
    for (const s of subs) {
      const a = s.a + t * 2.3 * s.w * S.power;
      const orbit = funnelR(90) * T0.s * S.power * S.radius * s.r * 0.8;
      const x = Math.round(T0.x + Math.cos(a) * orbit);
      const depth = Math.sin(a);
      const hgt = Math.max(3, Math.round(34 * T0.s * (0.8 + 0.3 * Math.sin(t * 4 + s.a))));
      const w = Math.max(1, Math.round(3 * T0.s * S.power));
      for (let k = 0; k < hgt; k++) {
        const f = k / hgt;
        const jitter = Math.round(Math.sin(t * 7 + s.a + f * 4) * 2 * f);
        ditherRect(x + jitter - (w >> 1), T0.y - k, w, 1, f > 0.5 ? tint[2] : tint[1],
          Math.round((depth > 0 ? 15 : 7) * (1 - f * 0.75)));
      }
      s.sx = x; s.depth = depth;
    }
  }

  function drawTwins() {
    if (G.cls !== "gemelos" || !twins.length) return;
    const T0 = tor();
    const tint = CLASSES.gemelos.tint;
    const orbit = (70 + 20 * rank("t_sincronia")) * T0.s;
    for (const tw of twins) {
      const x = Math.round(T0.x + Math.cos(tw.a) * orbit);
      const top = funnelTop() + 30, base = Math.round(T0.y) - 4;
      const span = base - top;
      if (span < 4) continue;
      for (let y = base; y >= top; y -= 2) {
        const f = (base - y) / span;
        const r = Math.max(1, Math.round(funnelR(f * 400) * T0.s * S.power * S.radius * 0.28));
        const core = f > 0.6 ? tint[2] : tint[1];
        R(x - r, y, r * 2, 1, core);
        ditherRect(x - r - 1, y, 1, 1, tint[0], 8);
      }
      tw.sx = x;
    }
  }

  function drawDebrisFan() {
    const T0 = tor();
    const c = G.cls === "normal" ? [P.dust1, P.dust0] : [CLASSES[G.cls].tint[1], CLASSES[G.cls].tint[0]];
    for (let i = 0; i < 40; i++) {
      const a = t * 1.5 + i * 1.11;
      const r = (10 + (i % 9) * 9) * T0.s * S.power * S.radius;
      ditherEllipse(T0.x + Math.cos(a) * r * 2.1, T0.y + Math.sin(a) * r * 0.3 - 2 - (i % 5),
        8 * T0.s + (i % 6) * 2, 2 + (i % 3), c[i % 2], 3 + (i % 3) * 2);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: CULTIVOS — render
  // Dibuja cada tallo (trigo, maíz, girasol...) y su reacción al paso del tornado.
  // ═══════════════════════════════════════════════════════════════════════
  function uprootStalk(s, reach) {
    const T0 = tor();
    const sx = screenX(s.x, s.z), sy = groundY(s.z);
    const def = CROP_DEF[s.kind];
    debris.push({
      ang: Math.atan2((sx - T0.x) * 0.5, (sy - T0.y) * 1.6) + Math.PI / 2,
      rad: clamp(Math.hypot(sx - T0.x, (sy - T0.y) * 2), 3, reach),
      h: rand(0, 14), vh: rand(60, 150) * S.power,
      spin: rand(-7, 7), rot: Math.random() * Math.PI,
      len: Math.max(1, Math.round(s.h * 0.3 * scaleAt(s.z))),
      pal: def.head, life: 1, type: "tallo"
    });
    G.uprooted++;
    addXp(def.xp);
    if (Math.random() < 0.09) Audio8.blip((sx / W) * 2 - 1, s.z > 0.5);
  }

  function replant(s) {
    const z = Math.pow(Math.random(), 0.5);
    Object.assign(s, newStalk(z, worldAt(T.dir > 0 ? W + 5 : -5, z)));
  }

  function drawStalks() {
    const T0 = tor();
    const reach = Math.max(3, 60 * S.power * S.radius * T0.s);
    const cropReach = reach * (1 + 0.3 * rank("a_niebla") + 0.22 * rank("h_ventisca") + 0.18 * rank("m_corteza")
      + 0.18 * rank("ar_prisma") + 0.22 * rank("ar_doble"));
    const lit = flash > 0.25;

    for (let i = 0; i < stalks.length; i++) {
      const s = stalks[i];
      let sx = screenX(s.x, s.z);
      if (sx < -8) { s.x = worldAt(W + 6, s.z); s.kind = cropAt(s.x); sx = screenX(s.x, s.z); }
      else if (sx > W + 8) { s.x = worldAt(-6, s.z); s.kind = cropAt(s.x); sx = screenX(s.x, s.z); }

      const sy = groundY(s.z), sc = scaleAt(s.z);
      const dx = sx - T0.x, dy = (sy - T0.y) * 1.9;
      const d = Math.hypot(dx, dy) + 1;

      let hit = d < cropReach;
      if (!hit) for (const sv of subs) {
        if (sv.sx !== undefined && Math.abs(sx - sv.sx) < 4 && Math.abs(dy) < reach) { hit = true; break; }
      }
      // acid pools eat whatever stands in them
      if (!hit) for (const p of pools) {
        if (Math.abs(sx - p.x) < p.r && Math.abs(sy - p.y) < 3) { hit = true; break; }
      }
      // frost patches (escarcha) and the lava trail (magma) do the same
      if (!hit) for (const p of frost) {
        if (Math.abs(sx - p.x) < p.r && Math.abs(sy - p.y) < 3) { hit = true; break; }
      }
      if (!hit) for (const p of lava) {
        if (Math.abs(sx - p.x) < p.r && Math.abs(sy - p.y) < 3) { hit = true; break; }
      }
      if (hit) { uprootStalk(s, reach); replant(s); continue; }

      const bend = clamp((-dx / d) * (S.pull / d) * 0.5, -1.5, 1.5);
      const sway = Math.sin(t * 2.4 + s.sway) * 0.06 * (1 + S.pull / d * 0.4);
      drawCrop(s, sx, sy, sc, s.lean + bend + sway, lit);
    }
  }

  function drawCrop(s, sx, sy, sc, a, lit) {
    const def = CROP_DEF[s.kind];
    if (def.sprite) { drawStreetThing(s, def, Math.round(sx), Math.round(sy), sc, a, lit); return; }
    const h = Math.max(2, Math.round(s.h * sc));
    const stem = def.stem[s.tone % 2], head = def.head[s.tone % 3];
    let lastX = sx;

    for (let k = 0; k < h; k++) {
      const f = k / h;
      const px = sx + Math.sin(a) * h * f * f;
      const step = Math.round(px) - Math.round(lastX);
      if (Math.abs(step) > 1) {
        const dir = Math.sign(step);
        for (let g = 1; g < Math.abs(step); g++) PXL(Math.round(lastX) + dir * g, sy - k, stem);
      }
      PXL(px, sy - k, lit ? def.head[2] : stem);
      lastX = px;
      // corn leaves alternate down the stalk
      if (s.kind === "maiz" && sc > 0.4 && k % 5 === 2) {
        const dir = (k % 10 === 2) ? 1 : -1;
        PXL(px + dir, sy - k, P.corn1);
        PXL(px + dir * 2, sy - k + 1, P.corn0);
      }
    }

    const hx = sx + Math.sin(a) * h, hy = sy - h;
    switch (s.kind) {
      case "girasol":
        if (sc > 0.35) {
          box(hx - 1, hy - 2, 3, 3, lit ? P.sun3 : P.sun2, P.sun4);
          PXL(hx, hy - 1, P.sun4);
        } else PXL(hx, hy - 1, P.sun2);
        break;
      case "maiz":
        R(hx - (sc > 0.5 ? 1 : 0), hy - 3, sc > 0.5 ? 2 : 1, 3, lit ? P.wht4 : P.corn3);
        PXL(hx, hy - 4, P.corn2);
        break;
      case "lavanda":
        for (let k = 0; k < 3; k++) PXL(hx + (k % 2 ? 1 : 0), hy - k, k === 2 ? P.lav3 : head);
        break;
      case "calabaza": {
        const r = sc > 0.5 ? 2 : 1;
        box(sx - r, sy - r * 2, r * 2 + 1, r * 2, lit ? P.pmp3 : P.pmp2, P.pmp1);
        PXL(sx, sy - r * 2 - 1, P.pmp0);
        break;
      }
      default:
        if (sc > 0.45) { R(hx - 1, hy - 2, 2, 3, lit ? def.head[2] : head); PXL(hx, hy - 3, P.wht4); }
        else R(hx, hy - 1, 1, 2, head);
    }
  }

  function drawStreetThing(s, def, x, y, sc, a, lit) {
    if (def.sprite === "none") return;
    const u = Math.max(1, Math.round(sc * 1.6));
    const tilt = Math.round(Math.sin(a) * u);
    const c = lit ? def.head[2] : def.head[0], c2 = def.head[1];
    switch (def.sprite) {
      case "seto":
        ditherEllipse(x, y - u * 1.6, u * 2.4, u * 1.5, c, 16);
        ditherEllipse(x - u, y - u * 2.2, u * 1.4, u * 0.9, c2, 13);
        R(x - u * 2, y, u * 4, 1, P.out);
        break;
      case "valla_baja":
        R(x - u * 3, y - u * 2, u * 6, 1, c);
        R(x - u * 3, y - u * 3, u * 6, 1, c2);
        R(x - u * 3, y - u * 3, 1, u * 3, P.wood1);
        R(x + u * 3, y - u * 3, 1, u * 3, P.wood1);
        break;
      case "abrevadero":
        box(x - u * 3, y - u * 2, u * 6, u * 2, c);
        R(x - u * 3 + 1, y - u * 2, u * 6 - 2, 1, P.volt1);
        PXL(x - u, y - u * 2, P.volt3);
        break;
      case "fardo":
        box(x - u * 2, y - u * 3, u * 4, u * 3, c);
        R(x - u * 2, y - u * 2, u * 4, 1, c2);
        R(x - u * 2, y - u, u * 4, 1, c2);
        ditherRect(x - u * 2, y - u * 3, u * 4, u * 3, P.wht0, 6);
        break;
      case "espantapajaros": {
        R(x + tilt, y - u * 7, 1, u * 7, P.wood1);
        R(x + tilt - u * 2, y - u * 5, u * 4, 1, P.wood2);
        box(x + tilt - u, y - u * 6, u * 2, u * 3, c);
        box(x + tilt - 1, y - u * 8, u * 2, u * 2, c2);
        R(x + tilt - u * 2, y - u * 8, u * 4, 1, P.wood2);
        PXL(x + tilt - 1, y - u * 7, P.out);
        PXL(x + tilt, y - u * 7, P.out);
        break;
      }
      case "banco":
        R(x - u * 2, y - u * 2, u * 4, u, c);
        R(x - u * 2, y - u * 3, u * 4, 1, c2);
        R(x - u * 2, y - u * 2, 1, u * 2, P.out);
        R(x + u * 2, y - u * 2, 1, u * 2, P.out);
        break;
      case "buzon":
        box(x - u, y - u * 4, u * 2 + 1, u * 3, c);
        R(x - u, y - u * 4, u * 2 + 1, 1, def.head[2]);
        R(x, y - u, 1, u, P.met1);
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: PROPS — render
  // Dibuja cada estructura del campo y la hacienda en pantalla.
  // ═══════════════════════════════════════════════════════════════════════
  function destroyProp(p, byClass) {
    const T0 = tor();
    const sx = screenX(p.x, p.z), sy = groundY(p.z), sc = scaleAt(p.z);
    const heavy = ["casa", "granero", "silo", "molino", "torre", "establo", "invernadero"].includes(p.kind);
    const n = heavy ? 36 : 14;
    const pal = p.kind === "silo" || p.kind === "torre" || p.kind === "tractor" || p.kind === "remolque" ? [P.met1, P.met2, P.met3]
      : p.kind === "arbol" ? [P.tree1, P.tree2, P.tree3]
      : p.kind === "invernadero" ? [P.met3, P.met4, P.white]
      : p.kind === "pajar" ? [P.wht1, P.wht2, P.wht3]
      : [P.wood1, P.wood2, P.barn1];
    for (let i = 0; i < n; i++) {
      debris.push({
        ang: Math.atan2((sx - T0.x) * 0.5, (sy - T0.y) * 1.6) + Math.PI / 2 + rand(-0.6, 0.6),
        rad: clamp(Math.abs(sx - T0.x), 3, 70 * S.power * S.radius * T0.s),
        h: rand(0, 70), vh: rand(80, 220) * S.power,
        spin: rand(-9, 9), rot: Math.random() * Math.PI,
        len: Math.max(1, Math.round(rand(1, 3) * (0.5 + sc))), pal, life: 1,
        type: heavy ? "tabla" : "tabla"
      });
    }
    const chroma = G.cls === "arcoiris" && rank("ar_caos") && (rank("ar_caostotal") || Math.random() < 0.35 * rank("ar_caos"));
    for (let i = 0; i < 10; i++) {
      puffs.push({ x: sx + rand(-7, 7), y: sy - rand(0, 9), r: rand(2, 5), life: 1, v: rand(5, 12),
        c: chroma ? pick([P.fire2, P.ice2, P.acid3, P.volt3, P.blood3]) : byClass ? CLASSES[G.cls].accent : P.dust2 });
    }
    // el pajar se prende fuego
    if (p.kind === "pajar") {
      for (let i = 0; i < 26; i++) {
        puffs.push({ x: sx + rand(-12, 12), y: sy - rand(0, 18), r: rand(3, 7), life: 1.1, v: rand(12, 28),
          c: [P.fire1, P.fire2, P.fire3, P.dust1][i & 3] });
      }
      flash = Math.max(flash, 0.55);
      addShake(2.2);
    }
    let xp = PROP_XP[p.kind] || 10;
    if (G.cls === "acido") xp *= 1 + 0.6 * rank("a_corros");
    if (G.cls === "escarcha") xp *= 1 + 0.5 * rank("h_cristal");
    if (G.cls === "magma") xp *= 1 + 0.5 * rank("m_piroclasto");
    if (G.cls === "arcoiris" && rank("ar_confeti") && Math.random() < 0.12 * rank("ar_confeti")) xp *= 3;
    addXp(xp);
    Audio8.impact((heavy ? 1 : 0.5) * (0.6 + sc * 0.6), (sx / W) * 2 - 1);
    addShake((heavy ? 2.4 : 0.9) * (0.4 + sc * 0.6));
    G.propsLost++;
    p.dead = true;

    // esquirlas: lo congelado por Cero Absoluto puede estallar y arrastrar cultivo cercano
    if (G.cls === "escarcha" && rank("h_absoluto") && Math.random() < 0.25 * rank("h_absoluto")) {
      for (let i = 0; i < 10; i++) puffs.push({ x: sx + rand(-10, 10), y: sy - rand(0, 10), r: rand(2, 5), life: 0.8, v: rand(10, 20), c: P.ice2 });
      stalks.forEach(s => { if (Math.abs(screenX(s.x, s.z) - sx) < 30 && Math.abs(groundY(s.z) - sy) < 20) { uprootStalk(s, 30); replant(s); } });
    }
    // ácido multiplicativo: cada estructura disuelta deja un nuevo charco que sigue comiendo
    if (G.cls === "acido" && rank("a_multiplic")) pools.push({ x: sx, y: sy, r: 5, life: 3 });
    // furia: cada golpe alimenta el envión de velocidad (decae solo, ver frame())
    if (G.cls === "sangre" && rank("b_furia")) G.fury = Math.min(1, G.fury + (rank("b_absorcion") ? 0.22 : 0.13));
    // eco: el gemelo repite el golpe con un pequeño retraso
    if (G.cls === "gemelos" && rank("t_eco")) {
      setTimeout(() => {
        const near = props.find(q => !q.dead && Math.abs(screenX(q.x, q.z) - sx) < 140);
        if (near) destroyProp(near, true);
      }, 350);
    }
  }

  function drawProps() {
    const T0 = tor();
    const reach = Math.max(4, 66 * S.power * S.radius * T0.s);
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      const sx = screenX(p.x, p.z);
      if (sx < -120 || sx > W + 120) {
        if ((T.dir > 0 && sx < -120) || (T.dir < 0 && sx > W + 120)) {
          props.splice(i--, 1);
          spawnProp(worldAt(T.dir > 0 ? W + rand(40, 240) : -rand(40, 240), 0.5));
        }
        continue;
      }
      if (p.dead) continue;
      const sy = groundY(p.z), sc = scaleAt(p.z);
      const dx = sx - T0.x, dy = (sy - T0.y) * 1.9;
      const d = Math.hypot(dx, dy) + 1;
      if (d < reach * 1.15) { destroyProp(p); continue; }
      p.lean = clamp((-dx / d) * (320 * S.power / d) * 0.5, -1, 1);
      drawProp(p, Math.round(sx), Math.round(sy), sc, flash > 0.25);
    }
  }

  function drawProp(p, x, y, sc, lit) {
    const u = Math.max(1, Math.round(sc * 2.2));
    const tilt = Math.round(p.lean * u * 1.6);
    switch (p.kind) {
      case "poste": {
        const h = u * 9;
        box(x, y - h, u, h, lit ? P.wood3 : P.wood2);
        R(x - u * 2, y - h + u, u * 5, u, P.wood1);
        for (let k = 1; k <= u * 12; k++) {
          const f = k / (u * 12), sag = Math.sin(f * Math.PI) * u * 1.4;
          if (k % 2 === 0) { PXL(x - u * 2 - k, y - h + u + sag, P.out); PXL(x + u * 3 + k, y - h + u + sag, P.out); }
        }
        break;
      }
      case "valla":
        for (let i = 0; i < 5; i++) box(x + i * u * 3, y - u * 3, u, u * 3, lit ? P.wood3 : P.wood2);
        R(x, y - u * 3, u * 13, u, P.wood1);
        R(x, y - u, u * 13, Math.max(1, u >> 1), P.wood1);
        break;
      case "bala":
        box(x - u * 2, y - u * 3, u * 5, u * 3, lit ? P.wht3 : P.wht1);
        R(x - u * 2, y - u * 3, u * 5, u, lit ? P.wht4 : P.wht2);
        R(x - u * 2, y - u, u * 5, u, P.wht0);
        break;
      case "arbol": {
        const h = u * 5, cr = u * 3;
        R(x + tilt, y - h, u, h, P.wood1);
        ditherEllipse(x + tilt * 2, y - h - cr * 0.6, cr, cr * 0.8, lit ? P.tree3 : P.tree2, 16);
        ditherEllipse(x + tilt * 2 - cr * 0.4, y - h - cr, cr * 0.7, cr * 0.5, P.tree3, 13);
        ditherEllipse(x + tilt * 2 + cr * 0.5, y - h - cr * 0.3, cr * 0.6, cr * 0.5, P.tree1, 13);
        break;
      }
      case "casa": {
        const w = u * 10, h = u * 6;
        box(x - w / 2, y - h, w, h, lit ? P.paper : "#d9c9a8");
        R(x - w / 2, y - h, u, h, "#a89878");                        // shaded wall
        const rh = u * 3;
        for (let k = 0; k < rh; k++) {
          const rw = w * (1 - k / rh) * 0.6 + u;
          R(x - rw, y - h - k, rw * 2, 1, k < 1 ? P.barn2 : k < rh * 0.6 ? P.barn1 : P.barn0);
        }
        box(x - u, y - u * 3, u * 2, u * 3, P.wood1);                 // door
        box(x + u * 2, y - u * 4, u * 2, u * 2, P.volt2);             // lit window
        box(x - u * 4, y - u * 4, u * 2, u * 2, P.volt2);
        R(x + w / 2 - u * 2, y - h - rh - u * 2, u, u * 3, P.stone1); // chimney
        for (let k = 0; k < 4; k++) ditherEllipse(x + w / 2 - u * 1.5 + Math.sin(t * 2 + k) * 2, y - h - rh - u * 3 - k * 2, 2 + k, 1 + k * 0.4, P.cl3, 7);
        break;
      }
      case "granero": {
        const w = u * 14, h = u * 7;
        box(x - w / 2, y - h, w, h, lit ? P.barn2 : P.barn1);
        R(x - w / 2, y - h, u, h, P.barn0);
        for (let k = 0; k < 5; k++) R(x - w / 2, y - h + k * u * 1.5, w, 1, P.barn0);
        const rh = u * 4;
        for (let k = 0; k < rh; k++) {
          const rw = w * (1 - k / rh) * 0.55 + u;
          R(x - rw, y - h - k, rw * 2, 1, k < 2 ? P.met2 : P.met1);
        }
        box(x - u * 2, y - u * 4, u * 4, u * 4, P.wood1);
        R(x - u * 2, y - u * 4, u * 4, 1, P.paper);
        R(x - u * 2, y - u * 2, u * 4, 1, P.paper);
        break;
      }
      case "silo": {
        const w = u * 5, h = u * 11;
        box(x - w / 2, y - h, w, h, lit ? P.met3 : P.met2);
        R(x - w / 2, y - h, Math.max(1, u), h, P.met1);
        for (let k = 1; k < 7; k++) R(x - w / 2, y - h + k * (h / 7), w, 1, P.met1);
        for (let k = 0; k < u * 2; k++) {
          const cw = w * (1 - k / (u * 2)) * 0.5 + 1;
          R(x - cw, y - h - k, cw * 2, 1, k < 1 ? P.met3 : P.met1);
        }
        break;
      }
      case "molino": {
        const w = u * 6, h = u * 12;
        for (let k = 0; k < h; k++) {                                  // tapered tower
          const tw = w * (1 - k / h * 0.35);
          R(x - tw / 2, y - k, tw, 1, k > h - u * 2 ? P.stone3 : k % 4 === 0 ? P.stone1 : P.stone2);
        }
        box(x - u, y - u * 3, u * 2, u * 3, P.wood1);
        const cy = y - h + u, spin = t * (1.2 + S.power * 0.5) + p.seed * 6;
        for (let b = 0; b < 4; b++) {                                  // four sails
          const a = spin + b * Math.PI / 2;
          for (let k = 2; k < u * 7; k++) {
            const bx = x + Math.cos(a) * k, by = cy + Math.sin(a) * k;
            PXL(bx, by, P.wood2);
            if (k % 3 === 0) PXL(bx - Math.sin(a) * 1.5, by + Math.cos(a) * 1.5, P.paper);
          }
        }
        box(x - 1, cy - 1, 2, 2, P.wood0);
        break;
      }
      case "invernadero": {
        const w = u * 11, h = u * 4;
        box(x - w / 2, y - h, w, h, P.met3);
        ditherRect(x - w / 2, y - h, w, h, P.volt3, 6);                // glass sheen
        for (let k = 0; k <= 5; k++) R(x - w / 2 + k * (w / 5), y - h, 1, h, P.met1);
        for (let k = 0; k < u * 2; k++) {
          const rw = w * (1 - k / (u * 2)) * 0.5 + u;
          R(x - rw, y - h - k, rw * 2, 1, P.met2);
        }
        for (let k = 0; k < 5; k++) PXL(x - w / 2 + 2 + k * (w / 5), y - 2, P.grass3);
        break;
      }
      case "torre": {                                                   // water tower
        const h = u * 10, tw = u * 6;
        for (let k = 0; k < 4; k++) {                                   // splayed legs
          const lx = x - tw / 2 + (k % 2 ? tw : 0);
          for (let j = 0; j < h - u * 4; j++) PXL(lx + (k % 2 ? -j * 0.12 : j * 0.12), y - j, P.met1);
        }
        R(x - tw / 2 - 1, y - h + u * 4, tw + 2, 1, P.met1);
        box(x - tw / 2, y - h, tw, u * 4, lit ? P.met3 : P.met2);
        R(x - tw / 2, y - h + u, tw, 1, P.met1);
        for (let k = 0; k < u; k++) { const cw = tw * (1 - k / u) * 0.5 + 1; R(x - cw, y - h - k, cw * 2, 1, P.met1); }
        R(x - u, y - h + u * 2, u * 2, 1, P.barn2);                     // painted band
        break;
      }
      case "tractor": {
        const w = u * 7;
        box(x - w / 2, y - u * 3, w * 0.6, u * 2, lit ? P.barn3 : P.barn2);  // body
        box(x - w / 2 + 1, y - u * 5, u * 2, u * 2, P.met2);                 // cab
        box(x + w * 0.15, y - u * 3, u * 3, u * 3, P.wood0);                 // big wheel
        R(x + w * 0.15 + 1, y - u * 3 + 1, u * 3 - 2, u * 3 - 2, P.met1);
        box(x - w / 2, y - u * 2, u * 2, u * 2, P.wood0);
        break;
      }
      case "establo": {
        const w = u * 12, h = u * 5;
        box(x - w / 2, y - h, w, h, lit ? P.wood3 : P.wood2);
        for (let k = 0; k < 4; k++) R(x - w / 2 + k * (w / 4), y - h, 1, h, P.wood1);
        for (let k = 0; k < u * 2; k++) R(x - w / 2 - k * 0.5, y - h - k, w + k, 1, k < 1 ? P.barn2 : P.barn1);
        for (let k = 0; k < 3; k++) box(x - w / 3 + k * (w / 3), y - u * 3, u * 2, u * 3, P.wood0);
        break;
      }

      // — construcciones de granja: corral, gallinero, pajar y remolque —
      case "corral": {
        const w = u * 18, h = u * 3;
        ditherRect(x - w / 2, y - h - 1, w, h + 1, P.soil3, 8);
        R(x - w / 2, y - h - 1, w, 1, P.wood2);
        R(x - w / 2, y, w, 1, P.wood3);
        for (let k = 0; k <= 4; k++) R(x - w / 2 + k * (w / 4), y - h - 1, 1, h + 1, P.wood1);
        box(x + w / 2 - u * 3, y - u * 2, u * 3, u * 2, P.wood2);           // abrevadero en la esquina
        R(x + w / 2 - u * 3 + 1, y - u * 2, u * 3 - 2, 1, P.volt1);
        break;
      }
      case "gallinero": {
        const w = u * 9, h = u * 4;
        box(x - w / 2, y - h, w, h, lit ? P.wood3 : P.wood2);
        for (let k = 0; k < u * 2; k++) R(x - w / 2 - k * 0.5, y - h - k, w + k, 1, k < 1 ? P.barn2 : P.barn1);
        box(x - u, y - u * 2, u * 2, u * 2, P.wood0);                       // puertita
        PXL(x + w / 2 + u, y - u, P.hen1);
        PXL(x + w / 2 + u * 2, y - u * 0.6, P.hen1);
        break;
      }
      case "pajar": {
        for (let k = 0; k < 3; k++) {
          const ww = u * (4 - k), hh = y - (k + 1) * u * 3;
          box(x - ww / 2, hh, ww, u * 3, k % 2 ? P.wht1 : P.wht2);
          R(x - ww / 2, hh, ww, 1, P.wht0);
        }
        ditherEllipse(x, y - u * 9, u * 2, u, P.wht3, 10);
        break;
      }
      case "remolque": {
        const w = u * 10;
        box(x - w / 2, y - u * 2, w, u * 2, P.met1);                        // chasis
        box(x - w / 2 + u, y - u * 5, w - u * 2, u * 3, lit ? P.wood3 : P.wood2);   // caja
        ditherRect(x - w / 2 + u, y - u * 6, w - u * 2, u * 2, P.wht2, 10);          // paja desbordando
        box(x - w / 2 + u * 0.5, y - u * 2, u * 2, u * 2, P.wood0);         // rueda trasera
        R(x - w / 2 + u * 0.5 + 1, y - u * 2 + 1, u * 2 - 2, u * 2 - 2, P.met2);
        box(x + w / 2 - u * 2.5, y - u * 2, u * 2, u * 2, P.wood0);         // rueda delantera
        R(x + w / 2 - u * 2.5 + 1, y - u * 2 + 1, u * 2 - 2, u * 2 - 2, P.met2);
        R(x - w / 2 - u * 2, y - u * 1.6, u * 2, 1, P.met2);                // lanza
        break;
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: ANIMALES — render y comportamiento
  // Dibuja y anima cada animal, y su reacción de pánico ante el tornado.
  // ═══════════════════════════════════════════════════════════════════════
  function suckAnimal(a, idx) {
    const T0 = tor();
    const sx = screenX(a.x, a.z), sy = groundY(a.z);
    const def = ANIMALS[a.kind];
    for (let i = 0; i < 6; i++) {
      debris.push({
        ang: Math.atan2((sx - T0.x) * 0.5, (sy - T0.y) * 1.6) + Math.PI / 2 + rand(-0.4, 0.4),
        rad: clamp(Math.abs(sx - T0.x), 3, 60 * S.power * T0.s),
        h: rand(0, 40), vh: rand(70, 170) * S.power,
        spin: rand(-8, 8), rot: Math.random() * Math.PI,
        len: Math.max(1, Math.round(def.w * scaleAt(a.z) * 0.4)),
        pal: [def.dark, def.body, def.extra], life: 1, type: i === 0 ? "animal" : "tabla",
        kind: a.kind
      });
    }
    let xp = def.xp * (1 + 0.8 * rank("b_vampiro")) * (rank("b_carnic") ? 3 : 1);
    addXp(xp);
    G.animals++;
    Audio8.bite((sx / W) * 2 - 1);
    if (G.cls === "sangre" && rank("b_furia")) G.fury = Math.min(1, G.fury + (rank("b_absorcion") ? 0.22 : 0.13));
    if (rank("b_carnic")) {
      for (let i = 0; i < 14; i++) puffs.push({ x: sx + rand(-6, 6), y: sy - rand(0, 6), r: rand(2, 5), life: 1, v: rand(8, 18), c: P.blood2 });
      // the blast drags neighbours in
      animals.forEach(o => { if (o !== a && Math.abs(screenX(o.x, o.z) - sx) < 30) o.x += (T.x - o.x) * 0.4; });
    }
    animals.splice(idx, 1);
    spawnAnimal(worldAt(T.dir > 0 ? W + rand(30, 200) : -rand(30, 200), 0.5));
  }

  function stepAnimals(dt) {
    const T0 = tor();
    const reach = Math.max(4, 58 * S.power * S.radius * T0.s);
    animals.sort((a, b) => b.z - a.z);
    for (let i = animals.length - 1; i >= 0; i--) {
      const a = animals[i];
      const sx = screenX(a.x, a.z), sy = groundY(a.z), sc = scaleAt(a.z);
      const dx = sx - T0.x, dy = (sy - T0.y) * 1.9;
      const d = Math.hypot(dx, dy) + 1;
      if (d < reach) { suckAnimal(a, i); continue; }

      a.panic = clamp(1 - d / 220, 0, 1);
      const flee = Math.sign(dx || 1) * (12 + 90 * a.panic);
      a.vx += ((flee - a.vx) * 0.9) * dt;
      a.x += a.vx * dt / Math.max(0.2, sc);
      a.ph += dt * (2 + a.panic * 9);
      // pull toward the vortex when it is very close
      if (d < reach * 3) a.x += (T.x - a.x) * 0.25 * dt * S.power;

      if (sx < -30) a.x = worldAt(W + 20, a.z);
      if (sx > W + 30) a.x = worldAt(-20, a.z);
      drawAnimal(a, Math.round(sx), Math.round(sy), sc);
    }
  }

  function drawAnimal(a, x, y, sc) {
    const def = ANIMALS[a.kind];
    const u = Math.max(1, Math.round(sc * 1.6));
    const w = def.w * u, h = def.h * u;
    const bob = Math.round(Math.sin(a.ph) * (a.panic > 0.3 ? 1 : 0.4));
    const face = a.vx > 0 ? 1 : -1;
    const body = flash > 0.25 ? P.white : def.body;

    box(x - w / 2, y - h + bob, w, h * 0.6, body);                       // torso
    R(x - w / 2, y - h + bob, w, 1, def.extra);                          // top highlight
    // legs
    for (let k = 0; k < 4; k++) {
      const lx = x - w / 2 + 1 + k * ((w - 2) / 3);
      const kick = Math.round(Math.sin(a.ph * 2 + k) * (a.panic > 0.2 ? 1 : 0));
      R(lx, y - h * 0.4 + bob, Math.max(1, u * 0.6), h * 0.4 + kick, def.dark);
    }
    // head
    const hx = x + face * (w / 2), hy = y - h + bob - (a.kind === "gallina" ? 0 : u);
    box(hx - u, hy, u * 2, u * 2, body);
    PXL(hx + face * u * 0.6, hy + u * 0.4, P.out);                        // eye
    if (a.kind === "vaca") { R(x - w / 4, y - h + bob + 1, u * 2, u, P.cow0); R(x + w / 5, y - h * 0.5 + bob, u, u, P.cow0); }
    if (a.kind === "oveja") { ditherEllipse(x, y - h + bob, w * 0.55, h * 0.35, P.sheep2, 13); }
    if (a.kind === "gallina") { PXL(hx, hy - 1, P.hen0); PXL(hx + face, hy + u, P.hen2); }
    if (a.kind === "caballo") { R(hx - face * u, hy - u, u * 2, u, def.dark); R(x - w / 2, y - h + bob - 1, w * 0.5, 1, def.dark); }
    if (a.panic > 0.55 && Math.sin(a.ph * 3) > 0) {                      // panic mark
      PXL(hx + face * u * 2, hy - 2, P.paper);
      PXL(hx + face * u * 2, hy - 4, P.paper);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: TRÁFICO Y POBLACIÓN
  // Autos y peatones que circulan por el mapa y reaccionan al tornado.
  // ═══════════════════════════════════════════════════════════════════════
  const CAR_KINDS = {
    coche:      { w: 9, h: 4, xp: 26, cols: [P.car1, P.car3, P.car4] },
    camioneta:  { w: 11, h: 5, xp: 34, cols: [P.paper, P.met3, P.car3] },
    camion:     { w: 15, h: 6, xp: 52, cols: [P.met2, P.wood2] },      // camión de ganado
    tractorv:   { w: 9, h: 5, xp: 30, cols: [P.barn2, P.car3] },
    cisterna:   { w: 13, h: 6, xp: 46, cols: [P.met3, P.met2] }
  };
  const CAR_LIST = Object.keys(CAR_KINDS);

  function spawnCar(x) {
    if (zoneAt(x) === "campo") return;
    const kind = pick(CAR_LIST);
    const def = CAR_KINDS[kind];
    cars.push({
      kind, x, z: rand(ROAD_Z0 + 0.02, ROAD_Z1 - 0.02),
      dir: Math.random() < 0.5 ? 1 : -1,
      v: rand(40, 90), col: pick(def.cols), seed: Math.random(), panic: 0
    });
  }

  function spawnPerson(x) {
    if (zoneAt(x) === "campo") return;
    people.push({
      x, z: rand(0.2, 0.72), vx: rand(-6, 6), ph: Math.random() * 6,
      shirt: pick([P.cloth1, P.cloth2, P.cloth4, P.wood3, P.paper]),
      skin: pick([P.skin0, P.skin1, P.skin2]), panic: 0
    });
  }

  function wreckCar(c, i) {
    const T0 = tor();
    const sx = screenX(c.x, c.z), sy = groundY(c.z);
    const def = CAR_KINDS[c.kind];
    for (let k = 0; k < 18; k++) {
      debris.push({
        ang: Math.atan2((sx - T0.x) * 0.5, (sy - T0.y) * 1.6) + Math.PI / 2 + rand(-0.5, 0.5),
        rad: clamp(Math.abs(sx - T0.x), 3, 70 * S.power * T0.s),
        h: rand(0, 60), vh: rand(70, 200) * S.power,
        spin: rand(-9, 9), rot: Math.random() * Math.PI,
        len: Math.max(1, Math.round(rand(1, 3) * scaleAt(c.z) * 1.6)),
        pal: [P.met0, c.col, P.met3], life: 1, type: k === 0 ? "coche" : "tabla", carKind: c.kind, col: c.col
      });
    }
    for (let k = 0; k < 8; k++) puffs.push({ x: sx + rand(-6, 6), y: sy - rand(0, 6), r: rand(2, 5), life: 1, v: rand(8, 16), c: P.met2 });
    addXp(def.xp);
    G.cars++;
    Audio8.impact(0.8, (sx / W) * 2 - 1);
    addShake(1.1 * (0.4 + scaleAt(c.z) * 0.6));
    if (G.cls === "sangre" && rank("b_furia")) G.fury = Math.min(1, G.fury + (rank("b_absorcion") ? 0.22 : 0.13));
    cars.splice(i, 1);
    spawnCar(worldAt(T.dir > 0 ? W + rand(60, 260) : -rand(60, 260), 0.45));
  }

  function stepCars(dt) {
    const T0 = tor();
    const reach = Math.max(4, 58 * S.power * S.radius * T0.s);
    cars.sort((a, b) => b.z - a.z);
    for (let i = cars.length - 1; i >= 0; i--) {
      const c = cars[i];
      const sx = screenX(c.x, c.z), sy = groundY(c.z), sc = scaleAt(c.z);
      const dx = sx - T0.x, dy = (sy - T0.y) * 1.9;
      const d = Math.hypot(dx, dy) + 1;
      if (d < reach) { wreckCar(c, i); continue; }

      c.panic = clamp(1 - d / 200, 0, 1);
      // traffic drives its lane until the vortex spooks it into a U-turn
      if (c.panic > 0.35 && Math.sign(dx) !== c.dir) c.dir = Math.sign(dx) || 1;
      c.x += c.dir * c.v * (1 + c.panic * 1.6) * dt;
      if (d < reach * 3) c.x += (T.x - c.x) * 0.2 * dt * S.power;

      if (sx < -60) c.x = worldAt(W + 40, c.z);
      if (sx > W + 60) c.x = worldAt(-40, c.z);
      if (zoneAt(c.x) === "campo" && Math.random() < dt) { cars.splice(i, 1); spawnCar(worldAt(rand(0, W), 0.45)); continue; }
      drawCar(c, Math.round(sx), Math.round(sy), sc);
    }
  }

  function drawCar(c, x, y, sc) {
    const def = CAR_KINDS[c.kind];
    const u = Math.max(1, Math.round(sc * 1.5));
    const w = def.w * u * 0.5, h = def.h * u * 0.5;
    const f = c.dir;
    const body = flash > 0.25 ? P.white : c.col;

    box(x - w / 2, y - h, w, h * 0.7, body);                       // hull
    R(x - w / 2, y - h, w, 1, P.met3);
    if (c.kind === "camion" || c.kind === "cisterna") {
      box(x - w / 2, y - h - u * 2, w * 0.9, u * 2, body);
      if (c.kind === "cisterna") {
        ditherEllipse(x - w * 0.05, y - h - u, w * 0.42, u * 1.1, P.met3, 10);
      } else {
        for (let k = 0; k < 5; k++) box(x - w / 2 + u + k * u * 2, y - h - u * 1.6, u * 1.4, u * 1.2, P.wood2);  // tablones del jaulón
      }
    } else {
      box(x - w * 0.22, y - h - u * 1.6, w * 0.5, u * 1.6, body);   // cabin
      R(x - w * 0.18, y - h - u * 1.2, w * 0.42, u, P.glass2);
    }
    for (let k = 0; k < 2; k++) box(x - w / 3 + k * (w * 0.66), y - h * 0.35, u * 1.4, u * 1.4, P.out);  // wheels
    PXL(x + f * (w / 2 - 1), y - h * 0.6, P.lit2);                  // headlight
    PXL(x - f * (w / 2 - 1), y - h * 0.6, P.alert);                 // tail light
    if (c.kind === "tractorv") {                                    // caño de escape
      PXL(x - u, y - h - u * 2, Math.sin(t * 9) > 0 ? P.cl3 : P.cl2);
    }
    if (c.panic > 0.5 && Math.sin(t * 14) > 0) PXL(x, y - h - u * 3, P.paper);
  }

  function stepPeople(dt) {
    const T0 = tor();
    const reach = Math.max(3, 52 * S.power * S.radius * T0.s);
    people.sort((a, b) => b.z - a.z);
    for (let i = people.length - 1; i >= 0; i--) {
      const p = people[i];
      const sx = screenX(p.x, p.z), sy = groundY(p.z), sc = scaleAt(p.z);
      const dx = sx - T0.x, dy = (sy - T0.y) * 1.9;
      const d = Math.hypot(dx, dy) + 1;
      if (d < reach) {
        for (let k = 0; k < 4; k++) {
          debris.push({
            ang: Math.atan2(dx * 0.5, dy * 1.6) + Math.PI / 2 + rand(-0.4, 0.4),
            rad: clamp(Math.abs(dx), 3, 60 * S.power * T0.s),
            h: rand(0, 40), vh: rand(80, 180) * S.power,
            spin: rand(-9, 9), rot: Math.random() * Math.PI, len: Math.max(1, sc * 1.4),
            pal: [p.skin, p.shirt, P.white], life: 1, type: k === 0 ? "persona" : "tabla", shirt: p.shirt, skin: p.skin
          });
        }
        addXp(18 * (1 + 0.8 * rank("b_vampiro")));
        G.people++;
        Audio8.blip((sx / W) * 2 - 1, true);
        if (G.cls === "sangre" && rank("b_furia")) G.fury = Math.min(1, G.fury + (rank("b_absorcion") ? 0.22 : 0.13));
        people.splice(i, 1);
        spawnPerson(worldAt(T.dir > 0 ? W + rand(40, 220) : -rand(40, 220), 0.45));
        continue;
      }
      p.panic = clamp(1 - d / 190, 0, 1);
      p.vx += ((Math.sign(dx || 1) * (10 + 70 * p.panic) - p.vx) * 1.2) * dt;
      p.x += p.vx * dt / Math.max(0.2, sc);
      p.ph += dt * (3 + p.panic * 12);
      if (d < reach * 3) p.x += (T.x - p.x) * 0.22 * dt * S.power;
      if (sx < -30) p.x = worldAt(W + 20, p.z);
      if (sx > W + 30) p.x = worldAt(-20, p.z);
      if (zoneAt(p.x) === "campo" && Math.random() < dt) { people.splice(i, 1); spawnPerson(worldAt(rand(0, W), 0.45)); continue; }
      drawPerson(p, Math.round(sx), Math.round(sy), sc);
    }
  }

  function drawPerson(p, x, y, sc) {
    const u = Math.max(1, Math.round(sc * 1.3));
    const h = u * 5;
    const stride = Math.round(Math.sin(p.ph) * u * 0.8);
    R(x, y - h, u, u * 2, p.shirt);                        // torso
    R(x, y - h - u, u, u, p.skin);                         // head
    PXL(x + (p.vx > 0 ? u - 1 : 0), y - h - u + 1, P.out); // eye
    R(x - stride * 0.5, y - h + u * 2, u * 0.7, u * 2, P.wood1);  // legs
    R(x + stride * 0.5, y - h + u * 2, u * 0.7, u * 2, P.wood1);
    R(x - u * 0.6, y - h + (p.panic > 0.5 ? -u : u * 0.4), u * 0.6, u, p.skin);   // arms up when panicking
    R(x + u, y - h + (p.panic > 0.5 ? -u : u * 0.4), u * 0.6, u, p.skin);
    if (p.panic > 0.5 && Math.sin(p.ph * 2) > 0) PXL(x + u * 2, y - h - u * 2, P.paper);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: EL CAZADOR
  // Vehículo/personaje que persigue al tornado cuando la inestabilidad sube.
  // ═══════════════════════════════════════════════════════════════════════
  // Storm chasers: armoured trucks that stalk the vortex and fire iodide
  // canisters to destabilise it. Catch one and it is worth a fortune.
  function spawnChaser() {
    const side = Math.random() < 0.5 ? -1 : 1;
    chasers.push({
      x: T.x + side * rand(320, 620), z: rand(0.34, 0.55),
      v: 0, hp: 2 + Math.floor(G.level / 6), cool: rand(1.5, 3.5),
      seed: Math.random(), hurt: 0, dead: false
    });
  }

  function stepChasers(dt) {
    const T0 = tor();
    const reach = Math.max(5, 62 * S.power * S.radius * T0.s);

    // the hunt escalates with the storm
    const wanted = clamp(Math.floor((G.level - 2) / 3) + (G.level >= 3 ? 1 : 0), 0, 5);
    while (chasers.length < wanted) spawnChaser();

    for (let i = chasers.length - 1; i >= 0; i--) {
      const c = chasers[i];
      const sx = screenX(c.x, c.z), sy = groundY(c.z), sc = scaleAt(c.z);
      const dx = sx - T0.x, dy = (sy - T0.y) * 1.9;
      const d = Math.hypot(dx, dy) + 1;

      if (d < reach) {                                    // swallowed
        for (let k = 0; k < 24; k++) {
          debris.push({
            ang: Math.atan2(dx * 0.5, dy * 1.6) + Math.PI / 2 + rand(-0.6, 0.6),
            rad: clamp(Math.abs(dx), 3, 70 * S.power * T0.s),
            h: rand(0, 70), vh: rand(90, 220) * S.power,
            spin: rand(-9, 9), rot: Math.random() * Math.PI, len: Math.max(1, sc * 2),
            pal: [P.met0, P.met2, P.alert], life: 1, type: "tabla"
          });
        }
        for (let k = 0; k < 16; k++) puffs.push({ x: sx + rand(-8, 8), y: sy - rand(0, 8), r: rand(2, 6), life: 1, v: rand(10, 22), c: k % 2 ? P.fire1 : P.fire2 });
        addXp(120);
        G.chasers++;
        Audio8.impact(1, (sx / W) * 2 - 1);
        addShake(1.8);
        chasers.splice(i, 1);
        continue;
      }

      // keep a stand-off band: close in when far, back off when too close
      const want = 190 + Math.sin(t * 0.7 + c.seed * 6) * 60;
      const dir = d > want ? -Math.sign(dx || 1) : Math.sign(dx || 1);
      c.v += (dir * 95 - c.v) * dt * 1.5;
      c.x += c.v * dt;
      c.hurt = Math.max(0, c.hurt - dt * 3);

      c.cool -= dt;
      if (c.cool <= 0 && d < 420) {
        c.cool = rand(2.2, 4.2);
        canisters.push({ x: sx, y: sy - 6, tx: T0.x + rand(-20, 20), ty: T0.y - rand(20, 70), f: 0 });
        Audio8.snap((sx / W) * 2 - 1);
      }
      drawChaser(c, Math.round(sx), Math.round(sy), sc, d);
    }

    // canisters in flight — a hit costs the storm stability
    for (let i = canisters.length - 1; i >= 0; i--) {
      const k = canisters[i];
      k.f += dt * 0.9;
      const x = k.x + (k.tx - k.x) * k.f;
      const y = k.y + (k.ty - k.y) * k.f - Math.sin(k.f * Math.PI) * 30;
      R(x, y, 2, 2, P.met3);
      PXL(x, y - 1, P.volt3);
      if (k.f >= 1) {
        for (let j = 0; j < 14; j++) puffs.push({ x: k.tx + rand(-8, 8), y: k.ty - rand(0, 10), r: rand(2, 5), life: 0.9, v: rand(10, 20), c: P.volt3 });
        hitStability(12);
        canisters.splice(i, 1);
      }
    }
  }

  function hitStability(n) {
    G.stability = clamp(G.stability - n, 0, 100);
    G.hitFlash = 1;
    if (G.stability <= 0) {                              // the storm collapses a notch
      G.stability = 55;
      G.xp = Math.max(0, G.xp - G.xpNext * 0.35);
      if (G.level > 1) { G.level--; recompute(); }
      for (let k = 0; k < 30; k++) puffs.push({ x: tor().x + rand(-40, 40), y: tor().y - rand(0, 50), r: rand(3, 8), life: 1, v: rand(12, 26), c: P.met2 });
      Audio8.thunder();
    }
  }

  function drawChaser(c, x, y, sc, d) {
    const u = Math.max(1, Math.round(sc * 1.7));
    const w = u * 12, h = u * 5;
    const face = c.v > 0 ? 1 : -1;
    const body = c.hurt > 0 ? P.white : P.met1;

    // armoured truck: wedge nose, roof mast, spiked wheels
    box(x - w / 2, y - h, w, h * 0.8, body);
    R(x - w / 2, y - h, w, 1, P.met3);
    R(x - w / 2, y - h * 0.4, w, 1, P.alert);                       // livery stripe
    box(x + face * (w * 0.22), y - h - u * 2, w * 0.34, u * 2, P.met0);   // cab
    R(x + face * (w * 0.26), y - h - u * 1.6, w * 0.24, u, P.glass2);
    for (let k = 0; k < 3; k++) box(x - w / 2 + u + k * (w * 0.35), y - h * 0.2, u * 1.6, u * 1.6, P.out);
    R(x - face * (w * 0.36), y - h - u * 5, 1, u * 5, P.met2);       // instrument mast
    R(x - face * (w * 0.36) - u, y - h - u * 5, u * 2, 1, P.met3);
    if (Math.sin(t * 9 + c.seed * 6) > 0) PXL(x - face * (w * 0.36), y - h - u * 6, P.volt3);
    // targeting laser when it has the vortex in range
    if (d < 420 && c.cool < 0.7) {
      const T0 = tor();
      for (let k = 0; k < 26; k += 2) {
        const f = k / 26;
        PXL(x + (T0.x - x) * f, y - h - u + (T0.y - 40 - (y - h - u)) * f, P.alert);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: EFECTOS DE CLASE
  // Partículas y ataques únicos de cada clase de tornado (ácido, sangre, rayo, tiburones).
  // ═══════════════════════════════════════════════════════════════════════
  function stepClass(dt) {
    const T0 = tor();
    const tint = CLASSES[G.cls].tint;

    // ---- genéricas: legendarias que funcionan sin importar la clase
    if (rank("divino")) {
      genT1 -= dt;
      if (genT1 <= 0) {
        genT1 = 3.5;
        for (let k = 0; k < 3; k++) summonStrike(T0.x + rand(-160, 160));
      }
    }
    if (rank("burger")) {
      genT2 -= dt;
      if (genT2 <= 0) {
        genT2 = 4;
        spawnPerson(worldAt(T.dir > 0 ? W + rand(40, 200) : -rand(40, 200), 0.45));
        for (let k = 0; k < 8; k++) puffs.push({ x: T0.x + rand(-40, 40), y: funnelTop() + rand(0, 20), r: rand(2, 4), life: 0.9, v: rand(20, 40), c: k % 2 ? P.wht2 : P.barn2 });
      }
    }
    if (rank("lunaexplo")) {
      genT3 -= dt;
      if (genT3 <= 0) {
        genT3 = 6;
        const gx = T0.x + rand(-1, 1) * 200;
        for (let k = 0; k < 20; k++) puffs.push({ x: gx + rand(-16, 16), y: groundY(0.5) - rand(0, 40), r: rand(2, 5), life: 1, v: rand(20, 50), c: P.volt3 });
        props.forEach(p => { if (!p.dead && Math.abs(screenX(p.x, p.z) - gx) < 40) destroyProp(p, true); });
        flash = Math.max(flash, 0.4);
      }
    }

    // ---- ácido: drips from the funnel, pools that keep eating the field
    if (G.cls === "acido" && rank("a_lluvia")) {
      dripT -= dt;
      if (dripT <= 0) {
        dripT = 0.14 / rank("a_lluvia");
        drips.push({ x: T0.x + rand(-60, 60) * S.radius, y: funnelTop() + rand(0, 40), vy: rand(30, 70), r: rand(1, 2) });
      }
    }
    for (let i = drips.length - 1; i >= 0; i--) {
      const d = drips[i];
      d.vy += 90 * dt; d.y += d.vy * dt;
      const gy = groundY(0.55);
      if (d.y >= gy) {
        if (rank("a_charco")) pools.push({ x: d.x, y: gy, r: 4 + 3 * rank("a_charco"), life: 3 + rank("a_charco") });
        for (let k = 0; k < 3; k++) puffs.push({ x: d.x + rand(-2, 2), y: gy, r: 1.5, life: 0.7, v: 8, c: P.acid2 });
        drips.splice(i, 1);
        continue;
      }
      R(d.x, d.y, d.r, d.r + 1, P.acid3);
      PXL(d.x, d.y - 1, P.acid4);
    }
    for (let i = pools.length - 1; i >= 0; i--) {
      const p = pools[i];
      p.life -= dt;
      if (p.life <= 0) { pools.splice(i, 1); continue; }
      p.x -= 0;
      ditherEllipse(p.x, p.y, p.r, Math.max(1, p.r * 0.32), P.acid1, 12);
      ditherEllipse(p.x, p.y, p.r * 0.6, Math.max(1, p.r * 0.2), P.acid2, 10);
      if (Math.random() < 0.2) puffs.push({ x: p.x + rand(-p.r, p.r), y: p.y - 1, r: 1, life: 0.6, v: 6, c: P.acid3 });
    }
    // géiser
    if (G.cls === "acido" && rank("a_geiser") && Math.random() < dt * 1.5) {
      const gx = T0.x + rand(-40, 40);
      for (let k = 0; k < 10; k++) puffs.push({ x: gx, y: T0.y - k * 2, r: 1 + k * 0.3, life: 0.8, v: 10, c: k > 5 ? P.acid3 : P.acid2 });
    }
    // esporas
    if (G.cls === "acido" && rank("a_espora")) {
      sporeT -= dt;
      if (sporeT <= 0) {
        sporeT = 1.1 / rank("a_espora");
        const target = props.find(p => !p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < 160);
        if (target) clots.push({ x: T0.x, y: T0.y - 30, tx: screenX(target.x, target.z), ty: groundY(target.z), f: 0, prop: target, col: [P.acid2, P.acid3], kind: "espora" });
      }
    }
    // monstruos ácidos: devoran gente o animales cercanos
    if (G.cls === "acido" && rank("a_monstruo")) {
      clotT -= dt;
      if (clotT <= 0) {
        clotT = 3.5 / rank("a_monstruo");
        const target = people.find(p => Math.abs(screenX(p.x, p.z) - T0.x) < 220) || animals.find(a => Math.abs(screenX(a.x, a.z) - T0.x) < 220);
        if (target) {
          const sx = screenX(target.x, target.z), sy = groundY(target.z);
          for (let k = 0; k < 12; k++) puffs.push({ x: sx + rand(-8, 8), y: sy - rand(0, 10), r: rand(2, 5), life: 0.9, v: rand(10, 20), c: P.acid2 });
          const pi = people.indexOf(target);
          if (pi >= 0) { addXp(30); G.people++; people.splice(pi, 1); spawnPerson(worldAt(T.dir > 0 ? W + rand(40, 200) : -rand(40, 200), 0.45)); }
          else { const ai = animals.indexOf(target); if (ai >= 0) suckAnimal(target, ai); }
        }
      }
    }
    // niebla explosiva: pulso periódico que arrasa cultivo y estructuras alrededor
    if (G.cls === "acido" && rank("a_nieblaexp")) {
      legT -= dt;
      if (legT <= 0) {
        legT = 9;
        const rad = 70;
        for (let k = 0; k < 26; k++) puffs.push({ x: T0.x + rand(-rad, rad), y: groundY(0.5) - rand(0, 20), r: rand(2, 6), life: 1, v: rand(14, 30), c: P.acid3 });
        props.forEach(p => { if (!p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < rad) destroyProp(p, true); });
        stalks.forEach(s => { if (Math.abs(screenX(s.x, s.z) - T0.x) < rad) { uprootStalk(s, rad); replant(s); } });
      }
    }

    // ---- sangre: crimson rain + clots
    if (G.cls === "sangre" && rank("b_hemo")) {
      dripT -= dt;
      if (dripT <= 0) {
        dripT = 0.1 / rank("b_hemo");
        drips.push({ x: T0.x + rand(-90, 90) * S.radius, y: funnelTop() + rand(0, 60), vy: rand(40, 90), r: 1 });
      }
    }
    if (G.cls === "sangre" && rank("b_coagulo")) {
      clotT -= dt;
      if (clotT <= 0) {
        clotT = 1.4 / rank("b_coagulo");
        const target = props.find(p => !p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < 200) ||
                       { x: worldAt(T0.x + rand(-120, 120), 0.5), z: 0.5, dead: true };
        clots.push({ x: T0.x, y: T0.y - 40, tx: screenX(target.x, target.z), ty: groundY(target.z), f: 0, prop: target.dead ? null : target, col: [P.blood2, P.blood3], kind: "coagulo" });
      }
    }
    // tormenta de murciélagos: un enjambre aparte caza animales cercanos
    if (G.cls === "sangre" && rank("b_murcielago")) {
      sporeT -= dt;
      if (sporeT <= 0) {
        sporeT = 4;
        if (animals.length) {
          const ai = (Math.random() * animals.length) | 0;
          suckAnimal(animals[ai], ai);
        }
        for (let k = 0; k < 10; k++) puffs.push({ x: T0.x + rand(-40, 40), y: T0.y - rand(0, 30), r: rand(2, 4), life: 0.8, v: rand(14, 28), c: P.blood2 });
      }
    }
    // shared projectile flight
    for (let i = clots.length - 1; i >= 0; i--) {
      const c = clots[i];
      c.f += dt * 1.3;
      const x = c.x + (c.tx - c.x) * c.f;
      const y = c.y + (c.ty - c.y) * c.f - Math.sin(c.f * Math.PI) * 26;
      R(x, y, 2, 2, c.col[1]);
      PXL(x, y - 1, c.col[0]);
      if (c.f >= 1) {
        for (let k = 0; k < 12; k++) puffs.push({ x: c.tx + rand(-5, 5), y: c.ty - rand(0, 5), r: rand(1, 4), life: 0.9, v: rand(8, 18), c: c.col[1] });
        if (c.prop && !c.prop.dead) destroyProp(c.prop, true);
        // infección sanguínea: cada coágulo esparce más coágulos alrededor (una sola vez, no encadena)
        if (G.cls === "sangre" && c.kind === "coagulo" && rank("b_infeccion")) {
          for (let j = 0; j < 3; j++) {
            clots.push({ x: c.tx, y: c.ty - 10, tx: c.tx + rand(-60, 60), ty: c.ty, f: 0, prop: null, col: c.col, kind: "coagulo_eco" });
          }
        }
        clots.splice(i, 1);
      }
    }

    // ---- rayo: summoned strikes near the funnel
    if (G.cls === "rayo" && rank("r_descarga")) {
      strikeT -= dt;
      if (strikeT <= 0) {
        strikeT = (2.4 / rank("r_descarga")) / (1 + 0.6 * rank("r_seca"));
        summonStrike(T0.x + rand(-150, 150));
      }
    }
    // destellante: onda expansiva periódica alrededor del embudo
    if (G.cls === "rayo" && rank("r_destello")) {
      legT -= dt;
      if (legT <= 0) {
        legT = 8;
        const rad = 80;
        for (let k = 0; k < 24; k++) puffs.push({ x: T0.x + rand(-rad, rad), y: T0.y - rand(0, 20), r: rand(2, 5), life: 0.9, v: rand(14, 30), c: P.volt3 });
        props.forEach(p => { if (!p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < rad) destroyProp(p, true); });
        stalks.forEach(s => { if (Math.abs(screenX(s.x, s.z) - T0.x) < rad) { uprootStalk(s, rad); replant(s); } });
        flash = Math.max(flash, 0.5);
      }
    }
    for (let i = strikes.length - 1; i >= 0; i--) {
      const s = strikes[i];
      s.life -= dt;
      if (s.life <= 0) { strikes.splice(i, 1); continue; }
      for (let k = 1; k < s.pts.length; k++) {
        const a = s.pts[k - 1], b = s.pts[k];
        const n = Math.max(1, Math.abs(b[1] - a[1]));
        for (let j = 0; j <= n; j++) {
          const f = j / n;
          const px = a[0] + (b[0] - a[0]) * f, py = a[1] + (b[1] - a[1]) * f;
          PXL(px, py, s.life > 0.1 ? P.volt4 : P.volt2);
          if (s.life > 0.14) { PXL(px + 1, py, P.volt3); PXL(px - 1, py, P.volt2); }
        }
      }
      ditherEllipse(s.pts[s.pts.length - 1][0], s.pts[s.pts.length - 1][1], 12, 3, P.volt3, Math.round(12 * s.life * 5));
    }

    // ---- shark: orbiting predators
    if (G.cls === "shark") stepSharks(dt);
    // tiburones ancestrales: llueven del cielo y explotan al tocar el suelo
    if (G.cls === "shark" && rank("s_ancest")) {
      legT -= dt;
      if (legT <= 0) {
        legT = 5;
        const gx = T0.x + rand(-1, 1) * 150;
        for (let k = 0; k < 10; k++) puffs.push({ x: gx + rand(-30, 30), y: funnelTop() + rand(0, 20), r: rand(2, 4), life: 0.9, v: rand(40, 80), c: P.shk3 });
        props.forEach(p => { if (!p.dead && Math.abs(screenX(p.x, p.z) - gx) < 50) destroyProp(p, true); });
      }
    }

    // ---- escarcha: ventisca, permafrost, carámbanos, granizo y furia glacial
    if (G.cls === "escarcha") {
      if (rank("h_permafrost")) {
        dripT -= dt;
        if (dripT <= 0) {
          dripT = 0.5 / rank("h_permafrost");
          frost.push({ x: T0.x + rand(-50, 50), y: groundY(0.5), r: 6 + 3 * rank("h_permafrost"), life: 4 + rank("h_permafrost") });
        }
      }
      if (rank("h_glaciar") && Math.random() < dt * 3) {
        frost.push({ x: T0.x + rand(-16, 16) - T.dir * 40, y: groundY(0.5), r: 10, life: 3 });
      }
      for (let i = frost.length - 1; i >= 0; i--) {
        const f = frost[i];
        f.life -= dt;
        if (f.life <= 0) { frost.splice(i, 1); continue; }
        ditherEllipse(f.x, f.y, f.r, Math.max(1, f.r * 0.32), P.ice1, 11);
        ditherEllipse(f.x, f.y, f.r * 0.6, Math.max(1, f.r * 0.2), P.ice2, 9);
      }
      if (rank("h_carambano")) {
        clotT -= dt;
        if (clotT <= 0) {
          clotT = 1.3 / rank("h_carambano");
          const target = props.find(p => !p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < 190);
          if (target) clots.push({ x: T0.x, y: T0.y - 36, tx: screenX(target.x, target.z), ty: groundY(target.z), f: 0, prop: target, col: [P.ice2, P.ice3], kind: "carambano" });
        }
      }
      if (rank("h_granizo") || rank("h_blizzard") || rank("h_dragon")) {
        sporeT -= dt;
        if (sporeT <= 0) {
          const big = rank("h_blizzard") || rank("h_dragon");
          sporeT = (big ? 5 : 1.6) / Math.max(1, rank("h_granizo"));
          const gx = T0.x + rand(-1, 1) * (big ? 220 : 90);
          const rad = big ? 90 : 40;
          for (let k = 0; k < (big ? 40 : 16); k++) {
            puffs.push({ x: gx + rand(-rad, rad), y: funnelTop() + rand(0, 30), r: rand(1, 3), life: 0.9, v: rand(40, 90), c: k % 2 ? P.ice2 : P.ice3 });
          }
          props.forEach(p => { if (!p.dead && Math.abs(screenX(p.x, p.z) - gx) < rad) destroyProp(p, true); });
          animals.forEach((a, i) => { if (Math.abs(screenX(a.x, a.z) - gx) < rad) suckAnimal(a, i); });
        }
      }
    }

    // ---- magma: rastro de lava, ascuas, géiser, erupciones y furia volcánica
    if (G.cls === "magma") {
      if (rank("m_lava") && Math.random() < dt * 4) {
        lava.push({ x: T0.x + rand(-10, 10) - T.dir * 30, y: groundY(0.5), r: 5 + rank("m_lava"), life: 3 + rank("m_lava") });
      }
      for (let i = lava.length - 1; i >= 0; i--) {
        const l = lava[i];
        l.life -= dt;
        if (l.life <= 0) { lava.splice(i, 1); continue; }
        ditherEllipse(l.x, l.y, l.r, Math.max(1, l.r * 0.3), P.lava0, 12);
        ditherEllipse(l.x, l.y, l.r * 0.55, Math.max(1, l.r * 0.2), P.fire1, 10);
        if (Math.random() < 0.15) puffs.push({ x: l.x + rand(-l.r, l.r), y: l.y - 1, r: 1, life: 0.6, v: 6, c: P.fire2 });
      }
      if (rank("m_ascuas")) {
        dripT -= dt;
        if (dripT <= 0) {
          dripT = 0.16 / rank("m_ascuas");
          const target = props.find(p => !p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < 150);
          if (target && Math.random() < 0.4) destroyProp(target, true);
          for (let k = 0; k < 6; k++) puffs.push({ x: T0.x + rand(-70, 70), y: funnelTop() + rand(0, 30), r: rand(1, 3), life: 0.8, v: rand(20, 50), c: k % 2 ? P.fire2 : P.fire1 });
        }
      }
      if (rank("m_geiser")) {
        sporeT -= dt;
        if (sporeT <= 0) {
          sporeT = 1.4 / rank("m_geiser");
          const gx = T0.x + rand(-40, 40);
          for (let k = 0; k < 10; k++) puffs.push({ x: gx, y: T0.y - k * 2, r: 1 + k * 0.3, life: 0.8, v: 10, c: k > 5 ? P.fire2 : P.fire1 });
        }
      }
      if (rank("m_erupcion")) {
        clotT -= dt;
        if (clotT <= 0) {
          clotT = 1.5 / rank("m_erupcion");
          const target = props.find(p => !p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < 200);
          if (target) clots.push({ x: T0.x, y: T0.y - 40, tx: screenX(target.x, target.z), ty: groundY(target.z), f: 0, prop: target, col: [P.fire1, P.fire2], kind: "roca" });
        }
      }
      if (rank("m_volcan") || rank("m_meteoro")) {
        legT -= dt;
        if (legT <= 0) {
          legT = rank("m_volcan") ? 14 : 20;
          const gx = rank("m_meteoro") ? T0.x + rand(-1, 1) * 260 : T0.x;
          const rad = rank("m_volcan") ? 110 : 60;
          for (let k = 0; k < 30; k++) puffs.push({ x: gx + rand(-rad, rad), y: groundY(0.5) - rand(0, 20), r: rand(3, 8), life: 1, v: rand(20, 50), c: [P.fire1, P.fire2, P.fire3][k % 3] });
          props.forEach(p => { if (!p.dead && Math.abs(screenX(p.x, p.z) - gx) < rad) destroyProp(p, true); });
          stalks.forEach(s => { if (Math.abs(screenX(s.x, s.z) - gx) < rad) { uprootStalk(s, rad); replant(s); } });
          flash = Math.max(flash, 0.5);
          addShake(2);
        }
      }
    }

    // ---- arcoíris: fiesta y regalos al azar
    if (G.cls === "arcoiris") {
      if (rank("ar_fiesta")) {
        dripT -= dt;
        if (dripT <= 0) {
          dripT = 4 / rank("ar_fiesta");
          if (Math.random() < 0.5) spawnAnimal(worldAt(T.dir > 0 ? W + rand(40, 200) : -rand(40, 200), 0.5));
          else spawnPerson(worldAt(T.dir > 0 ? W + rand(40, 160) : -rand(40, 160), 0.45));
        }
      }
      if (rank("ar_unicornio") || rank("ar_potedeoro")) {
        legT -= dt;
        if (legT <= 0) {
          legT = rank("ar_potedeoro") ? 22 : 16;
          const gx = T0.x + rand(-1, 1) * 140;
          if (rank("ar_potedeoro")) {
            addXp(140);
            for (let k = 0; k < 30; k++) puffs.push({ x: gx + rand(-20, 20), y: T0.y - rand(0, 30), r: rand(2, 6), life: 1.1, v: rand(14, 30), c: [P.gold, P.wht3, P.rain2][k % 3] });
          } else {
            for (let k = 0; k < 24; k++) puffs.push({ x: gx + rand(-70, 70), y: groundY(0.5) - rand(0, 10), r: rand(2, 5), life: 0.9, v: rand(16, 34), c: pick([P.rain0, P.rain1, P.rain2, P.rain3]) });
            stalks.forEach(s => { if (Math.abs(screenX(s.x, s.z) - gx) < 90) { uprootStalk(s, 90); replant(s); } });
          }
        }
      }
    }

    // ---- tornados gemelos: un segundo embudo que succiona por su cuenta
    if (G.cls === "gemelos" && twins.length) {
      for (const tw of twins) tw.a += dt * (1.6 + 0.3 * rank("t_sincronia"));
      const orbit = 70 + 20 * rank("t_sincronia");
      if (rank("t_division")) {
        dripT -= dt;
        if (dripT <= 0) {
          dripT = (1.6 / rank("t_division")) / (rank("t_espejo") ? 1.7 : 1);
          const tw = twins[0];
          const twx = T0.x + Math.cos(tw.a) * orbit;
          const twy = T0.y - 20;
          const target = props.find(p => !p.dead && Math.abs(screenX(p.x, p.z) - twx) < 60);
          if (target) destroyProp(target, true);
          animals.forEach((a, i) => { if (Math.abs(screenX(a.x, a.z) - twx) < 50) suckAnimal(a, i); });
          for (let k = 0; k < 8; k++) puffs.push({ x: twx + rand(-8, 8), y: twy - rand(0, 8), r: rand(2, 5), life: 0.7, v: rand(8, 18), c: CLASSES.gemelos.accent });
        }
      }
      if (rank("t_resonancia")) {
        const tw = twins[0];
        const twx = T0.x + Math.cos(tw.a) * orbit;
        if (Math.abs(twx - T0.x) < 14 && Math.random() < dt * 6) {
          for (let k = 0; k < 14; k++) puffs.push({ x: T0.x + rand(-16, 16), y: T0.y - rand(0, 20), r: rand(2, 5), life: 0.8, v: rand(10, 22), c: P.twin2 });
          props.forEach(p => { if (!p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < 40) destroyProp(p, true); });
          if (rank("t_vinculo")) G.stability = clamp(G.stability + 3 * rank("t_vinculo"), 0, 100);
        }
      }
      if (rank("t_fusion")) {
        clotT -= dt;
        if (clotT <= 0) {
          clotT = rank("t_fusiontot") ? 999 : 12;
          G.fusion = 1;
          if (!rank("t_fusiontot")) setTimeout(() => { G.fusion = 0; recompute(); }, 1800);
          recompute();
        }
      }
    }
  }

  function summonStrike(sx) {
    const top = funnelTop();
    const pts = [];
    let x = sx + rand(-20, 20), y = top - 30;
    const gy = groundY(0.55);
    while (y < gy) { pts.push([Math.round(x), Math.round(y)]); y += rand(4, 9); x += rand(-5, 5); }
    pts.push([Math.round(x), Math.round(gy)]);
    strikes.push({ pts, life: 0.26 });
    Audio8.zap((sx / W) * 2 - 1);
    flash = Math.max(flash, 0.7);

    const hitList = [];
    props.forEach(p => {
      if (p.dead) return;
      if (Math.abs(screenX(p.x, p.z) - x) < 26) hitList.push(p);
    });
    const heavy = ["casa", "granero", "silo", "molino", "torre", "establo", "invernadero"];
    hitList.slice(0, 1 + 2 * (rank("r_cadena") > 0 ? 1 : 0)).forEach(p => {
      if (rank("r_impacto") || !heavy.includes(p.kind)) {
        destroyProp(p, true);
        if (rank("r_explo")) {
          const esx = screenX(p.x, p.z), esy = groundY(p.z);
          for (let k = 0; k < 14; k++) puffs.push({ x: esx + rand(-10, 10), y: esy - rand(0, 10), r: rand(2, 5), life: 0.8, v: rand(10, 22), c: P.volt2 });
          addShake(1.4);
        }
      }
    });
    animals.forEach((a, i) => { if (Math.abs(screenX(a.x, a.z) - x) < 20) suckAnimal(a, i); });
    if (rank("r_rebote")) {
      const bounce = animals.find(a => Math.abs(screenX(a.x, a.z) - x) < 90) || people.find(pe => Math.abs(screenX(pe.x, pe.z) - x) < 90);
      if (bounce) {
        const bx = screenX(bounce.x, bounce.z), by = groundY(bounce.z);
        for (let k = 1; k < 6; k++) PXL(x + (bx - x) * k / 6, y + (by - y) * k / 6, P.volt3);
      }
    }
    if (rank("r_ioniza")) addXp(4 * rank("r_ioniza"));
    if (rank("r_fulgor")) {
      for (let k = 0; k < 26; k++) puffs.push({ x: x + rand(-40, 40), y: gy - rand(0, 6), r: rand(2, 6), life: 0.9, v: rand(10, 24), c: P.volt3 });
      stalks.forEach(s => { if (Math.abs(screenX(s.x, s.z) - x) < 46) { uprootStalk(s, 40); replant(s); } });
    }
  }

  function stepSharks(dt) {
    const T0 = tor();
    const top = funnelTop(), span = T0.y - top;
    for (const sh of sharks) {
      if (sh.leap) {
        const L = sh.leap;
        L.f += dt * 0.9;
        const x = L.x0 + (L.x1 - L.x0) * L.f;
        const y = L.y0 + (L.y1 - L.y0) * L.f - Math.sin(L.f * Math.PI) * 40;
        drawShark(x, y, sh.big, L.x1 > L.x0 ? 1 : -1, 1);
        if (L.f >= 1) {
          if (L.prop && !L.prop.dead && rank("s_mordisco")) destroyProp(L.prop, true);
          Audio8.bite((x / W) * 2 - 1);
          if (rank("s_boomer")) {
            const back = props.find(p => !p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < 140);
            if (back) destroyProp(back, true);
          }
          sh.leap = null;
          if (rank("s_frenesi")) { G.frenzy = 1; setTimeout(() => { G.frenzy = 0; recompute(); }, 2500); recompute(); }
        }
        continue;
      }
      sh.a += dt * (2.4 + S.power) * (sh.big ? 0.6 : 1);
      sh.h += sh.vh * dt;
      if (sh.h > 560 || sh.h < 30) sh.vh *= -1;
      const f = clamp(sh.h / 620, 0, 1);
      const r = funnelR(sh.h) * T0.s * S.power * S.radius * 0.5;
      const depth = Math.sin(sh.a);
      const x = T0.x + Math.cos(sh.a) * r;
      const y = T0.y - span * f;
      drawShark(x, y, sh.big, Math.cos(sh.a + 1.4) > 0 ? 1 : -1, depth > 0 ? 1 : 0.6);

      // bite whatever the orbit sweeps past
      if (rank("s_mordisco") && depth > 0.6) {
        props.forEach(p => {
          if (p.dead) return;
          if (Math.abs(screenX(p.x, p.z) - x) < 8 && Math.abs(groundY(p.z) - y) < 12) {
            destroyProp(p, true);
            if (rank("s_element")) for (let k = 0; k < 6; k++) puffs.push({ x, y, r: rand(2, 4), life: 0.7, v: rand(8, 16), c: pick([P.fire2, P.ice2, P.volt3, P.acid3]) });
          }
        });
      }
      // leap out at a nearby target
      if (rank("s_salto") && !sh.leap && Math.random() < dt * 0.35 * rank("s_salto")) {
        const target = props.find(p => !p.dead && Math.abs(screenX(p.x, p.z) - T0.x) < 190);
        if (target) sh.leap = { f: 0, x0: x, y0: y, x1: screenX(target.x, target.z), y1: groundY(target.z) - 4, prop: target };
      }
      if (rank("s_dientes") && Math.random() < dt * 2 * rank("s_dientes")) {
        debris.push({
          ang: sh.a, rad: r + rand(4, 20), h: sh.h, vh: rand(-10, 30),
          spin: rand(-9, 9), rot: Math.random() * Math.PI, len: 1,
          pal: [P.shk3, P.shk4, P.white], life: 0.7, type: "diente"
        });
      }
    }
  }

  function drawShark(x, y, big, face, bright) {
    const u = big ? 2 : 1;
    const w = 9 * u, h = 4 * u;
    const body = bright > 0.8 ? P.shk2 : P.shk1;
    const belly = bright > 0.8 ? P.shk4 : P.shk3;
    x = Math.round(x); y = Math.round(y);
    // torso, tapered by hand
    for (let i = 0; i < w; i++) {
      const f = i / w;
      const th = Math.max(1, Math.round(h * Math.sin(Math.PI * clamp(f * 1.05, 0, 1)) + 0.4));
      R(x - (w / 2) + i * face, y - th / 2, 1, th, body);
      if (th > 2) PXL(x - (w / 2) + i * face, y + th / 2 - 1, belly);
    }
    R(x - face * (w / 2) - u, y - u, u * 2, u * 2, body);                // tail fin
    R(x - face * (w / 2) - u, y - u * 2, u, u, body);
    R(x + face * u, y - h / 2 - u * 1.5, u, u * 1.5, body);              // dorsal
    R(x + face * (w / 2 - u), y - 1, u, 1, P.out);                        // mouth line
    PXL(x + face * (w / 2 - u * 1.5), y - 1, P.white);                    // eye
    for (let k = 0; k < 3; k++) PXL(x + face * (w / 2 - u * 0.5), y - 1 + k * u * 0.6, P.white);  // teeth
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: PARTÍCULAS GENÉRICAS
  // Escombros, humo, chispas y demás partículas compartidas por todas las clases.
  // ═══════════════════════════════════════════════════════════════════════
  function stepDebris(dt, pass) {
    const T0 = tor();
    const top = funnelTop(), span = T0.y - top;

    for (let i = debris.length - 1; i >= 0; i--) {
      const p = debris[i];
      if (pass === "back") {
        p.ang += (7.4 * S.power) * dt * (14 / (p.rad + 9));
        const targetR = funnelR(p.h) * T0.s * S.power * S.radius * 0.5;
        p.rad += (targetR - p.rad) * Math.min(1, dt * 2.4);
        p.vh += (p.type === "tallo" ? 95 : 46) * S.power * dt;
        p.h += p.vh * dt;
        p.rot += p.spin * dt;
        if (p.h > 560) {
          if (p.type !== "tallo" && Math.random() < 0.5) {
            const f = Math.min(1, p.h / 620);
            flung.push({
              x: T0.x + Math.cos(p.ang) * p.rad, y: T0.y - span * f,
              vx: Math.cos(p.ang) * rand(20, 60) * S.power, vy: rand(-30, -6),
              rot: p.rot, spin: p.spin, len: p.len, type: p.type, pal: p.pal, kind: p.kind, life: 1
            });
            debris.splice(i, 1);
            continue;
          }
          p.life -= dt * 1.1;
        }
        if (p.life <= 0) { debris.splice(i, 1); continue; }
      }

      const depth = Math.sin(p.ang);
      if ((pass === "back") !== (depth <= 0)) continue;
      const f = Math.min(1, p.h / 620);
      const wob = Math.sin(t * 2.1 + f * 5.4) * 3 * f + Math.sin(t * 0.9 + f * 2.2) * 5 * f;
      drawPiece(T0.x + wob + Math.cos(p.ang) * p.rad, T0.y - span * f, p.rot, p.len, p, depth);
    }
  }

  function drawPiece(x, y, rot, len, p, depth) {
    const pal = p.pal || [P.wht1, P.wht2, P.wht3];
    const c = depth > 0.3 ? pal[2] : depth > -0.3 ? pal[1] : pal[0];
    if (p.life < 0.45 && ((x + y) | 0) % 2 === 0) return;
    if (p.type === "animal") {                       // whole animal tumbling
      const u = Math.max(1, len);
      box(x - u * 2, y - u, u * 4, u * 2, pal[1]);
      R(x + (Math.cos(rot) > 0 ? u * 2 : -u * 3), y - u * 2, u, u, pal[1]);
      for (let k = 0; k < 3; k++) PXL(x - u + k * u * 1.5, y + u, pal[0]);
      return;
    }
    if (p.type === "coche") {                        // car cartwheeling in the flow
      const u = Math.max(1, len);
      const vert = (((rot / (Math.PI / 2)) | 0) & 1) === 1;
      const w = vert ? u * 2 : u * 5, hh = vert ? u * 5 : u * 2;
      box(x - w / 2, y - hh / 2, w, hh, p.col || P.car1);
      R(x - w / 2, y - hh / 2, w, 1, P.met3);
      PXL(x + w / 2 - 1, y, P.lit2);
      return;
    }
    if (p.type === "persona") {                      // person, limbs flailing
      const u = Math.max(1, len);
      R(x, y - u * 2, u, u * 2, p.shirt || P.cloth0);
      R(x, y - u * 3, u, u, p.skin || P.skin1);
      const sw = Math.sin(rot * 3) * u;
      R(x - u, y - u * 2 + sw, u, u * 0.8, p.skin || P.skin1);
      R(x + u, y - u * 2 - sw, u, u * 0.8, p.skin || P.skin1);
      R(x, y, u * 0.7, u * 1.5, P.conc1);
      return;
    }
    const q = ((rot / (Math.PI / 2)) | 0) & 3;
    const L = Math.max(1, len);
    if (q === 1) R(x, y - L, 1, L * 2, c);
    else if (q === 3) { R(x - (L >> 1), y, L, 1, c); R(x, y - (L >> 1), 1, L, c); }
    else R(x - L, y, L * 2, 1, c);
  }

  function stepFlung(dt) {
    for (let i = flung.length - 1; i >= 0; i--) {
      const p = flung[i];
      p.vy += 110 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.spin * dt;
      const gy = groundY(T.z) + 2;
      if (p.y > gy) {
        puffs.push({ x: p.x, y: gy, r: 2, life: 1, v: 7, c: P.dust2 });
        Audio8.snap((p.x / W) * 2 - 1);
        flung.splice(i, 1);
        continue;
      }
      drawPiece(p.x, p.y, p.rot, p.len, p, 1);
    }
  }

  function stepPuffs(dt) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const q = puffs[i];
      q.r += q.v * dt;
      q.life -= dt * 0.85;
      if (q.life <= 0) { puffs.splice(i, 1); continue; }
      ditherEllipse(q.x, q.y, q.r, Math.max(1, q.r * 0.55), q.c || P.dust2, Math.round(10 * q.life));
    }
  }

  function stepBirds(dt) {
    for (const b of birds) {
      b.x += (T.dir > 0 ? 40 : -40) * dt + (b.x < T.x ? -18 : 18) * dt;
      b.ph += dt * 9;
      let sx = screenX(b.x, b.z);
      if (sx < -6) b.x = worldAt(W + 4, b.z);
      if (sx > W + 6) b.x = worldAt(-4, b.z);
      sx = screenX(b.x, b.z);
      const up = Math.sin(b.ph) > 0;
      PXL(sx - 1, b.y + (up ? -1 : 0), P.out);
      PXL(sx, b.y, P.out);
      PXL(sx + 1, b.y + (up ? -1 : 0), P.out);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: CLIMA
  // Relámpagos de fondo, destellos de luz y el temporizador de truenos ambientales.
  // ═══════════════════════════════════════════════════════════════════════
  function drawRain() {
    const T0 = tor();
    const drop = G.cls === "sangre" ? P.blood3 : G.cls === "acido" ? P.acid2 : P.sky5;
    const drop2 = G.cls === "sangre" ? P.blood1 : G.cls === "acido" ? P.acid1 : P.sky4;
    for (let x = 0; x < W; x++) {
      const d = (T0.x - 60) - x;
      if (d < 0) continue;
      ditherRect(x, horizon - 10, 1, H - BARH, drop2, clamp(Math.round(d / 12), 0, 4));
    }
    for (let i = 0; i < 90; i++) {
      const x = ((i * 137.5 + t * 90) % (W + 40)) - 20;
      const y = ((i * 71.3 + t * 190) % (H - BARH - horizon + 30)) + horizon - 26;
      PXL(x, y, drop);
      PXL(x - 1, y + 1, drop2);
    }
  }

  function drawLightning() {
    if (flash > 0.35) ditherRect(0, 0, W, H - BARH, P.white, Math.round(flash * 9));
    if (bolt && boltT > 0) {
      for (let i = 1; i < bolt.length; i++) {
        const a = bolt[i - 1], b = bolt[i];
        const n = Math.max(1, Math.abs(b[1] - a[1]));
        for (let k = 0; k <= n; k++) {
          const f = k / n;
          PXL(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, P.white);
        }
      }
    }
  }

  function makeBolt() {
    const pts = [];
    let x = rand(W * 0.15, W * 0.85), y = 0;
    while (y < horizon - 6) { pts.push([Math.round(x), Math.round(y)]); y += rand(4, 11); x += rand(-7, 7); }
    return pts;
  }

  function drawVignette() {
    for (let k = 0; k < 5; k++) {
      const lvl = 3 + k * 2;
      ditherRect(0, 0, 2 + k, H - BARH, P.void, lvl);
      ditherRect(W - 2 - k, 0, 2 + k, H - BARH, P.void, lvl);
      ditherRect(0, 0, W, 1 + k, P.void, lvl);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: HUD — interfaz en pantalla
  // Barra de experiencia, nivel, estadísticas y textos dibujados sobre el canvas.
  // ═══════════════════════════════════════════════════════════════════════
  const titleCv = document.createElement("canvas");
  const statCv = document.createElement("canvas");
  const barCv = document.createElement("canvas");

  function bake(cv, w, h, draw, color) {
    cv.width = Math.max(1, w | 0); cv.height = Math.max(1, h | 0);
    const cx = cv.getContext("2d");
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.fillStyle = "#fff";
    cx.textBaseline = "top";
    draw(cx);
    const img = cx.getImageData(0, 0, cv.width, cv.height);
    const d = img.data;
    const r = parseInt(color.slice(1, 3), 16), g = parseInt(color.slice(3, 5), 16), b = parseInt(color.slice(5, 7), 16);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 120) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; }
      else d[i + 3] = 0;
    }
    cx.putImageData(img, 0, 0);
  }
  const fontOf = px => px + "px " + getComputedStyle(document.body).fontFamily;

  function buildTitle() {
    bake(titleCv, Math.min(130, Math.round(W * 0.5)), 20, cx => {
      cx.font = "bold 10px " + getComputedStyle(document.body).fontFamily;
      cx.fillText("VORTICE", 0, 0);
      cx.fillText("SOBRE TRIGO", 0, 10);
    }, P.paper);
  }

  function buildStats() {
    const rows = [
      ["CLASE", CLASSES[G.cls].name.toUpperCase()],
      ["ZONA", ZONE_NAME[zoneAt(T.x)]],
      ["CULTIVO", String(G.uprooted)],
      ["ESTRUCTURAS", String(G.propsLost)],
      ["GANADO", String(G.animals)],
      ["VEHICULOS", String(G.cars)],
      ["GENTE", String(G.people)],
      ["CAZADORES", String(G.chasers)],
      ["RADIO", "x" + S.radius.toFixed(2)],
      ["FUERZA", "x" + S.power.toFixed(2)]
    ];
    const skills = Object.keys(G.ranks).filter(k => G.ranks[k] > 0);
    skills.slice(0, 6).forEach(k => {
      const def = SKILLS.gen.concat(SKILLS[G.cls] || []).find(s => s.id === k);
      if (def) rows.push([def.name.toUpperCase().slice(0, 11), "*".repeat(G.ranks[k])]);
    });
    const w = Math.min(96, Math.round(W * 0.4)), h = rows.length * 7 + 2;
    bake(statCv, w, h, cx => {
      cx.font = fontOf(7);
      rows.forEach((r, i) => {
        cx.fillText(r[0], 2, i * 7);
        cx.fillText(r[1], w - cx.measureText(r[1]).width - 1, i * 7);
      });
    }, P.paper);
  }

  function buildBarText() {
    const cname = CLASSES[G.cls].name.toUpperCase();
    const left = "NIV " + G.level + "  " + cname + "   WASD: MOVER";
    const right = Math.floor(G.xp) + " / " + G.xpNext + " XP";
    bake(barCv, W, 9, cx => {
      cx.font = fontOf(7);
      cx.fillText(left, 3, 1);
      cx.fillText(right, W - cx.measureText(right).width - 3, 1);
      if (G.pendingLevels > 0) {
        const s = "¡SUBIDA DE NIVEL!";
        cx.fillText(s, (W - cx.measureText(s).width) / 2, 1);
      }
    }, P.paper);
  }

  function drawHud() {
    ctx.drawImage(titleCv, 4, 3);
    R(4, 23, 34, 1, CLASSES[G.cls].accent);
    const dy = 27;
    ditherRect(3, dy - 1, statCv.width + 3, statCv.height + 3, P.ink, 9);
    R(3, dy - 1, 1, statCv.height + 3, CLASSES[G.cls].accent);
    ctx.drawImage(statCv, 5, dy);
  }

  // XP bar owns the bottom strip of the screen
  function drawXpBar() {
    const y = H - BARH;
    const accent = CLASSES[G.cls].accent;
    R(0, y, W, BARH, P.sky1);
    R(0, y, W, 1, P.out);
    R(0, y + 1, W, 1, P.sky3);

    const bx = 3, by = y + 11, bw = W - 6, bh = 4;
    R(bx - 1, by - 1, bw + 2, bh + 2, P.out);
    R(bx, by, bw, bh, P.sky2);
    const fill = Math.round(bw * clamp(G.xp / G.xpNext, 0, 1));
    R(bx, by, fill, bh, accent);
    R(bx, by, fill, 1, P.white);
    ditherRect(bx + fill, by, Math.min(6, bw - fill), bh, accent, 7);

    // stability: the chasers' iodide canisters eat into this
    const sy2 = by + bh + 2, sw = Math.round(bw * 0.42);
    R(bx - 1, sy2 - 1, sw + 2, 4, P.out);
    R(bx, sy2, sw, 2, P.road2);
    const sfill = Math.round(sw * G.stability / 100);
    const scol = G.stability > 60 ? P.grass4 : G.stability > 30 ? P.gold : P.alert;
    R(bx, sy2, sfill, 2, G.hitFlash > 0.4 ? P.white : scol);

    // rank pips: one per skill point spent
    let spent = 0;
    for (const k in G.ranks) spent += G.ranks[k];
    for (let i = 0; i < Math.min(spent, (((bw - sw) / 4) | 0)); i++) R(bx + sw + 6 + i * 4, sy2, 2, 2, accent);

    ctx.drawImage(barCv, 0, y + 1);
    if (G.pendingLevels > 0 && Math.sin(t * 8) > 0) R(0, y, W, 1, P.gold);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: BUCLE PRINCIPAL DEL JUEGO
  // El game loop: actualiza física y colisiones, y llama a todas las funciones de dibujo en cada frame.
  // ═══════════════════════════════════════════════════════════════════════
  let last = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const running = !paused && !levelUpOpen;

    if (running) {
      t += dt;

      // ---- WASD / arrows: A-D steer along the ground, W-S walk it in depth
      const ax = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
      const az = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
      const accel = 8.5, drag = 4.0;                 // curva frenética: arranca y frena rápido, misma en los dos ejes
      const furyBoost = G.cls === "sangre" && rank("b_furia") ? 1 + 0.5 * rank("b_furia") * G.fury : 1;
      const spx = S.speed * 3.2 * furyBoost;          // tope lateral: bien frenético, mucho más veloz que la profundidad
      const spz = 0.15 + S.speed * 0.0044;           // tope de profundidad, ligado a S.speed (un poco más pausado)
      T.vx += ax * spx * accel * dt;
      T.vx -= T.vx * drag * dt;
      T.vx = clamp(T.vx, -spx, spx);
      if (ax) T.dir = ax;
      T.x += T.vx * dt;

      T.vz += az * spz * accel * dt;
      T.vz -= T.vz * drag * dt;
      T.vz = clamp(T.vz, -spz, spz);
      const nz = T.z + T.vz * dt;
      T.z = clamp(nz, 0.34, 0.88);
      if (T.z !== nz) T.vz = 0;                      // no acumular impulso contra el borde
      G.track += Math.abs(T.vx * dt) * 1.6;
      G.stability = clamp(G.stability + dt * 2.4, 0, 100);   // it knits itself back together
      G.hitFlash = Math.max(0, G.hitFlash - dt * 2);
      G.fury = Math.max(0, G.fury - dt * 0.18);               // la furia decae sola

      if (follow) {
        // un solo filtro, rápido: la cámara sigue casi de inmediato el eje lateral, igual de
        // directa que la profundidad (que no pasa por ningún suavizado propio). El signo del
        // adelanto va a favor de T.dir: la cámara se corre HACIA donde avanzás, así el tornado
        // queda del lado de atrás de la pantalla y dejás ver más terreno por delante.
        const want = T.x + 150 * T.dir;
        cam.x += (want - cam.x) * (1 - Math.exp(-10 * dt));
      }

      flashNext -= dt;
      if (flashNext <= 0) {
        flash = 1; flashNext = rand(2.5, 9);
        thunderIn = rand(0.6, 2.4);
        bolt = makeBolt(); boltT = 0.09;
      }
      boltT -= dt;
      flash *= Math.pow(0.02, dt);
      if (thunderIn > 0) { thunderIn -= dt; if (thunderIn <= 0) { Audio8.thunder(); addShake(1.2); } }

      const T0 = tor();
      const near = clamp(1 - Math.abs(T0.x - W / 2) / (W * 0.55), 0, 1);
      cam.shake *= Math.pow(0.02, dt);                // decae solo — el shake ahora son impulsos puntuales
      if (cam.shake < 0.05) cam.shake = 0;
      Audio8.update(S.power, near * (0.35 + 0.65 * scaleAt(T.z)), (T0.x / W) * 2 - 1, true);
    } else {
      Audio8.update(S.power, 0, 0, false);
    }

    const sh = reduced ? 0 : cam.shake;
    const shx = Math.round(Math.sin(t * 61) * sh);
    const shy = Math.round(Math.cos(t * 47) * sh * 0.6);
    ctx.setTransform(1, 0, 0, 1, shx, shy);

    drawSky();
    drawWallCloud();
    drawTreeline();
    drawGround();
    drawDirtRoad();
    drawInflow();
    drawStalks();
    drawProps();
    stepAnimals(running ? dt : 0);
    stepCars(running ? dt : 0);
    stepPeople(running ? dt : 0);
    stepChasers(running ? dt : 0);
    drawFunnel(true);
    stepDebris(running ? dt : 0, "back");
    drawSubs();
    drawTwins();
    drawFunnel(false);
    drawFunnelStreaks();
    stepDebris(0, "front");
    drawDebrisFan();
    stepClass(running ? dt : 0);
    stepFlung(running ? dt : 0);
    stepPuffs(running ? dt : 0);
    stepBirds(running ? dt : 0);
    drawRain();
    drawLightning();
    drawVignette();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    hudClock += dt;
    if (hudClock > 0.2) { hudClock = 0; buildStats(); buildBarText(); }
    drawHud();
    drawXpBar();

    vctx.drawImage(buf, 0, 0, W, H, 0, 0, view.width, view.height);
    requestAnimationFrame(frame);
  }
  let hudClock = 0;

  // ═══════════════════════════════════════════════════════════════════════
  // SECCIÓN: CONEXIÓN DE EVENTOS Y ARRANQUE
  // Listeners de teclado/mouse, botones de la UI, resize, y arranque del juego.
  // ═══════════════════════════════════════════════════════════════════════
  const pauseBtn = el("pause");
  pauseBtn.addEventListener("click", () => {
    paused = !paused;
    pauseBtn.textContent = paused ? "▶" : "❚❚";
  });

  const soundBtn = el("sound");
  soundBtn.addEventListener("click", () => {
    const on = Audio8.toggle();
    soundBtn.setAttribute("aria-pressed", String(on));
  });

  const musicBtn = el("music");
  musicBtn.addEventListener("click", () => {
    const m = Audio8.toggleMusic();
    musicBtn.setAttribute("aria-pressed", String(m));
  });

  el("zoomIn").addEventListener("click", () => { zoomPref = clamp(zoomPref + 1, 2, 8); resize(); });
  el("zoomOut").addEventListener("click", () => { zoomPref = clamp(zoomPref - 1, 2, 8); resize(); });

  let drag = null;
  view.addEventListener("pointerdown", e => {
    drag = { x: e.clientX, cam: cam.x };
    follow = false;
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener("pointermove", e => { if (drag) cam.x = drag.cam - (e.clientX - drag.x) / SCALE; });
  view.addEventListener("pointerup", () => { drag = null; follow = true; });
  view.addEventListener("pointercancel", () => { drag = null; follow = true; });

  addEventListener("resize", () => { resize(); plantField(); });
  addEventListener("keydown", e => {
    if (levelUpOpen && "1234".includes(e.key)) { choose(+e.key - 1); return; }
    const k = e.key.toLowerCase();
    if ("wasd".includes(k) || k.startsWith("arrow")) { keys[k] = true; e.preventDefault(); return; }
    if (e.key === " ") { e.preventDefault(); pauseBtn.click(); }
    if (k === "m") soundBtn.click();
    if (k === "b") musicBtn.click();
  });
  addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });
  addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

  resize();
  recompute();
  plantField();
  buildStats();
  buildBarText();

  if (reduced) { t = 3.4; paused = true; pauseBtn.textContent = "▶"; }
  requestAnimationFrame(frame);
})();
