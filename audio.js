/**
 * Procedural Sega Arcade Audio & Pre-Rendered Arcade Voice Engine for CRAZY TAXI
 *
 * - Dynamic V8 Taxi Engine Synth (tracks speed, gear, airborne rev, and Crazy Dash!)
 * - Dynamic Tire Drift Screech + Dual-tone Yellow Cab Horn + Cash Register Cha-Ching
 * - 188 BPM Skate-Punk Arcade Music Loop (power chords, lead guitar riff, bass, kick/snare/hi-hat)
 * - Authentic 1999 Sega NAOMI Arcade Voice Clip Engine (Web Audio AudioBufferSourceNode):
 *   - 55 custom arcade-processed MP3 voice clips in ./voices/ (zero robotic browser TTS!)
 *   - Hyped Sega Arcade Announcer with slapback echo & broadcast punch
 *   - Distinct character voices for AXEL, B.D. JOE, GENA, and GUS
 *   - Dedicated customer voice clips for all 10 landmarks, stunts, crashes & drop-offs
 *   - Priority queue + cooldown anti-spam + automatic BGM ducking + synced HUD captions
 */

export const VOICE_CLIPS = {
  // Announcer (1999 SoCal surfer-dude arcade style)
  ann_start:    { file: 'voices/ann_start.mp3',    speaker: 'ANNOUNCER', role: 'announcer', text: "Hey, hey, hey! Come on over, have some fun with Crazy Taxi! Ready? Go!" },
  ann_go:       { file: 'voices/ann_go.mp3',       speaker: 'ANNOUNCER', role: 'announcer', text: "Yeah! Time to make some crazy money, man! You ready? Here we go!" },
  ann_dash:     { file: 'voices/ann_dash.mp3',     speaker: 'ANNOUNCER', role: 'announcer', text: "Whoa! Crazy Dash!" },
  ann_drift:    { file: 'voices/ann_drift.mp3',    speaker: 'ANNOUNCER', role: 'announcer', text: "Sick! Crazy Drift!" },
  ann_through:  { file: 'voices/ann_through.mp3',  speaker: 'ANNOUNCER', role: 'announcer', text: "Close call! Crazy Through!" },
  ann_jump:     { file: 'voices/ann_jump.mp3',     speaker: 'ANNOUNCER', role: 'announcer', text: "Gnarly! Crazy Jump!" },
  ann_combo:    { file: 'voices/ann_combo.mp3',    speaker: 'ANNOUNCER', role: 'announcer', text: "Right on! Crazy Combo!" },
  ann_awesome:  { file: 'voices/ann_awesome.mp3',  speaker: 'ANNOUNCER', role: 'announcer', text: "Awesome, dude!" },
  ann_speedy:   { file: 'voices/ann_speedy.mp3',   speaker: 'ANNOUNCER', role: 'announcer', text: "Way to go, man! Speedy! Five more seconds!" },
  ann_normal:   { file: 'voices/ann_normal.mp3',   speaker: 'ANNOUNCER', role: 'announcer', text: "All right! Normal! Three more seconds!" },
  ann_slow:     { file: 'voices/ann_slow.mp3',     speaker: 'ANNOUNCER', role: 'announcer', text: "Whoa, cutting it close! Slow! Two seconds!" },
  ann_hurry:    { file: 'voices/ann_hurry.mp3',    speaker: 'ANNOUNCER', role: 'announcer', text: "Hurry up, dude! Ten seconds left!" },
  ann_5:        { file: 'voices/ann_5.mp3',        speaker: 'ANNOUNCER', role: 'announcer', text: "Five!" },
  ann_4:        { file: 'voices/ann_4.mp3',        speaker: 'ANNOUNCER', role: 'announcer', text: "Four!" },
  ann_3:        { file: 'voices/ann_3.mp3',        speaker: 'ANNOUNCER', role: 'announcer', text: "Three!" },
  ann_2:        { file: 'voices/ann_2.mp3',        speaker: 'ANNOUNCER', role: 'announcer', text: "Two!" },
  ann_1:        { file: 'voices/ann_1.mp3',        speaker: 'ANNOUNCER', role: 'announcer', text: "One!" },
  ann_timeover: { file: 'voices/ann_timeover.mp3', speaker: 'ANNOUNCER', role: 'announcer', text: "Bummer, man! Time's up, game over!" },
  ann_rank_s:   { file: 'voices/ann_rank_s.mp3',   speaker: 'ANNOUNCER', role: 'announcer', text: "Whoa, Class S! You're a total Crazy Legend, dude!" },
  ann_rank_a:   { file: 'voices/ann_rank_a.mp3',   speaker: 'ANNOUNCER', role: 'announcer', text: "Right on, Class A! Master Cabbie!" },
  ann_rank_b:   { file: 'voices/ann_rank_b.mp3',   speaker: 'ANNOUNCER', role: 'announcer', text: "Not bad, Class B! Sweet driving!" },
  ann_rank_low: { file: 'voices/ann_rank_low.mp3', speaker: 'ANNOUNCER', role: 'announcer', text: "Whoa, tough break, man! Hit the gas next time!" },

  // Axel
  drv_axel_select: { file: 'voices/drv_axel_select.mp3', speaker: 'AXEL', role: 'driver', text: "Axel! Yeah dude, let's make some crazy money!" },
  drv_axel_go:     { file: 'voices/drv_axel_go.mp3',     speaker: 'AXEL', role: 'driver', text: "All right! Hang on tight, let's shred some asphalt!" },
  drv_axel_stunt:  { file: 'voices/drv_axel_stunt.mp3',  speaker: 'AXEL', role: 'driver', text: "Woohoo! Yeah baby, totally rad!" },
  drv_axel_crash:  { file: 'voices/drv_axel_crash.mp3',  speaker: 'AXEL', role: 'driver', text: "Whoa man, watch where you're going!" },

  // B.D. Joe
  drv_bdjoe_select: { file: 'voices/drv_bdjoe_select.mp3', speaker: 'B.D. JOE', role: 'driver', text: "B.D. Joe! Hey hey, let's get crazy, baby!" },
  drv_bdjoe_go:     { file: 'voices/drv_bdjoe_go.mp3',     speaker: 'B.D. JOE', role: 'driver', text: "You got it, man! Hang on, let's groove!" },
  drv_bdjoe_stunt:  { file: 'voices/drv_bdjoe_stunt.mp3',  speaker: 'B.D. JOE', role: 'driver', text: "Oh yeah! Smooth as silk, baby!" },
  drv_bdjoe_crash:  { file: 'voices/drv_bdjoe_crash.mp3',  speaker: 'B.D. JOE', role: 'driver', text: "Hey! Watch the paint, man!" },

  // Gena
  drv_gena_select: { file: 'voices/drv_gena_select.mp3', speaker: 'GENA', role: 'driver', text: "Gena! Buckle up, we're flying!" },
  drv_gena_go:     { file: 'voices/drv_gena_go.mp3',     speaker: 'GENA', role: 'driver', text: "No sweat! Fastest cab in town, let's roll!" },
  drv_gena_stunt:  { file: 'voices/drv_gena_stunt.mp3',  speaker: 'GENA', role: 'driver', text: "Ha! Nailed it! Too fast for ya!" },
  drv_gena_crash:  { file: 'voices/drv_gena_crash.mp3',  speaker: 'GENA', role: 'driver', text: "Hey! Outta my lane!" },

  // Gus
  drv_gus_select: { file: 'voices/drv_gus_select.mp3', speaker: 'GUS', role: 'driver', text: "Gus! Sit down and hang onto your hat!" },
  drv_gus_go:     { file: 'voices/drv_gus_go.mp3',     speaker: 'GUS', role: 'driver', text: "Alright, sit tight! Let's go old school!" },
  drv_gus_stunt:  { file: 'voices/drv_gus_stunt.mp3',  speaker: 'GUS', role: 'driver', text: "Now that's driving! Eat my dust!" },
  drv_gus_crash:  { file: 'voices/drv_gus_crash.mp3',  speaker: 'GUS', role: 'driver', text: "Get outta my way! Learn to drive!" },

  // Customers (all 10 landmarks)
  cust_dest_pizza:   { file: 'voices/cust_dest_pizza.mp3',   speaker: 'CUSTOMER', role: 'customer', text: "Hey taxi! Take me to the Pizza Parlor, step on it!" },
  cust_dest_burger:  { file: 'voices/cust_dest_burger.mp3',  speaker: 'CUSTOMER', role: 'customer', text: "Quick! Get me to the Burger Joint!" },
  cust_dest_mall:    { file: 'voices/cust_dest_mall.mp3',    speaker: 'CUSTOMER', role: 'customer', text: "Take me to Downtown Mall! Hurry!" },
  cust_dest_stadium: { file: 'voices/cust_dest_stadium.mp3', speaker: 'CUSTOMER', role: 'customer', text: "I'm late for the game! Baseball Park, go go go!" },
  cust_dest_church:  { file: 'voices/cust_dest_church.mp3',  speaker: 'CUSTOMER', role: 'customer', text: "Hilltop Church! Step on it, driver!" },
  cust_dest_cable:   { file: 'voices/cust_dest_cable.mp3',   speaker: 'CUSTOMER', role: 'customer', text: "Cable Car Depot! Make it snappy!" },
  cust_dest_station: { file: 'voices/cust_dest_station.mp3', speaker: 'CUSTOMER', role: 'customer', text: "Train Station! Don't let me miss my train!" },
  cust_dest_pier:    { file: 'voices/cust_dest_pier.mp3',    speaker: 'CUSTOMER', role: 'customer', text: "Take me to Seaside Pier! Let's go!" },
  cust_dest_beach:   { file: 'voices/cust_dest_beach.mp3',   speaker: 'CUSTOMER', role: 'customer', text: "West Side Beach! Hit the gas, bro!" },
  cust_dest_tower:   { file: 'voices/cust_dest_tower.mp3',   speaker: 'CUSTOMER', role: 'customer', text: "Skyline Tower! As fast as you can!" },

  // Customer reactions & drop-offs
  cust_wild_1:      { file: 'voices/cust_wild_1.mp3',      speaker: 'CUSTOMER', role: 'customer', text: "Whoa! Slow down, you're crazy!" },
  cust_wild_2:      { file: 'voices/cust_wild_2.mp3',      speaker: 'CUSTOMER', role: 'customer', text: "Yeah! Faster! Go faster, dude!" },
  cust_crash:       { file: 'voices/cust_crash.mp3',       speaker: 'CUSTOMER', role: 'customer', text: "Ouch! Hey, watch the traffic!" },
  cust_thanks_fast: { file: 'voices/cust_thanks_fast.mp3', speaker: 'CUSTOMER', role: 'customer', text: "Gnarly ride! Keep the change!" },
  cust_thanks_ok:   { file: 'voices/cust_thanks_ok.mp3',   speaker: 'CUSTOMER', role: 'customer', text: "Thanks, man! Right on time!" },
  cust_thanks_slow: { file: 'voices/cust_thanks_slow.mp3', speaker: 'CUSTOMER', role: 'customer', text: "Whew! Finally made it!" },
  cust_bail:        { file: 'voices/cust_bail.mp3',        speaker: 'CUSTOMER', role: 'customer', text: "Too slow! I'm walking!" }
};

