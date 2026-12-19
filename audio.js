/**
 * Procedural Sega Arcade Audio & Voice Engine for CRAZY TAXI (Web Audio + Web Speech API)
 *
 * - Dynamic V8 Taxi Engine Synth (tracks speed, gear, airborne rev, and Crazy Dash!)
 * - Dynamic Tire Drift Screech + Dual-tone Yellow Cab Horn + Cash Register Cha-Ching
 * - 188 BPM Skate-Punk Arcade Music Loop (power chords, lead guitar riff, bass, kick/snare/hi-hat)
 * - Authentic 1999 Crazy Taxi Arcade Voice Engine:
 *   - Hyped Sega Arcade Announcer ("Hey hey hey!", "Ready, GO!", "Crazy Dash!", "Speedy!", "Time's up!")
 *   - Distinct voice profiles & quips for AXEL, B.D. JOE, GENA, and GUS
 *   - Dynamic Passenger voices naming exact landmarks & reacting to stunts, crashes & drop-offs
 *   - Priority queue + cooldown anti-spam + automatic BGM ducking + synced HUD captions
 */

export const VOICE_PROFILES = {
  announcer:  { label: 'ANNOUNCER', role: 'announcer', pitch: 0.78, rate: 1.15, volume: 1.0,  gender: 'male'   },
  axel:       { label: 'AXEL',      role: 'driver',    pitch: 1.04, rate: 1.18, volume: 0.96, gender: 'male'   },
  bdjoe:      { label: 'B.D. JOE',  role: 'driver',    pitch: 0.88, rate: 1.14, volume: 0.96, gender: 'male'   },
  gena:       { label: 'GENA',      role: 'driver',    pitch: 1.24, rate: 1.20, volume: 0.96, gender: 'female' },
  gus:        { label: 'GUS',       role: 'driver',    pitch: 0.68, rate: 1.04, volume: 0.98, gender: 'male'   },
  customer_m: { label: 'CUSTOMER',  role: 'customer',  pitch: 0.96, rate: 1.18, volume: 0.95, gender: 'male'   },
  customer_f: { label: 'CUSTOMER',  role: 'customer',  pitch: 1.28, rate: 1.20, volume: 0.95, gender: 'female' }
};

