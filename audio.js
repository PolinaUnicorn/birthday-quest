(function () {
  let ctx = null;
  let masterGain = null;   // overall mute control
  let musicGain = null;    // ambient pad + harp + heartbeat
  let sfxGain = null;      // dice, hits, rune tones, chimes, glissando
  let musicReverbSend = null; // fed FROM musicGain (post-fader) — silencing music also silences its reverb tail
  let sfxReverbSend = null;   // fed FROM sfxGain (post-fader) — same guarantee for sfx
  let muted = false;
  let started = false;
  let finaleActive = false;
  let ended = false;
  let musicVolume = 0.6;
  let sfxVolume = 0.7;
  let padOscillators = [];
  let chordIndex = 0;

  // warm, uplifting fantasy progression: C - G - Am - F (I - V - vi - IV)
  const CHORDS = [
    [130.81, 164.81, 196.0],  // C   (C3 E3 G3)
    [98.0, 123.47, 146.83],   // G   (G2 B2 D3)
    [110.0, 130.81, 164.81],  // Am  (A2 C3 E3)
    [87.31, 110.0, 130.81],   // F   (F2 A2 C3)
  ];
  const CHORD_HOLD_MS = 15000;
  const CHORD_GLIDE_S = 4.5;

  // ---------- per-zone melodic identity ----------
  // Each mini-game gets its own recognizable timbre/rhythm/register for the ambient
  // ostinato, layered on top of the same shared chord progression (for cohesion), rather
  // than just a filter tint. currentMotifKey picks which spec the running pluck-loop reads
  // on its NEXT note, so switching zones changes character smoothly, mid-loop.
  let currentMotifKey = 'default';
  const MOTIF_SPECS = {
    default:  { minGap: 2200, maxGap: 5400, type: 'triangle', octaves: [2, 4], gain: 0.09,  decay: 1.8, filterFrom: 3200, filterTo: 500  },
    riddles:  { minGap: 3000, maxGap: 6200, type: 'sine',     octaves: [1, 2], gain: 0.075, decay: 2.6, filterFrom: 1800, filterTo: 400  }, // slow, thoughtful, low
    fate:     { minGap: 1200, maxGap: 2600, type: 'triangle', octaves: [4, 8], gain: 0.085, decay: 1.0, filterFrom: 4200, filterTo: 900  }, // bright, playful, quick
    memory:   { minGap: 1500, maxGap: 3000, type: 'sine',     octaves: [4, 8], gain: 0.07,  decay: 0.7, filterFrom: 5200, filterTo: 1800 }, // crystalline, short bell-like
    alchemy:  { minGap: 900,  maxGap: 2100, type: 'triangle', octaves: [1, 2], gain: 0.08,  decay: 2.4, filterFrom: 1000, filterTo: 260  }, // warm, muffled, bubbling
    hall:     { minGap: 550,  maxGap: 1000, type: 'square',   octaves: [2, 4], gain: 0.05,  decay: 0.55,filterFrom: 2600, filterTo: 700  }, // urgent, pulsing, staccato
    boss:     { minGap: 1500, maxGap: 2200, type: 'square',   octaves: [2, 4], gain: 0.06,  decay: 0.4, filterFrom: 3200, filterTo: 900  }, // short, snappy pulse — cuts off quickly, doesn't ring out
    secret:   { minGap: 2600, maxGap: 4800, type: 'sine',     octaves: [4, 8], gain: 0.065, decay: 1.6, filterFrom: 4800, filterTo: 1600 }, // sparse, whimsical, airy
  };

  function buildReverbImpulse(seconds, decay) {
    const rate = ctx.sampleRate;
    const length = rate * seconds;
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
  }

  function start() {
    if (started) return;
    started = true;

    ctx = new (window.AudioContext || window.webkitAudioContext)();

    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 1;
    masterGain.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = musicVolume;
    musicGain.connect(masterGain);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = sfxVolume;
    sfxGain.connect(masterGain);

    const convolver = ctx.createConvolver();
    convolver.buffer = buildReverbImpulse(3.2, 2.2);
    convolver.connect(masterGain);

    // reverb sends are downstream of the channel faders, so 0 volume means true silence
    musicReverbSend = ctx.createGain();
    musicReverbSend.gain.value = 0.55;
    musicGain.connect(musicReverbSend);
    musicReverbSend.connect(convolver);

    sfxReverbSend = ctx.createGain();
    sfxReverbSend.gain.value = 0.3;
    sfxGain.connect(sfxReverbSend);
    sfxReverbSend.connect(convolver);

    buildPad();
    scheduleChordChanges();
    scheduleHarpPlucks();
    scheduleHeartbeat();

    updateButton();
  }

  function buildPad() {
    const chord = CHORDS[chordIndex];
    padOscillators = chord.map((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 1 ? 'triangle' : 'sine';
      osc.frequency.value = freq;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1300;
      filter.Q.value = 0.6;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(musicGain);
      osc.start();

      gain.gain.linearRampToValueAtTime(0.22 / chord.length, ctx.currentTime + 4 + i * 0.6);

      const breathe = () => {
        if (!ctx) return;
        const now = ctx.currentTime;
        const target = 0.16 + Math.random() * 0.14;
        gain.gain.linearRampToValueAtTime(target / chord.length, now + 5 + Math.random() * 3);
        setTimeout(breathe, 5000 + Math.random() * 3000);
      };
      setTimeout(breathe, 4000);

      return { osc, gain, filter };
    });
  }

  function scheduleChordChanges() {
    setTimeout(() => {
      if (!ctx || finaleActive) return;
      chordIndex = (chordIndex + 1) % CHORDS.length;
      const chord = CHORDS[chordIndex];
      const now = ctx.currentTime;
      padOscillators.forEach((p, i) => {
        p.osc.frequency.linearRampToValueAtTime(chord[i], now + CHORD_GLIDE_S);
      });
      scheduleChordChanges();
    }, CHORD_HOLD_MS);
  }

  function scheduleHarpPlucks() {
    const next = () => {
      if (!ctx || ended) return;
      const spec = MOTIF_SPECS[currentMotifKey] || MOTIF_SPECS.default;
      playPluck(spec);
      setTimeout(next, spec.minGap + Math.random() * (spec.maxGap - spec.minGap));
    };
    setTimeout(next, 3000);
  }

  function playPluck(spec) {
    spec = spec || MOTIF_SPECS.default;
    const chord = CHORDS[chordIndex];
    const mul = spec.octaves[Math.floor(Math.random() * spec.octaves.length)];
    const freq = chord[Math.floor(Math.random() * chord.length)] * mul;

    const osc = ctx.createOscillator();
    osc.type = spec.type;
    osc.frequency.value = freq;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(spec.filterFrom, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(spec.filterTo, ctx.currentTime + spec.decay * 0.75);

    const gain = ctx.createGain();
    gain.gain.value = 0;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(musicGain);

    const now = ctx.currentTime;
    gain.gain.linearRampToValueAtTime(spec.gain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + spec.decay);

    osc.start(now);
    osc.stop(now + spec.decay + 0.1);
  }

  function scheduleHeartbeat() {
    const next = () => {
      if (!ctx || ended) return;
      playDrumHit();
      setTimeout(next, 2600 + Math.random() * 900);
    };
    setTimeout(next, 6000);
  }

  function playDrumHit() {
    const bufferSize = ctx.sampleRate * 0.25;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 3);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 160;

    const gain = ctx.createGain();
    gain.gain.value = 0.16;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(musicGain);
    noise.start();
  }

  // ---------- mute / volume controls ----------
  function toggleMute() {
    if (!started) {
      start();
      return;
    }
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.linearRampToValueAtTime(muted ? 0 : 1, ctx.currentTime + 0.5);
    }
    updateButton();
  }

  function setMusicVolume(v) {
    musicVolume = Math.max(0, Math.min(1, v));
    if (musicGain && ctx) musicGain.gain.linearRampToValueAtTime(musicVolume, ctx.currentTime + 0.15);
  }

  function setSfxVolume(v) {
    sfxVolume = Math.max(0, Math.min(1, v));
    if (sfxGain && ctx) sfxGain.gain.linearRampToValueAtTime(sfxVolume, ctx.currentTime + 0.15);
  }

  function updateButton() {
    const btn = document.getElementById('musicToggle');
    if (btn) btn.textContent = muted ? '🔇' : '🔊';
  }

  // ---------- one-shot sfx helpers (all route through sfxGain only) ----------
  function playAchievementChime() {
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const startAt = ctx.currentTime + i * 0.09;
      [0, 6].forEach(detune => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = detune;

        const gain = ctx.createGain();
        gain.gain.value = 0;

        osc.connect(gain);
        gain.connect(sfxGain);

        gain.gain.setValueAtTime(0, startAt);
        gain.gain.linearRampToValueAtTime(0.11, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.9);

        osc.start(startAt);
        osc.stop(startAt + 1.0);
      });
    });
  }

  function playDiceTick() {
    if (!ctx) return;
    const bufferSize = ctx.sampleRate * 0.03;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800 + Math.random() * 800;
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.value = 0.045;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    noise.start();
  }

  function playDiceLand() {
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  function playTransition() {
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = ctx.sampleRate * 0.35;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.3);
    filter.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    noise.start(now);
  }

  // subtle, quiet tick on every button/interactive tap — deliberately understated so it layers
  // under the more distinctive one-shot sfx (dice, hits, chimes) instead of competing with them
  function playClick() {
    if (!ctx || muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.045);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  function playHallHit() {
    if (!ctx) return;
    const now = ctx.currentTime;

    [880, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now + i * 0.03);
      gain.gain.linearRampToValueAtTime(0.1, now + i * 0.03 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.5);

      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.55);
    });
  }

  const RUNE_TONES = {
    fire:      { freq: 233.08, type: 'triangle' },
    ice:       { freq: 523.25, type: 'sine' },
    lightning: { freq: 659.25, type: 'sawtooth' },
    nature:    { freq: 349.23, type: 'sine' },
  };

  function playRuneTone(rune) {
    if (!ctx) return;
    const spec = RUNE_TONES[rune];
    if (!spec) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = spec.type;
    osc.frequency.value = spec.freq;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.type === 'sawtooth' ? 2200 : 4000;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  // ---------- boss battle sfx ----------
  function playBossHit() {
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.18);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);

    // short noise crack layered on top for a punchier hit
    const bufferSize = ctx.sampleRate * 0.08;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.08;
    noise.connect(nGain);
    nGain.connect(sfxGain);
    noise.start(now);
  }

  function playBossGrowl() {
    // this fires on every miss during the boss fight, so it needs to be a dull, non-tonal thud —
    // no oscillator/sawtooth here at all, so there is no way for it to read as a brassy "honk"
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = ctx.sampleRate * 0.22;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    noise.start(now);
  }

  function playBossDefeat() {
    // a short triumphant ascending arpeggio — the boss losing is a WIN for the player,
    // so this should read as victory, not as the classic "sad trombone" descending-sawtooth fail cue
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [261.63, 329.63, 392.0, 523.25]; // C4 - E4 - G4 - C5, rising
    notes.forEach((freq, i) => {
      const startAt = now + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(0.1, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.45);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(startAt);
      osc.stop(startAt + 0.5);
    });
  }

  // ---------- zone accents: same chord progression, distinct colour + ostinato per location ----------
  const ZONE_ACCENTS = {
    riddles: { cutoff: 1100, reverb: 0.60 }, // Зал загадок — hushed, a little muted, focused
    fate:    { cutoff: 2600, reverb: 0.50 }, // Испытание судьбы — bright, snappy, a bit of drama
    memory:  { cutoff: 2200, reverb: 0.72 }, // Испытание мудрости — colder, brighter, more spacious
    alchemy: { cutoff: 820,  reverb: 0.32 }, // Мастерская зельевара — warmer, closer, a little muffled
    hall:    { cutoff: 2000, reverb: 0.40 }, // Финальный зал — tighter, more urgent, less wash
    boss:    { cutoff: 500,  reverb: 0.68 }, // Логово стража — dark, cavernous, heavy
    secret:  { cutoff: 3000, reverb: 0.80 }, // Секретная комната — airy, curious, spacious
    default: { cutoff: 1300, reverb: 0.55 },
  };

  function setZoneAccent(zone) {
    currentMotifKey = MOTIF_SPECS[zone] ? zone : 'default';
    if (!ctx || finaleActive) return;
    const accent = ZONE_ACCENTS[zone] || ZONE_ACCENTS.default;
    const now = ctx.currentTime;

    padOscillators.forEach(p => {
      if (p.filter) p.filter.frequency.linearRampToValueAtTime(accent.cutoff, now + 2.5);
    });
    if (musicReverbSend) musicReverbSend.gain.linearRampToValueAtTime(accent.reverb, now + 2.5);
  }

  // ---------- finale: chest opens, music blooms into a bright sustained chord ----------
  function enterFinale() {
    if (!ctx || finaleActive) return;
    finaleActive = true;

    const finaleChord = [261.63, 329.63, 392.0];
    const now = ctx.currentTime;

    padOscillators.forEach((p, i) => {
      p.osc.frequency.linearRampToValueAtTime(finaleChord[i], now + 3.5);
      p.gain.gain.cancelScheduledValues(now);
      p.gain.gain.linearRampToValueAtTime(0.3 / finaleChord.length, now + 3.5);
    });

    if (musicReverbSend) musicReverbSend.gain.linearRampToValueAtTime(0.75, now + 3.5);

    playGlissando();
  }

  function playGlissando() {
    if (!ctx) return;
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const startAt = ctx.currentTime + 0.6 + i * 0.14;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, startAt);
      gain.gain.linearRampToValueAtTime(0.09, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 1.4);

      osc.connect(gain);
      gain.connect(musicGain);
      osc.start(startAt);
      osc.stop(startAt + 1.5);
    });
  }

  // ---------- outro: the story closes, sound fades to silence ----------
  function playOutro() {
    if (!ctx || ended) return;
    ended = true;
    const now = ctx.currentTime;

    padOscillators.forEach(p => {
      p.gain.gain.cancelScheduledValues(now);
      // natural exponential decay reads far smoother to the ear than a linear ramp
      p.gain.gain.setTargetAtTime(0.0001, now, 3.2);
    });
    if (musicReverbSend) musicReverbSend.gain.setTargetAtTime(0.0001, now + 1, 3.5);
    if (musicGain) musicGain.gain.setTargetAtTime(0.0001, now + 1.5, 3);
    if (masterGain) masterGain.gain.setTargetAtTime(0.0001, now + 4, 3.5);
  }

  window.questAudio = {
    start, toggleMute, playAchievementChime,
    setMusicVolume, setSfxVolume,
    playDiceTick, playDiceLand, playHallHit, playRuneTone,
    playBossHit, playBossGrowl, playBossDefeat,
    playTransition, setZoneAccent, playClick,
    enterFinale, playOutro
  };

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('musicToggle');
    if (btn) btn.addEventListener('click', () => window.questAudio.toggleMute());

    const musicSlider = document.getElementById('musicVolumeSlider');
    if (musicSlider) {
      musicSlider.addEventListener('input', () => {
        if (!started) start();
        window.questAudio.setMusicVolume(musicSlider.value / 100);
      });
    }

    const sfxSlider = document.getElementById('sfxVolumeSlider');
    if (sfxSlider) {
      sfxSlider.addEventListener('input', () => {
        if (!started) start();
        window.questAudio.setSfxVolume(sfxSlider.value / 100);
      });
    }

    const collapseToggle = document.getElementById('audioCollapseToggle');
    const sliders = document.getElementById('audioSliders');
    if (collapseToggle && sliders) {
      collapseToggle.addEventListener('click', () => {
        sliders.classList.toggle('collapsed');
      });
    }
  });
})();
