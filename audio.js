/**
 * Procedural Sega Arcade Audio Engine for CRAZY TAXI (Web Audio API)
 *
 * - Dynamic V8 Taxi Engine Synth (tracks speed, gear, airborne rev, and Crazy Dash!)
 * - Dynamic Tire Drift Screech
 * - Dual-tone Yellow Cab Horn
 * - Arcade SFX: Pickup chime, Drop-off cash-register fanfare, Crazy Dash whoosh,
 *   Crazy Combo ping, Crash thud, Countdown urgency ticks, Time Over buzzer
 * - Toggleable 188 BPM Skate-Punk Arcade Music Loop (zero external audio files!)
 */

export class CrazyAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicEnabled = true;
    this.initialized = false;

    // Continuous nodes
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;

    this.screechGain = null;
    this.screechFilter = null;

    // Skate-punk music sequencer state
    this.musicPlaying = false;
    this.musicStep = 0;
    this.musicTimer = null;
  }

  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 5;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.34 : 0;

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      this._setupEngine();
      this._setupScreech();
      this.initialized = true;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(mute) {
    this.muted = !!mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.02);
    }
    if (this.muted) {
      this.setDriveState(0, 0, false, false);
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.34 : 0.0001, this.ctx.currentTime, 0.05);
    }
  }

  _createNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _setupEngine() {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.value = 55;
    osc2.frequency.value = 110;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.Q.value = 2.0;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start();
    osc2.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineFilter = filter;
    this.engineGain = gain;
  }

  _setupScreech() {
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer(1.5);
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1950;
    bp.Q.value = 6.5;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start();

    this.screechFilter = bp;
    this.screechGain = gain;
  }

  /**
   * Update continuous V8 engine growl & tire drift screech every frame.
   */
  setDriveState(speedNorm, driftIntensity, isDash, active) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.05);
      this.screechGain.gain.setTargetAtTime(0.0001, now, 0.04);
      return;
    }

    const s = Math.max(0, Math.min(1.4, speedNorm));
    // Simulated 3-speed arcade transmission pitch wrap for authentic V8 shift feel!
    const gearCycle = (s * 2.2) % 1.0;
    const baseFreq = 46 + s * 48 + gearCycle * 36 + (isDash ? 32 : 0);

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.505, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(220 + s * 680 + (isDash ? 500 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.09 + Math.min(0.14, s * 0.11) + (isDash ? 0.06 : 0), now, 0.04);

    const screech = Math.max(0, Math.min(1, driftIntensity || 0));
    this.screechGain.gain.setTargetAtTime(screech > 0.12 ? screech * 0.18 : 0.0001, now, 0.03);
    this.screechFilter.frequency.setTargetAtTime(1650 + screech * 550, now, 0.04);
  }

  // ---------------------------------------------------------------------------
  // Upbeat 188 BPM Skate-Punk Arcade Music Sequencer
  // ---------------------------------------------------------------------------
  startMusic() {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.musicStep = 0;
    const eighthMs = (60 / 188 / 2) * 1000; // ~159ms per 8th note

    // Classic skate-punk 4-bar chord root progression (E5 -> G5 -> D5 -> A5 / C5 -> D5)
    const prog = [
      164.81, 164.81, 164.81, 164.81, 164.81, 164.81, 196.00, 196.00, // E5 -> G5
      196.00, 196.00, 196.00, 196.00, 146.83, 146.83, 146.83, 146.83, // G5 -> D5
      130.81, 130.81, 130.81, 130.81, 130.81, 130.81, 146.83, 146.83, // C5 -> D5
      164.81, 164.81, 196.00, 196.00, 220.00, 220.00, 196.00, 146.83  // E5 G5 A5 G5 D5
    ];

    this.musicTimer = setInterval(() => {
      if (!this.musicPlaying || !this.initialized || !this.ctx || this.muted || !this.musicEnabled) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const step = this.musicStep % prog.length;
      const root = prog[step];

      // 1. Palm-muted driving punk power chord (root + 5th)
      const g1 = this.ctx.createOscillator();
      const g2 = this.ctx.createOscillator();
      const gFilter = this.ctx.createBiquadFilter();
      const gGain = this.ctx.createGain();
      g1.type = 'sawtooth';
      g2.type = 'sawtooth';
      g1.frequency.setValueAtTime(root, now);
      g2.frequency.setValueAtTime(root * 1.498, now);
      gFilter.type = 'bandpass';
      gFilter.frequency.setValueAtTime(step % 4 === 0 ? 1150 : 820, now);
      gFilter.Q.value = 1.2;

      const accent = step % 2 === 0 ? 0.24 : 0.16;
      gGain.gain.setValueAtTime(0.001, now);
      gGain.gain.linearRampToValueAtTime(accent, now + 0.008);
      gGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

      g1.connect(gFilter);
      g2.connect(gFilter);
      gFilter.connect(gGain);
      gGain.connect(this.musicGain);
      g1.start(now);
      g2.start(now);
      g1.stop(now + 0.14);
      g2.stop(now + 0.14);

      // 2. Driving octave bass
      const bass = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bass.type = 'triangle';
      bass.frequency.setValueAtTime(root * 0.5, now);
      bGain.gain.setValueAtTime(0.26, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      bass.connect(bGain);
      bGain.connect(this.musicGain);
      bass.start(now);
      bass.stop(now + 0.14);

      // 3. Fast skate-punk kick / snare / hat beat
      const beat = step % 4;
      if (beat === 0 || beat === 3) {
        // Punchy kick
        const kOsc = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kOsc.type = 'sine';
        kOsc.frequency.setValueAtTime(140, now);
        kOsc.frequency.exponentialRampToValueAtTime(38, now + 0.08);
        kGain.gain.setValueAtTime(0.42, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        kOsc.connect(kGain);
        kGain.connect(this.musicGain);
        kOsc.start(now);
        kOsc.stop(now + 0.1);
      }
      if (beat === 2) {
        // Snappy punk snare
        const sn = this.ctx.createBufferSource();
        sn.buffer = this._createNoiseBuffer(0.09);
        const snHp = this.ctx.createBiquadFilter();
        snHp.type = 'highpass';
        snHp.frequency.value = 1100;
        const snGain = this.ctx.createGain();
        snGain.gain.setValueAtTime(0.28, now);
        snGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        sn.connect(snHp);
        snHp.connect(snGain);
        snGain.connect(this.musicGain);
        sn.start(now);
      }

      this.musicStep++;
    }, eighthMs);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Arcade SFX One-Shots
  // ---------------------------------------------------------------------------
  playHorn() {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (const f of [392, 493.88]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.setValueAtTime(0.14, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.23);
    }
  }

  playCrazyDash() {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.24);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playPickup() {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  playDropoff(speedy) {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Cash register bell + arcade chord!
    const notes = speedy
      ? [587.33, 739.99, 880, 1174.66, 1760]
      : [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => {
      const t = now + i * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === notes.length - 1 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.20, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playBonusTick(comboCount) {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freq = 680 + Math.min(8, comboCount || 1) * 115;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playCrash() {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer(0.22);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 0.2);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  playCountdownTick() {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playTimeOver() {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [440, 392, 349.23, 261.63];
    freqs.forEach((f, i) => {
      const t = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }
}