const LANDMARK_NAME_TO_CLIP = {
  'PIZZA PARLOR':    'cust_dest_pizza',
  'BURGER JOINT':    'cust_dest_burger',
  'DOWNTOWN MALL':   'cust_dest_mall',
  'BASEBALL PARK':   'cust_dest_stadium',
  'HILLTOP CHURCH':  'cust_dest_church',
  'CABLE CAR DEPOT': 'cust_dest_cable',
  'TRAIN STATION':   'cust_dest_station',
  'SEASIDE PIER':    'cust_dest_pier',
  'WEST SIDE BEACH': 'cust_dest_beach',
  'SKYLINE TOWER':   'cust_dest_tower'
};

const PRELOAD_CLIPS = [
  'ann_go', 'ann_start', 'ann_dash', 'ann_drift', 'ann_through', 'ann_jump', 'ann_combo',
  'ann_speedy', 'ann_normal', 'ann_slow', 'ann_hurry', 'ann_timeover',
  'ann_5', 'ann_4', 'ann_3', 'ann_2', 'ann_1',
  'drv_axel_select', 'drv_bdjoe_select', 'drv_gena_select', 'drv_gus_select',
  'drv_axel_go', 'drv_bdjoe_go', 'drv_gena_go', 'drv_gus_go',
  'drv_axel_stunt', 'drv_bdjoe_stunt', 'drv_gena_stunt', 'drv_gus_stunt'
];

