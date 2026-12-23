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
    if (now - this.lastPickupTime < 1.2) {
      this.combo = Math.min(this.combo + 1, 7);
    } else {
      this.combo = 0;
    }
    this.lastPickupTime = now;

    const pitchScale = Math.pow(1.06, this.combo);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(988 * pitchScale, now);
    osc.frequency.setValueAtTime(1480 * pitchScale, now + 0.05);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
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
