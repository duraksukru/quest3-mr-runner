// Lightweight Web Audio API sound effects + procedural Jingle Bells music box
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

  // Cheerful Jingle Bells chorus + soft bass notes (MIDI, duration in beats)
  static MELODY = [
    // "Jingle bells, jingle bells, jingle all the way"
    [76, 1, 60], [76, 1, 0], [76, 2, 55],
    [76, 1, 60], [76, 1, 0], [76, 2, 55],
    [76, 1, 60], [79, 1, 0], [72, 1.5, 55], [74, 0.5, 0],
    [76, 4, 60],
    // "Oh what fun it is to ride in a one-horse open sleigh"
    [77, 1, 53], [77, 1, 0], [77, 1.5, 60], [77, 0.5, 0],
    [77, 1, 60], [76, 1, 0], [76, 1, 55], [76, 0.5, 0], [76, 0.5, 0],
    [76, 1, 55], [74, 1, 0], [74, 1, 50], [76, 1, 0],
    [74, 2, 55], [79, 2, 55],
    // Repeat with resolution
    [76, 1, 60], [76, 1, 0], [76, 2, 55],
    [76, 1, 60], [76, 1, 0], [76, 2, 55],
    [76, 1, 60], [79, 1, 0], [72, 1.5, 55], [74, 0.5, 0],
    [76, 4, 60],
    [77, 1, 53], [77, 1, 0], [77, 1.5, 60], [77, 0.5, 0],
    [77, 1, 60], [76, 1, 0], [76, 1, 55], [76, 0.5, 0], [76, 0.5, 0],
    [79, 1, 55], [79, 1, 0], [77, 1, 50], [74, 1, 0],
    [72, 4, 48]
  ];

  midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  startMusic() {
    if (this.muted || !this.musicEnabled || this.musicTimer) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const beatMs = 245; // Crisp upbeat holiday tempo
    const playNext = () => {
      if (this.muted || !this.musicEnabled) {
        this.stopMusic();
        return;
      }
      const c = this.ensureContext();
      if (!c) return;

      const [melodyMidi, beats, bassMidi] = SoundFX.MELODY[this.noteIndex];
      this.noteIndex = (this.noteIndex + 1) % SoundFX.MELODY.length;

      const now = c.currentTime;
      const dur = (beats * beatMs) / 1000;

      // Music-box bell lead
      if (melodyMidi > 0) {
        const osc = c.createOscillator();
        const overtone = c.createOscillator();
        const gain = c.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(this.midiToFreq(melodyMidi), now);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(this.midiToFreq(melodyMidi) * 2, now);

        const overGain = c.createGain();
        overGain.gain.setValueAtTime(0.18, now);
        overGain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(dur * 0.9, 0.38));

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(dur * 1.15, 0.55));

        osc.connect(gain);
        overtone.connect(overGain);
        overGain.connect(gain);
        gain.connect(c.destination);

        osc.start(now);
        overtone.start(now);
        osc.stop(now + dur + 0.15);
        overtone.stop(now + dur + 0.15);
      }

      // Soft warm bass accompaniment
      if (bassMidi > 0) {
        const bOsc = c.createOscillator();
        const bGain = c.createGain();
        bOsc.type = 'triangle';
        bOsc.frequency.setValueAtTime(this.midiToFreq(bassMidi), now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.032, now + 0.02);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(dur * 1.3, 0.65));
        bOsc.connect(bGain);
        bGain.connect(c.destination);
        bOsc.start(now);
        bOsc.stop(now + dur + 0.18);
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
    gain.gain.setValueAtTime(0.11, now);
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
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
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
    gain.gain.setValueAtTime(0.15, now);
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
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}