export class CrazyAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.voiceGain = null;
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

    // Pre-rendered Arcade Voice Clip Engine state
    this.onVoiceCaption = null;
    this._voiceBuffers = new Map();
    this._voiceLoading = new Map();
    this._activeVoiceSrc = null;
    this._playToken = 0;
    this._currentPriority = 0;
    this._speakingUntil = 0;
    this._cooldowns = new Map();
    this._duckTimer = null;
    this._followUpTimer = null;
    this._preloaded = false;
  }

  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.78;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 5;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.80;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.30 : 0;

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.voiceEnabled ? 1.15 : 0;

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      this._setupEngine();
      this._setupScreech();
      this.initialized = true;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this._preloaded) {
      this._preloaded = true;
      this._preloadCoreVoices();
    }
  }

  _preloadCoreVoices() {
    if (typeof fetch !== 'function') return;
    for (const clipId of PRELOAD_CLIPS) {
      this._loadClipBuffer(clipId).catch(() => {});
    }
  }

  async _loadClipBuffer(clipId) {
    if (!this.ctx || !VOICE_CLIPS[clipId]) return null;
    if (this._voiceBuffers.has(clipId)) return this._voiceBuffers.get(clipId);
    if (this._voiceLoading.has(clipId)) return this._voiceLoading.get(clipId);
    if (typeof fetch !== 'function') return null;

    const url = `./${VOICE_CLIPS[clipId].file}?v=6`;
    const p = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr && this.ctx ? this.ctx.decodeAudioData(arr) : null))
      .then((buf) => {
        if (buf) this._voiceBuffers.set(clipId, buf);
        this._voiceLoading.delete(clipId);
        return buf;
      })
      .catch(() => {
        this._voiceLoading.delete(clipId);
        return null;
      });

    this._voiceLoading.set(clipId, p);
    return p;
  }

  setMuted(mute) {
    this.muted = !!mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.78, this.ctx.currentTime, 0.02);
    }
    if (this.muted) {
      this.setDriveState(0, 0, false, false);
      this.cancelSpeech();
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.30 : 0.0001, this.ctx.currentTime, 0.05);
    }
  }

  setVoiceEnabled(enabled) {
    this.voiceEnabled = !!enabled;
    if (this.voiceGain && this.ctx) {
      this.voiceGain.gain.setTargetAtTime(this.voiceEnabled ? 1.12 : 0.0001, this.ctx.currentTime, 0.03);
    }
    if (!this.voiceEnabled) {
      this.cancelSpeech();
    }
  }

  cancelSpeech() {
    this._playToken++;
    if (this._followUpTimer) {
      clearTimeout(this._followUpTimer);
      this._followUpTimer = null;
    }
    if (this._activeVoiceSrc) {
      try {
        this._activeVoiceSrc.onended = null;
        this._activeVoiceSrc.stop();
      } catch (_) {
        // already stopped
      }
      this._activeVoiceSrc = null;
    }
    this._currentPriority = 0;
    this._speakingUntil = 0;
    this._restoreMusicDuck();
  }

  _duckMusic(durationMs) {
    if (!this.musicGain || !this.ctx || !this.musicEnabled) return;
    this.musicGain.gain.setTargetAtTime(0.13, this.ctx.currentTime, 0.03);
    if (this._duckTimer) clearTimeout(this._duckTimer);
    this._duckTimer = setTimeout(() => this._restoreMusicDuck(), Math.max(400, durationMs));
  }

  _restoreMusicDuck() {
    if (this._duckTimer) {
      clearTimeout(this._duckTimer);
      this._duckTimer = null;
    }
    if (this.musicGain && this.ctx && this.musicEnabled) {
      this.musicGain.gain.setTargetAtTime(0.30, this.ctx.currentTime, 0.12);
    }
  }

  /**
   * Play a pre-rendered 1999 arcade voice clip through Web Audio API.
   * Respects priority, per-category cooldowns, automatic BGM ducking,
   * chained follow-up clips, and HUD voice captions.
   */
  playClip(clipId, opts = {}) {
    const meta = VOICE_CLIPS[clipId];
    if (!meta) return false;

    const priority = opts.priority ?? 1;
    const cooldownKey = opts.cooldownKey || null;
    const cooldownMs = opts.cooldownMs || 0;
    const nowMs = Date.now();

    if (cooldownKey && cooldownMs > 0) {
      const prev = this._cooldowns.get(cooldownKey) || 0;
      if (nowMs - prev < cooldownMs) return false;
    }

    if (nowMs < this._speakingUntil && priority < this._currentPriority) {
      return false;
    }

    if (cooldownKey) this._cooldowns.set(cooldownKey, nowMs);

    // Interrupt any currently playing clip when taking over
    if (this._followUpTimer) {
      clearTimeout(this._followUpTimer);
      this._followUpTimer = null;
    }
    if (this._activeVoiceSrc) {
      try {
        this._activeVoiceSrc.onended = null;
        this._activeVoiceSrc.stop();
      } catch (_) {
        // ignore
      }
      this._activeVoiceSrc = null;
    }

    const token = ++this._playToken;
    const estMs = Math.min(3600, Math.max(950, meta.text.length * 52));
    this._currentPriority = priority;
    this._speakingUntil = nowMs + estMs;

    if (typeof this.onVoiceCaption === 'function') {
      this.onVoiceCaption(meta.speaker, meta.text, meta.role, estMs + 450);
    }

    if (this.muted || !this.voiceEnabled || !this.ctx || !this.voiceGain) {
      return true;
    }

    const startBuffer = (buf) => {
      if (!buf || token !== this._playToken || this.muted || !this.voiceEnabled || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.voiceGain);

      const durMs = Math.round(buf.duration * 1000);
      this._speakingUntil = Date.now() + durMs;
      this._duckMusic(durMs + 180);

      if (typeof this.onVoiceCaption === 'function') {
        this.onVoiceCaption(meta.speaker, meta.text, meta.role, durMs + 550);
      }

      src.onended = () => {
        if (this._activeVoiceSrc === src) this._activeVoiceSrc = null;
        if (token !== this._playToken) return;
        this._currentPriority = 0;
        this._speakingUntil = 0;
        this._restoreMusicDuck();

        if (opts.followUpClip && VOICE_CLIPS[opts.followUpClip]) {
          this._followUpTimer = setTimeout(() => {
            if (token !== this._playToken) return;
            this.playClip(opts.followUpClip, { priority: Math.max(1, priority - 1) });
          }, opts.followUpDelayMs ?? 140);
        }
      };

      this._activeVoiceSrc = src;
      src.start(0);
    };

    const cached = this._voiceBuffers.get(clipId);
    if (cached) {
      startBuffer(cached);
    } else {
      this._loadClipBuffer(clipId).then((buf) => startBuffer(buf));
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // Iconic Crazy Taxi Arcade Voice Events
  // ---------------------------------------------------------------------------
  speakDriverSelect(driver) {
    if (!driver) return false;
    const id = driver.id || 'axel';
    return this.playClip(`drv_${id}_select`, { priority: 2, cooldownKey: 'select', cooldownMs: 200 });
  }

  speakStartGo(driver) {
    const startClip = Math.random() < 0.5 ? 'ann_go' : 'ann_start';
    const followUp = driver ? `drv_${driver.id || 'axel'}_go` : null;
    return this.playClip(startClip, { priority: 3, followUpClip: followUp, followUpDelayMs: 120 });
  }

  speakPickup(driver, landmarkNameOrObj) {
    let clipId = 'cust_dest_mall';
    if (landmarkNameOrObj && typeof landmarkNameOrObj === 'object' && landmarkNameOrObj.id) {
      const candidate = `cust_dest_${landmarkNameOrObj.id}`;
      if (VOICE_CLIPS[candidate]) clipId = candidate;
    } else if (typeof landmarkNameOrObj === 'string') {
      clipId = LANDMARK_NAME_TO_CLIP[landmarkNameOrObj.toUpperCase()] || 'cust_dest_mall';
    }
    const followUp = driver ? `drv_${driver.id || 'axel'}_go` : null;
    return this.playClip(clipId, { priority: 2, followUpClip: followUp, followUpDelayMs: 140 });
  }

  speakCrazyDash(driver) {
    const id = driver ? driver.id : 'axel';
    const clip = (Math.random() < 0.35 && VOICE_CLIPS[`drv_${id}_stunt`])
      ? `drv_${id}_stunt`
      : 'ann_dash';
    return this.playClip(clip, { priority: 1, cooldownKey: 'dash', cooldownMs: 2400 });
  }

  speakStunt(moveLabel, comboCount, driver, hasPassenger) {
    if (comboCount >= 3) {
      return this.playClip(comboCount >= 5 ? 'ann_awesome' : 'ann_combo', {
        priority: 2, cooldownKey: 'stunt', cooldownMs: 2100
      });
    }
    const id = driver ? driver.id : 'axel';
    if (hasPassenger && Math.random() < 0.36) {
      return this.playClip(Math.random() < 0.5 ? 'cust_wild_1' : 'cust_wild_2', {
        priority: 1, cooldownKey: 'stunt', cooldownMs: 2600
      });
    }
    if (driver && Math.random() < 0.30 && VOICE_CLIPS[`drv_${id}_stunt`]) {
      return this.playClip(`drv_${id}_stunt`, {
        priority: 1, cooldownKey: 'stunt', cooldownMs: 2600
      });
    }
    const upper = String(moveLabel || '').toUpperCase();
    const clip = upper.includes('DRIFT') ? 'ann_drift'
      : upper.includes('JUMP') ? 'ann_jump'
      : upper.includes('THROUGH') ? 'ann_through'
      : 'ann_combo';
    return this.playClip(clip, { priority: 1, cooldownKey: 'stunt', cooldownMs: 2200 });
  }

  speakCrash(driver, hasPassenger) {
    if (hasPassenger && Math.random() < 0.5) {
      return this.playClip('cust_crash', { priority: 1, cooldownKey: 'crash', cooldownMs: 3400 });
    }
    const id = driver ? driver.id : 'axel';
    return this.playClip(`drv_${id}_crash`, { priority: 1, cooldownKey: 'crash', cooldownMs: 3400 });
  }

  speakDropoff(ratingLabel) {
    const isSpeedy = ratingLabel === 'SPEEDY!';
    const isNormal = ratingLabel === 'NORMAL';
    const annClip = isSpeedy ? 'ann_speedy' : (isNormal ? 'ann_normal' : 'ann_slow');
    const thanksClip = isSpeedy ? 'cust_thanks_fast' : (isNormal ? 'cust_thanks_ok' : 'cust_thanks_slow');
    return this.playClip(annClip, { priority: 2, followUpClip: thanksClip, followUpDelayMs: 120 });
  }

  speakCustomerBail() {
    return this.playClip('cust_bail', { priority: 2 });
  }

  speakCountdown(sec) {
    if (sec === 10) {
      return this.playClip('ann_hurry', { priority: 2, cooldownKey: 'cd10', cooldownMs: 2500 });
    }
    if (sec <= 5 && sec >= 1) {
      return this.playClip(`ann_${sec}`, { priority: 3 });
    }
    return false;
  }

  speakTimeOver(rank) {
    const r = String(rank || '').toUpperCase();
    const rankClip = r.includes('S') ? 'ann_rank_s'
      : r.includes('A') ? 'ann_rank_a'
      : r.includes('B') ? 'ann_rank_b'
      : 'ann_rank_low';
    return this.playClip('ann_timeover', { priority: 3, followUpClip: rankClip, followUpDelayMs: 180 });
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
    const eighthMs = (60 / 188 / 2) * 1000;

    const prog = [
      164.81, 164.81, 164.81, 164.81, 164.81, 164.81, 196.00, 196.00,
      196.00, 196.00, 196.00, 196.00, 146.83, 146.83, 146.83, 146.83,
      130.81, 130.81, 130.81, 130.81, 130.81, 130.81, 146.83, 146.83,
      164.81, 164.81, 196.00, 196.00, 220.00, 220.00, 196.00, 146.83
    ];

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