export const DRIVER_QUIPS = {
  axel: {
    select: 'Axel! All right, let\'s make some crazy money!',
    pickup: ['All right, hold on tight!', 'No problem, let\'s roll!', 'Yeah! Let\'s burn some rubber!'],
    stunt:  ['Woohoo! Yeah!', 'Check this out!', 'Full throttle baby!'],
    crash:  ['Aw man, watch it!', 'Hey! Outta the road!']
  },
  bdjoe: {
    select: 'B.D. Joe! Hey hey, let\'s get crazy!',
    pickup: ['You got it, baby! Hang on!', 'Oh yeah, we\'re flying now!', 'Right away, let\'s groove!'],
    stunt:  ['Smooth as silk!', 'Oh yeah! That\'s crazy!', 'Feel the rhythm!'],
    crash:  ['Watch the paint, man!', 'Whoa, easy there!']
  },
  gena: {
    select: 'Gena! Buckle up, we\'re flying!',
    pickup: ['No sweat! Hang on!', 'Fastest cab in town, let\'s go!', 'You picked the right driver!'],
    stunt:  ['Ha! Nailed it!', 'Too fast for ya!', 'Yeah, that\'s how it\'s done!'],
    crash:  ['Hey, watch where you\'re going!', 'Outta my lane!']
  },
  gus: {
    select: 'Gus! Sit down and hang onto your hat!',
    pickup: ['Alright, sit tight!', 'You\'re in good hands, let\'s move!', 'Step on it, old school!'],
    stunt:  ['Now that\'s driving!', 'Still got it!', 'Eat my dust!'],
    crash:  ['Get outta my way!', 'Hey! Learn to drive!']
  }
};

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class CrazyAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicEnabled = true;
    this.voiceEnabled = true;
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

    // Arcade Voice Engine state
    this.onVoiceCaption = null;
    this._voices = [];
    this._currentPriority = 0;
    this._speakingUntil = 0;
    this._cooldowns = new Map();
    this._duckTimer = null;
    this._followUpTimer = null;
    this._customerCounter = 0;

    this._initSpeechVoices();
  }

  _initSpeechVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const load = () => {
      try {
        const list = window.speechSynthesis.getVoices();
        if (list && list.length > 0) this._voices = list;
      } catch (_) {
        // ignore speech synthesis restrictions
      }
    };
    load();
    try {
      window.speechSynthesis.addEventListener('voiceschanged', load);
    } catch (_) {
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  _pickSpeechVoice(gender) {
    if (!this._voices || this._voices.length === 0) return null;
    const en = this._voices.filter((v) => /^en/i.test(v.lang || ''));
    const pool = en.length > 0 ? en : this._voices;
    const femaleRe = /(female|samantha|victoria|karen|zira|tessa|moira|aria|jenny|google us english|susan|fiona|kate|ava)/i;
    const maleRe = /(male|alex|daniel|fred|david|mark|guy|tom|aaron|oliver|george|arthur|ralph)/i;

    if (gender === 'female') {
      const match = pool.find((v) => femaleRe.test(v.name || ''));
      if (match) return match;
    } else if (gender === 'male') {
      const match = pool.find((v) => maleRe.test(v.name || ''));
      if (match) return match;
    }
    return pool[0] || null;
  }

  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 5;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.32 : 0;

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
    this._initSpeechVoices();
  }

  setMuted(mute) {
    this.muted = !!mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
    if (this.muted) {
      this.setDriveState(0, 0, false, false);
      this.cancelSpeech();
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.32 : 0.0001, this.ctx.currentTime, 0.05);
    }
  }

  setVoiceEnabled(enabled) {
    this.voiceEnabled = !!enabled;
    if (!this.voiceEnabled) {
      this.cancelSpeech();
    }
  }

  cancelSpeech() {
    if (this._followUpTimer) {
      clearTimeout(this._followUpTimer);
      this._followUpTimer = null;
    }
    this._currentPriority = 0;
    this._speakingUntil = 0;
    this._restoreMusicDuck();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {
        // ignore
      }
    }
  }

  _duckMusic(durationMs) {
    if (!this.musicGain || !this.ctx || !this.musicEnabled) return;
    this.musicGain.gain.setTargetAtTime(0.14, this.ctx.currentTime, 0.03);
    if (this._duckTimer) clearTimeout(this._duckTimer);
    this._duckTimer = setTimeout(() => this._restoreMusicDuck(), Math.max(400, durationMs));
  }

  _restoreMusicDuck() {
    if (this._duckTimer) {
      clearTimeout(this._duckTimer);
      this._duckTimer = null;
    }
    if (this.musicGain && this.ctx && this.musicEnabled) {
      this.musicGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.12);
    }
  }

  /**
   * Core Crazy Taxi voice dispatcher:
   * - Respects priority & per-category cooldowns
   * - Ducks BGM during speech
   * - Emits caption callback for the HUD voice banner
   * - Uses Web Speech API when available + punchy arcade vocal sting fallback
   */
  speak(text, profileKey = 'announcer', opts = {}) {
    if (!text) return false;
    const priority = opts.priority ?? 1;
    const cooldownKey = opts.cooldownKey || null;
    const cooldownMs = opts.cooldownMs || 0;
    const nowMs = Date.now();

    if (cooldownKey && cooldownMs > 0) {
      const prev = this._cooldowns.get(cooldownKey) || 0;
      if (nowMs - prev < cooldownMs) return false;
    }

    // Do not interrupt a higher-priority line with lower-priority chatter
    if (nowMs < this._speakingUntil && priority < this._currentPriority) {
      return false;
    }

    if (cooldownKey) this._cooldowns.set(cooldownKey, nowMs);

    const profile = VOICE_PROFILES[profileKey] || VOICE_PROFILES.announcer;
    const estDurationMs = Math.min(3400, Math.max(950, text.length * 52));
    this._currentPriority = priority;
    this._speakingUntil = nowMs + estDurationMs;

    if (typeof this.onVoiceCaption === 'function') {
      this.onVoiceCaption(profile.label, text, profile.role, estDurationMs + 450);
    }

    if (this.muted || !this.voiceEnabled) return true;

    // Subtle arcade radio-pop sting on announcer / driver lines
    if (opts.sting !== false) {
      this._playVoiceSting(profile.role);
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
      try {
        if (priority >= 2 || nowMs < this._speakingUntil) {
          window.speechSynthesis.cancel();
        }
        const utt = new SpeechSynthesisUtterance(text);
        const chosen = this._pickSpeechVoice(profile.gender);
        if (chosen) utt.voice = chosen;
        utt.lang = (chosen && chosen.lang) || 'en-US';
        utt.pitch = Math.max(0.5, Math.min(2.0, profile.pitch + (opts.pitchJitter || 0)));
        utt.rate = Math.max(0.7, Math.min(1.6, profile.rate));
        utt.volume = profile.volume;

        this._duckMusic(estDurationMs + 250);
        utt.onend = () => {
          this._currentPriority = 0;
          this._speakingUntil = 0;
          this._restoreMusicDuck();
        };
        utt.onerror = () => {
          this._currentPriority = 0;
          this._speakingUntil = 0;
          this._restoreMusicDuck();
        };
        window.speechSynthesis.speak(utt);
      } catch (_) {
        // Fallback: Web Audio sting already played + HUD caption shown
      }
    }
    return true;
  }

  _playVoiceSting(role) {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = role === 'announcer' ? 'sawtooth' : 'triangle';
    const f0 = role === 'announcer' ? 220 : (role === 'customer' ? 540 : 340);
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.45, now + 0.055);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  // ---------------------------------------------------------------------------
  // Iconic Crazy Taxi Voice Events
  // ---------------------------------------------------------------------------
  speakDriverSelect(driver) {
    if (!driver) return;
    const q = DRIVER_QUIPS[driver.id] || DRIVER_QUIPS.axel;
    this.speak(q.select, driver.id, { priority: 2, cooldownKey: 'select', cooldownMs: 250 });
  }

  speakStartGo(driver) {
    if (this._followUpTimer) clearTimeout(this._followUpTimer);
    this.speak('Hey hey hey! Make some crazy money! Ready? GO!', 'announcer', { priority: 3 });
    if (driver) {
      const q = DRIVER_QUIPS[driver.id] || DRIVER_QUIPS.axel;
      this._followUpTimer = setTimeout(() => {
        this.speak(pickRandom(q.pickup), driver.id, { priority: 1, cooldownKey: 'startAck', cooldownMs: 1000 });
      }, 2200);
    }
  }

  speakPickup(driver, landmarkName) {
    if (this._followUpTimer) clearTimeout(this._followUpTimer);
    this._customerCounter++;
    const custProfile = (this._customerCounter % 2 === 0) ? 'customer_f' : 'customer_m';
    const pitchJitter = ((this._customerCounter % 3) - 1) * 0.08;
    const templates = [
      `Take me to ${landmarkName}!`,
      `Hey taxi! ${landmarkName}, step on it!`,
      `Hurry! Get me to ${landmarkName}!`,
      `Quick! To ${landmarkName}, please!`
    ];
    this.speak(pickRandom(templates), custProfile, { priority: 2, pitchJitter });

    if (driver) {
      const q = DRIVER_QUIPS[driver.id] || DRIVER_QUIPS.axel;
      this._followUpTimer = setTimeout(() => {
        this.speak(pickRandom(q.pickup), driver.id, { priority: 1, cooldownKey: 'pickupAck', cooldownMs: 1200 });
      }, 1450);
    }
  }

  speakCrazyDash(driver) {
    const useDriver = Math.random() < 0.45 && driver;
    if (useDriver) {
      const q = DRIVER_QUIPS[driver.id] || DRIVER_QUIPS.axel;
      this.speak(pickRandom(q.stunt), driver.id, { priority: 1, cooldownKey: 'dash', cooldownMs: 2600 });
    } else {
      this.speak('Crazy Dash!', 'announcer', { priority: 1, cooldownKey: 'dash', cooldownMs: 2600 });
    }
  }

  speakStunt(moveLabel, comboCount, driver, hasPassenger) {
    if (comboCount >= 3) {
      this.speak(`Crazy Combo! ${comboCount} times!`, 'announcer', { priority: 2, cooldownKey: 'stunt', cooldownMs: 2200 });
      return;
    }
    const clean = moveLabel.replace(/!/g, '');
    if (hasPassenger && Math.random() < 0.38) {
      const custProfile = (this._customerCounter % 2 === 0) ? 'customer_f' : 'customer_m';
      const lines = ['Whoa! Slow down!', 'Yeah! Faster! Faster!', 'This cab is crazy!', 'Watch out!'];
      this.speak(pickRandom(lines), custProfile, { priority: 1, cooldownKey: 'stunt', cooldownMs: 2800 });
    } else if (driver && Math.random() < 0.35) {
      const q = DRIVER_QUIPS[driver.id] || DRIVER_QUIPS.axel;
      this.speak(pickRandom(q.stunt), driver.id, { priority: 1, cooldownKey: 'stunt', cooldownMs: 2800 });
    } else {
      this.speak(clean + '!', 'announcer', { priority: 1, cooldownKey: 'stunt', cooldownMs: 2400 });
    }
  }

  speakCrash(driver, hasPassenger) {
    if (hasPassenger && Math.random() < 0.5) {
      const custProfile = (this._customerCounter % 2 === 0) ? 'customer_f' : 'customer_m';
      this.speak(pickRandom(['Hey, careful!', 'Ouch! Watch the traffic!', 'Whoa, my neck!']), custProfile, {
        priority: 1, cooldownKey: 'crash', cooldownMs: 3600
      });
    } else if (driver) {
      const q = DRIVER_QUIPS[driver.id] || DRIVER_QUIPS.axel;
      this.speak(pickRandom(q.crash), driver.id, { priority: 1, cooldownKey: 'crash', cooldownMs: 3600 });
    }
  }

  speakDropoff(ratingLabel, timeBonus, driver) {
    if (this._followUpTimer) clearTimeout(this._followUpTimer);
    const isSpeedy = ratingLabel === 'SPEEDY!';
    const isNormal = ratingLabel === 'NORMAL';
    const annLine = isSpeedy
      ? `Speedy! Plus ${timeBonus} seconds!`
      : isNormal
        ? `Normal! Plus ${timeBonus} seconds!`
        : `Slow! Plus ${timeBonus} seconds!`;
    this.speak(annLine, 'announcer', { priority: 2 });

    const custProfile = (this._customerCounter % 2 === 0) ? 'customer_f' : 'customer_m';
    const thanks = isSpeedy
      ? pickRandom(['Awesome ride! Keep the change!', 'Whoa, that was fast! Thanks!', 'Best cabbie ever!'])
      : isNormal
        ? pickRandom(['Thanks driver! Right on time!', 'Nice driving, see ya!'])
        : pickRandom(['Whew, finally made it!', 'About time! Thanks anyway!']);

    this._followUpTimer = setTimeout(() => {
      this.speak(thanks, custProfile, { priority: 1, cooldownKey: 'thanks', cooldownMs: 800 });
    }, 1350);
  }

  speakCustomerBail() {
    const custProfile = (this._customerCounter % 2 === 0) ? 'customer_f' : 'customer_m';
    this.speak('Too slow! I\'m walking!', custProfile, { priority: 2 });
  }

  speakCountdown(sec) {
    if (sec === 10) {
      this.speak('Hurry up! Ten seconds!', 'announcer', { priority: 2, cooldownKey: 'cd10', cooldownMs: 2500 });
    } else if (sec <= 5 && sec >= 1) {
      const words = { 5: 'Five!', 4: 'Four!', 3: 'Three!', 2: 'Two!', 1: 'One!' };
      this.speak(words[sec], 'announcer', { priority: 3, sting: false });
    }
  }

  speakTimeOver(rank, title) {
    if (this._followUpTimer) clearTimeout(this._followUpTimer);
    this.speak(`Time's up! Game over! ${rank}! ${title}!`, 'announcer', { priority: 3 });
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
  // Upbeat 188 BPM Skate-Punk Arcade Music Sequencer (with Lead Guitar Riff!)
  // ---------------------------------------------------------------------------
  startMusic() {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.musicStep = 0;
    const eighthMs = (60 / 188 / 2) * 1000; // ~159ms per 8th note

    // Classic skate-punk 4-bar chord root progression (E5 -> G5 -> D5 -> A5 / C5 -> D5)
    const prog = [
      164.81, 164.81, 164.81, 164.81, 164.81, 164.81, 196.00, 196.00,
      196.00, 196.00, 196.00, 196.00, 146.83, 146.83, 146.83, 146.83,
      130.81, 130.81, 130.81, 130.81, 130.81, 130.81, 146.83, 146.83,
      164.81, 164.81, 196.00, 196.00, 220.00, 220.00, 196.00, 146.83
    ];

    // High-energy California skate-punk octave lead riff (plays every other phrase!)
    const leadRiff = [
      659.25, 0, 783.99, 659.25, 587.33, 0, 783.99, 880.00,
      783.99, 0, 659.25, 587.33, 587.33, 659.25, 587.33, 493.88,
      523.25, 0, 659.25, 523.25, 587.33, 0, 659.25, 783.99,
      659.25, 783.99, 880.00, 783.99, 659.25, 587.33, 493.88, 0
    ];

    this.musicTimer = setInterval(() => {
      if (!this.musicPlaying || !this.initialized || !this.ctx || this.muted || !this.musicEnabled) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const step = this.musicStep % prog.length;
      const phrase = Math.floor(this.musicStep / prog.length);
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
      gFilter.frequency.setValueAtTime(step % 4 === 0 ? 1250 : 860, now);
      gFilter.Q.value = 1.15;

      const accent = step % 2 === 0 ? 0.22 : 0.14;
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

      // 1B. Bright punk octave lead guitar melody
      const leadNote = leadRiff[step];
      if (leadNote > 0 && (phrase % 2 === 0 || step >= 16)) {
        const lOsc = this.ctx.createOscillator();
        const lFilter = this.ctx.createBiquadFilter();
        const lGain = this.ctx.createGain();
        lOsc.type = 'square';
        lOsc.frequency.setValueAtTime(leadNote, now);
        lFilter.type = 'bandpass';
        lFilter.frequency.setValueAtTime(1850, now);
        lFilter.Q.value = 1.4;
        lGain.gain.setValueAtTime(0.001, now);
        lGain.gain.linearRampToValueAtTime(0.11, now + 0.008);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.135);
        lOsc.connect(lFilter);
        lFilter.connect(lGain);
        lGain.connect(this.musicGain);
        lOsc.start(now);
        lOsc.stop(now + 0.145);
      }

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

      // 3. Fast skate-punk kick / snare / crisp 8th-note hi-hat
      const beat = step % 4;
      if (beat === 0 || beat === 3) {
        const kOsc = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kOsc.type = 'sine';
        kOsc.frequency.setValueAtTime(145, now);
        kOsc.frequency.exponentialRampToValueAtTime(38, now + 0.08);
        kGain.gain.setValueAtTime(0.42, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        kOsc.connect(kGain);
        kGain.connect(this.musicGain);
        kOsc.start(now);
        kOsc.stop(now + 0.1);
      }
      if (beat === 2) {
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
      // Crisp hi-hat tick (with open crash accent on bar 1!)
      const isCrash = step === 0;
      const hh = this.ctx.createBufferSource();
      hh.buffer = this._createNoiseBuffer(isCrash ? 0.24 : 0.045);
      const hhHp = this.ctx.createBiquadFilter();
      hhHp.type = 'highpass';
      hhHp.frequency.value = isCrash ? 3800 : 6500;
      const hhGain = this.ctx.createGain();
      hhGain.gain.setValueAtTime(isCrash ? 0.16 : 0.075, now);
      hhGain.gain.exponentialRampToValueAtTime(0.001, now + (isCrash ? 0.23 : 0.04));
      hh.connect(hhHp);
      hhHp.connect(hhGain);
      hhGain.connect(this.musicGain);
      hh.start(now);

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
    osc.frequency.exponentialRampToValueAtTime(740, now + 0.24);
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
    // Cash register bell + celebratory arcade chord!
    const notes = speedy
      ? [587.33, 739.99, 880, 1174.66, 1760, 2349.32]
      : [440, 554.37, 659.25, 880, 1318.51];
    notes.forEach((f, i) => {
      const t = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i >= notes.length - 2 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.20, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.30);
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
    osc.frequency.exponentialRampToValueAtTime(freq * 1.38, now + 0.09);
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
    lp.frequency.setValueAtTime(920, now);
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
