// Lightweight Web Audio API sound effects + cozy chill Christmas music box
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicEnabled = true;
    this.musicTimer = null;
    this.noteIndex = 0;
    this.combo = 0;
    this.lastPickupTime = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(flag) {
    this.muted = flag;
    if (flag) {
      this.stopMusic();
    } else if (this.musicEnabled) {
      this.startMusic();
    }
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (!this.musicEnabled || this.muted) {
      this.stopMusic();
    } else {
      this.startMusic();
    }
    return this.musicEnabled;
  }

  // Chill, dreamy "Silent Night" arrangement: [melodyMidi, durationBeats, chordMidis[]]
  static MELODY = [
    // "Silent night, holy night"
    [67, 1.5, [48, 55, 64]], [69, 0.5, null], [67, 1.0, null], [64, 3.0, [48, 55, 60]],
    [67, 1.5, [48, 55, 64]], [69, 0.5, null], [67, 1.0, null], [64, 3.0, [48, 55, 60]],
    // "All is calm, all is bright"
    [74, 2.0, [43, 50, 59]], [74, 1.0, null], [71, 3.0, [43, 50, 55]],
    [72, 2.0, [48, 55, 60]], [72, 1.0, null], [67, 3.0, [48, 52, 55]],
    // "Round yon virgin mother and child"
    [69, 2.0, [45, 53, 60]], [69, 1.0, null], [72, 1.5, [45, 53, 60]], [71, 0.5, null], [69, 1.0, null],
    [67, 1.5, [48, 55, 64]], [69, 0.5, null], [67, 1.0, null], [64, 3.0, [48, 55, 60]],
    // "Sleep in heavenly peace"
    [74, 2.0, [43, 50, 59]], [74, 1.0, null], [77, 1.5, [43, 53, 59]], [74, 0.5, null], [71, 1.0, null],
    [72, 3.0, [48, 55, 60]], [76, 3.0, [48, 55, 64]],
    [72, 1.5, [48, 55, 60]], [67, 0.5, null], [64, 1.0, null],
    [67, 1.5, [43, 53, 59]], [65, 0.5, null], [62, 1.0, null],
    [60, 6.0, [48, 55, 60]]
  ];

  midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  startMusic() {
    if (this.muted || !this.musicEnabled || this.musicTimer) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const beatMs = 460; // Cozy relaxed ~130 eighth-beat -> calm dreamy waltz feel
    const playNext = () => {
      if (this.muted || !this.musicEnabled) {
        this.stopMusic();
        return;
      }
      const c = this.ensureContext();
      if (!c) return;

      const [melodyMidi, beats, chord] = SoundFX.MELODY[this.noteIndex];
      this.noteIndex = (this.noteIndex + 1) % SoundFX.MELODY.length;

      const now = c.currentTime;
      const dur = (beats * beatMs) / 1000;

      // Soft dreamy melody chime
      if (melodyMidi > 0) {
        const osc = c.createOscillator();
        const overtone = c.createOscillator();
        const gain = c.createGain();
        const filter = c.createBiquadFilter();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(this.midiToFreq(melodyMidi), now);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(this.midiToFreq(melodyMidi) * 2, now);

        const overGain = c.createGain();
        overGain.gain.setValueAtTime(0.08, now);
        overGain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(dur * 1.1, 1.2));

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, now);

        gain.gain.setValueAtTime(0.0008, now);
        gain.gain.linearRampToValueAtTime(0.042, now + 0.045);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + Math.min(dur * 1.45, 2.2));

        osc.connect(gain);
        overtone.connect(overGain);
        overGain.connect(gain);
        gain.connect(filter);
        filter.connect(c.destination);

        osc.start(now);
        overtone.start(now);
        osc.stop(now + Math.min(dur * 1.5, 2.3));
        overtone.stop(now + Math.min(dur * 1.5, 2.3));
      }

      // Warm mellow Rhodes-like pad chord
      if (chord && chord.length) {
        for (const m of chord) {
          const pOsc = c.createOscillator();
          const pGain = c.createGain();
          const pFilter = c.createBiquadFilter();
          pOsc.type = 'triangle';
          pOsc.frequency.setValueAtTime(this.midiToFreq(m), now);
          pFilter.type = 'lowpass';
          pFilter.frequency.setValueAtTime(620, now);

          pGain.gain.setValueAtTime(0.0005, now);
          pGain.gain.linearRampToValueAtTime(0.014, now + 0.25);
          pGain.gain.exponentialRampToValueAtTime(0.0005, now + 2.4);

          pOsc.connect(pFilter);
          pFilter.connect(pGain);
          pGain.connect(c.destination);
          pOsc.start(now);
          pOsc.stop(now + 2.45);
        }
      }

      this.musicTimer = setTimeout(playNext, beats * beatMs);
    };

    playNext();
  }

  stopMusic() {
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playGift() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm low-pass filter so every blink sound feels soft, cozy, and chill
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.connect(ctx.destination);

    // 6 distinct chill blink sounds (randomly chosen each pickup)
    const variant = Math.floor(Math.random() * 6);
    const baseNotes = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25]; // G4..E5 warm range
    const f = baseNotes[Math.floor(Math.random() * baseNotes.length)];

    const playTone = (freq, startOffset, dur, type = 'sine', vol = 0.065, slideTo = null) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      const t0 = now + startOffset;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur * 0.7);
      g.gain.setValueAtTime(0.0008, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(g);
      g.connect(lp);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    };

    if (variant === 0) {
      // Soft kalimba pluck
      playTone(f, 0, 0.24, 'sine', 0.075);
      playTone(f * 2, 0, 0.11, 'triangle', 0.022);
    } else if (variant === 1) {
      // Gentle dreamy double-blink (fifth interval)
      playTone(f, 0, 0.2, 'sine', 0.055);
      playTone(f * 1.498, 0.055, 0.24, 'sine', 0.05);
    } else if (variant === 2) {
      // Cozy muffled bubble-pop blink
      playTone(f * 0.85, 0, 0.14, 'sine', 0.07, f * 1.35);
    } else if (variant === 3) {
      // Warm wooden celesta tap
      playTone(f * 1.25, 0, 0.22, 'triangle', 0.05);
      playTone(f * 2.5, 0, 0.1, 'sine', 0.018);
    } else if (variant === 4) {
      // Soft harp harmonic
      playTone(f, 0, 0.28, 'sine', 0.06);
      playTone(f * 1.25, 0.04, 0.24, 'sine', 0.04);
      playTone(f * 1.5, 0.08, 0.22, 'sine', 0.032);
    } else {
      // Chill descending twilight blink
      playTone(f * 1.5, 0, 0.19, 'sine', 0.052, f * 1.25);
    }
  }

  playPowerup() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [659, 880, 1175, 1568].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playIceBlast() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1) Crisp sky-lightning crack (short filtered noise burst)
    const bufLen = Math.floor(ctx.sampleRate * 0.32);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.07));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(1400, now);
    nFilter.Q.setValueAtTime(0.8, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 2) Deep soft thunder thump
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(150, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.38);
    subG.gain.setValueAtTime(0.16, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    sub.connect(subG);
    subG.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.44);

    // 3) Crystalline ice shatter shimmer
    [1320, 1760, 2093].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.025;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.22);
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playSlowMo() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.55);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playJump() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playSlide() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.22);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playCrash() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.34);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playButton() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}
