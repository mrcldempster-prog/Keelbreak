import { HullId } from "./types";

interface MusicState {
  active: boolean;
  rootHz: number;
  isBoss: boolean;
  sectorIdx: number;
  combo: number;
  overbreak: boolean;
}

const SECTOR_SCALES: number[][] = [
  // Outer Drift: sleek A-minor / Dorian sci-fi pulse
  [1, 1.189, 1.335, 1.498, 1.782, 2],
  // Ion Storm: energetic Phrygian / electric lead
  [1, 1.059, 1.335, 1.498, 1.587, 2],
  // Iron Graveyard: heavy industrial minor pentatonic
  [1, 1.189, 1.335, 1.414, 1.498, 2],
  // Void Rift: mysterious cosmic Lydian minor
  [1, 1.122, 1.335, 1.498, 1.682, 2],
  // Core Siege: heroic harmonic minor climax
  [1, 1.189, 1.335, 1.498, 1.888, 2],
];

const SECTOR_BASS_STEPS: number[][] = [
  [0, 0, -1, 0, 2, -1, 0, 3, 0, 0, -1, 4, 3, -1, 2, -1],
  [0, 0, 0, -1, 1, 1, -1, 0, 3, 3, -1, 2, 1, -1, 0, -1],
  [0, -1, 0, 0, -1, 2, 0, -1, 0, -1, 3, 2, 0, -1, 1, -1],
  [0, -1, 3, -1, 2, -1, 4, -1, 0, -1, 2, -1, 1, -1, 3, -1],
  [0, 0, 4, 0, 2, 0, 3, 0, 0, 0, 5, 4, 3, 2, 1, 0],
];

const SECTOR_ARP_STEPS: number[][] = [
  [0, 2, 3, 5, 3, 2, 0, 3, 0, 2, 4, 5, 4, 3, 2, 0],
  [0, 1, 3, 4, 5, 4, 3, 1, 0, 3, 4, 5, 4, 3, 1, 0],
  [0, 0, 2, 3, 0, 3, 4, 2, 0, 2, 3, 5, 3, 2, 0, -1],
  [0, 2, 4, 5, 4, 2, 3, 5, 0, 1, 3, 5, 4, 2, 1, 0],
  [0, 2, 3, 5, 4, 3, 5, 4, 0, 3, 4, 5, 4, 3, 2, 1],
];

class KeelbreakAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private hatBuffer: AudioBuffer | null = null;

  private sfxEnabled = true;
  private musicEnabled = true;
  private volume = 0.7;

  private seqTimer: number | null = null;
  private seqPlaying = false;
  private seqStep = 0;
  private musicState: MusicState = {
    active: false,
    rootHz: 55,
    isBoss: false,
    sectorIdx: 0,
    combo: 1,
    overbreak: false,
  };
  private duckLevel = 1;
  private duckTimer: number | null = null;
  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 18;

  private lastShotAt = 0;
  private lastHitAt = 0;
  private lastHitmarkerAt = 0;
  private lastShieldAbsorbAt = 0;
  private lastShieldCrackAt = 0;
  private lastGrazeAt = 0;
  private lastPickupAt = 0;
  private pickupStreak = 0;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        // Master warmth filter (prevents ear fatigue on phone speakers)
        const warmFilter = this.ctx.createBiquadFilter();
        warmFilter.type = "lowpass";
        warmFilter.frequency.value = 11000;
        warmFilter.Q.value = 0.6;

        // Crisp brickwall limiter to eliminate clipping/buzzing during heavy bursts
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -11;
        limiter.knee.value = 10;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.12;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxEnabled ? 1 : 0;

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicEnabled ? 0.34 : 0;

        // Subtle synthesized stereo space reverb send (no external impulse files)
        const convolver = this.ctx.createConvolver();
        convolver.buffer = this.buildImpulseBuffer(0.75, 2.8);
        this.reverbSend = this.ctx.createGain();
        this.reverbSend.gain.value = 0.18;

        this.sfxGain.connect(warmFilter);
        this.sfxGain.connect(this.reverbSend);
        this.musicGain.connect(warmFilter);
        this.reverbSend.connect(convolver);
        convolver.connect(warmFilter);

        warmFilter.connect(limiter);
        limiter.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.buildNoiseBuffers();
      }
      const state = this.ctx.state as string;
      if (state === "suspended" || state === "interrupted") {
        void this.ctx.resume();
      }
    } catch {
      // Audio unavailable
    }
  }

  private buildNoiseBuffers(): void {
    if (!this.ctx) return;
    // Smooth pink-ish explosion/snare noise
    const len = Math.floor(this.ctx.sampleRate * 1.2);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.55) * 0.9));
    }
    this.noiseBuffer = buffer;

    // Bright short transient buffer for crisp hats
    const hLen = Math.floor(this.ctx.sampleRate * 0.12);
    const hBuf = this.ctx.createBuffer(1, hLen, this.ctx.sampleRate);
    const hData = hBuf.getChannelData(0);
    for (let i = 0; i < hLen; i++) {
      hData[i] = Math.random() * 2 - 1;
    }
    this.hatBuffer = hBuf;
  }

  private buildImpulseBuffer(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
  }

  private trackVoice(durationSec: number): boolean {
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    this.activeSfxVoices += 1;
    window.setTimeout(() => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
    }, Math.max(40, Math.ceil(durationSec * 1000) + 25));
    return true;
  }

  private autoDisconnect(src: AudioScheduledSourceNode, ...nodes: AudioNode[]): void {
    src.onended = () => {
      try {
        src.disconnect();
        for (const n of nodes) n.disconnect();
      } catch {
        // already disconnected
      }
    };
  }

  public playRadioChirp(freq: number, dur = 0.065): void {
    if (!this.ctx || !this.masterGain || this.volume <= 0.02) return;
    if (!this.trackVoice(dur + 0.03)) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + dur * 0.5);
      filt.type = "bandpass";
      filt.frequency.value = freq * 1.1;
      filt.Q.value = 3.5;
      const peak = Math.min(0.055, this.volume * 0.055);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      this.autoDisconnect(osc, filt, g);
      osc.start(now);
      osc.stop(now + dur + 0.015);
    } catch {
      // ignore
    }
  }

  private applyMusicGain(rampSec = 0.08): void {
    if (!this.ctx || !this.musicGain) return;
    const target = this.musicEnabled ? 0.34 * this.duckLevel : 0;
    const now = this.ctx.currentTime;
    try {
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(target, now, rampSec);
    } catch {
      // ignore
    }
  }

  public setPreferences(sfxEnabled: boolean, musicEnabled: boolean, volume: number): void {
    this.sfxEnabled = sfxEnabled;
    this.musicEnabled = musicEnabled;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.035);
      this.sfxGain.gain.setTargetAtTime(sfxEnabled ? 1 : 0, now, 0.025);
      this.applyMusicGain(0.06);
    }
  }

  public setAmbientState(
    active: boolean,
    rootHz: number,
    isBoss: boolean,
    sectorIdx = 0,
    overbreak = false
  ): void {
    this.musicState.active = active;
    this.musicState.rootHz = rootHz;
    this.musicState.isBoss = isBoss;
    this.musicState.sectorIdx = Math.max(0, Math.min(SECTOR_SCALES.length - 1, sectorIdx));
    this.musicState.overbreak = overbreak;

    if (!this.ctx || !this.musicGain) return;
    if (active && !this.seqPlaying) {
      this.startSequencer();
    } else if (!active && this.seqPlaying) {
      this.stopSequencer();
    }
  }

  public setIntensity(combo: number, overbreak = this.musicState.overbreak): void {
    this.musicState.combo = Math.max(1, Math.min(18, combo));
    this.musicState.overbreak = overbreak;
  }

  private duckMusic(depth = 0.34, holdSec = 0.28): void {
    if (!this.ctx || !this.musicGain) return;
    this.duckLevel = Math.min(this.duckLevel, Math.max(0.12, Math.min(0.85, depth)));
    this.applyMusicGain(0.02);
    if (this.duckTimer !== null) clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => {
      this.duckTimer = null;
      this.duckLevel = 1;
      this.applyMusicGain(0.18);
    }, Math.max(80, Math.round(holdSec * 1000)));
  }

  // ---- Driving 16-Step Arcade Synth Sequencer (Zero buzz, pure kinetic groove) ----

  private startSequencer(): void {
    if (this.seqPlaying || !this.ctx) return;
    this.seqPlaying = true;
    this.seqStep = 0;

    const scheduleStep = () => {
      if (!this.seqPlaying || !this.ctx || !this.musicGain || !this.musicEnabled) return;
      const state = this.ctx.state as string;
      if (state !== "running") return;

      const s = this.musicState;
      const t = this.ctx.currentTime + 0.01;
      const step = this.seqStep % 16;
      const idx = s.sectorIdx;
      const scale = SECTOR_SCALES[idx];
      const highEnergy = s.isBoss || s.overbreak || s.combo >= 8;
      const midEnergy = highEnergy || s.combo >= 4;

      // 1. Punchy Arcade Kick (4-on-the-floor with boss/overbreak double-kick turnaround)
      const kickHit =
        step % 4 === 0 || (highEnergy && (step === 14 || (s.overbreak && step === 6)));
      if (kickHit) {
        this.playSeqKick(t, s.overbreak || s.isBoss ? 0.56 : 0.46);
      }

      // 2. Crisp Filtered Snare on beats 2 & 4
      if (step === 4 || step === 12 || (s.isBoss && step === 15)) {
        this.playSeqSnare(t, step === 15 ? 0.14 : highEnergy ? 0.24 : 0.18);
      }

      // 3. Driving Hi-Hat Groove
      if (step % 2 === 1 || (highEnergy && step % 2 === 0)) {
        this.playSeqHat(t, step % 4 === 2 ? 0.11 : 0.065);
      }

      // 4. Warm Sidechain-Style Bass Synth (replaces the old buzzing sawtooth drone!)
      const bassDeg = SECTOR_BASS_STEPS[idx][step];
      if (bassDeg >= 0) {
        const hz = s.rootHz * scale[bassDeg % scale.length];
        this.playSeqBass(t, hz, s.overbreak ? 0.3 : s.isBoss ? 0.27 : 0.22, s.overbreak || s.isBoss);
      }

      // 5. Shimmering Arcade Arpeggio Lead (opens up dynamically with combo / boss / Overbreak)
      if (midEnergy) {
        const arpDeg = SECTOR_ARP_STEPS[idx][step];
        if (arpDeg >= 0 && (highEnergy || step % 2 === 0)) {
          const oct = s.overbreak ? 4 : highEnergy ? 4 : 2;
          const hz = s.rootHz * oct * scale[arpDeg % scale.length];
          this.playSeqArp(t, hz, s.overbreak ? 0.11 : highEnergy ? 0.085 : 0.058, s.overbreak);
        }
      }

      this.seqStep = (this.seqStep + 1) % 16;
    };

    // Dynamic tempo: feels tighter during bosses and blazing during OVERBREAK
    const baseMs = () => {
      if (this.musicState.overbreak) return 112;
      if (this.musicState.isBoss) return 124;
      if (this.musicState.combo >= 8) return 130;
      return 138;
    };

    const tick = () => {
      if (!this.seqPlaying) return;
      scheduleStep();
      this.seqTimer = window.setTimeout(tick, baseMs());
    };
    tick();
  }

  private playSeqKick(t: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(142, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  private playSeqSnare(t: number, vol: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.frequency.setValueAtTime(1800, t);
    filt.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.12);
  }

  private playSeqHat(t: number, vol: number): void {
    if (!this.ctx || !this.musicGain || !this.hatBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.hatBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "highpass";
    filt.frequency.setValueAtTime(6200, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.05);
  }

  private playSeqBass(t: number, hz: number, vol: number, bright: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = bright ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(hz, t);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(bright ? 640 : 420, t);
    filt.frequency.exponentialRampToValueAtTime(140, t + 0.16);
    filt.Q.value = 1.6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  private playSeqArp(t: number, hz: number, vol: number, bright: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = bright ? "square" : "triangle";
    osc.frequency.setValueAtTime(hz, t);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(bright ? 2800 : 1900, t);
    filt.frequency.exponentialRampToValueAtTime(520, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  private stopSequencer(): void {
    this.seqPlaying = false;
    if (this.seqTimer !== null) {
      clearTimeout(this.seqTimer);
      this.seqTimer = null;
    }
  }

  public dispose(): void {
    this.stopSequencer();
    if (this.duckTimer !== null) {
      clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // ignore
      }
      this.ctx = null;
    }
  }

  private canPlaySfx(): boolean {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return false;
    return (this.ctx.state as string) === "running";
  }

  // ---- Crisp, Non-Fatiguing Combat SFX ----

  public playShot(hullId: HullId, heatPct: number, overbreak = false): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShotAt < 0.058) return;
    if (!this.trackVoice(0.11)) return;
    this.lastShotAt = now;

    const heatPitch = 1 + (heatPct / 100) * 0.2 + (overbreak ? 0.16 : 0);
    const jitter = 0.96 + Math.random() * 0.08;

    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    filt.type = "lowpass";

    if (hullId === "anvil") {
      osc.type = "sawtooth";
      filt.frequency.setValueAtTime(1050 * heatPitch, now);
      filt.frequency.exponentialRampToValueAtTime(220, now + 0.085);
      osc.frequency.setValueAtTime(230 * heatPitch * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.09);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.095, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    } else if (hullId === "cinder") {
      osc.type = "triangle";
      filt.frequency.setValueAtTime(1800 * heatPitch, now);
      filt.frequency.exponentialRampToValueAtTime(420, now + 0.068);
      osc.frequency.setValueAtTime(520 * heatPitch * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(185, now + 0.062);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.072, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.072);
    } else if (hullId === "phantom") {
      // Crisp suppressed stealth rail-snap
      osc.type = "sine";
      filt.frequency.setValueAtTime(2800 * heatPitch, now);
      filt.frequency.exponentialRampToValueAtTime(720, now + 0.052);
      osc.frequency.setValueAtTime(980 * heatPitch * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.048);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.058, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.056);
    } else {
      osc.type = overbreak ? "sawtooth" : "triangle";
      filt.frequency.setValueAtTime(2100 * heatPitch, now);
      filt.frequency.exponentialRampToValueAtTime(560, now + 0.06);
      osc.frequency.setValueAtTime(720 * heatPitch * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.056);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.065, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.064);
    }

    osc.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    this.autoDisconnect(osc, filt, g);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playHit(shielded = false): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHitAt < 0.042) return;
    if (!this.trackVoice(0.06)) return;
    this.lastHitAt = now;

    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    if (shielded) {
      osc.type = "sine";
      osc.frequency.setValueAtTime(980 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.048);
      filt.type = "lowpass";
      filt.frequency.value = 2600;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.048, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
    } else {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220 + Math.random() * 48, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.036);
      filt.type = "lowpass";
      filt.frequency.value = 920;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.045, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    }
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    this.autoDisconnect(osc, filt, g);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playExplosion(scale: "small" | "medium" | "boss", combo = 1): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const dur = scale === "boss" ? 0.92 : scale === "medium" ? 0.36 : 0.23;
    if (!this.trackVoice(dur)) return;
    const now = this.ctx.currentTime;
    const vol = scale === "boss" ? 0.34 : scale === "medium" ? 0.2 : 0.13;
    const pitchBoost = scale === "boss" ? 1 : 1 + Math.min(10, Math.max(0, combo - 1)) * 0.026;
    if (scale === "boss") this.duckMusic(0.2, 0.8);

    // Sub punch body
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime((scale === "boss" ? 136 : scale === "medium" ? 170 : 215) * pitchBoost, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + dur);
    og.gain.setValueAtTime(0.0001, now);
    og.gain.exponentialRampToValueAtTime(vol, now + 0.01);
    og.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Warm filtered noise crunch
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(scale === "boss" ? 1800 : 1700, now);
      filt.frequency.exponentialRampToValueAtTime(140, now + dur);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(vol * 0.8, now + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(filt);
      filt.connect(ng);
      ng.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + dur + 0.03);
    }

    if (scale === "boss") {
      [0.16, 0.34, 0.54].forEach((offset, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + offset;
        const o2 = this.ctx.createOscillator();
        const f2 = this.ctx.createBiquadFilter();
        const g2 = this.ctx.createGain();
        o2.type = "triangle";
        o2.frequency.setValueAtTime(118 - idx * 16, t);
        o2.frequency.exponentialRampToValueAtTime(32, t + 0.32);
        f2.type = "lowpass";
        f2.frequency.setValueAtTime(480 - idx * 60, t);
        f2.frequency.exponentialRampToValueAtTime(100, t + 0.32);
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.exponentialRampToValueAtTime(0.18, t + 0.016);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        o2.connect(f2);
        f2.connect(g2);
        g2.connect(this.sfxGain);
        o2.start(t);
        o2.stop(t + 0.36);
      });
    }
  }

  public playPointBlank(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.trackVoice(0.16)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.06);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playRedlineEnter(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(783.99, now + 0.055);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.12, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playVent(tier: "cool" | "redline" | "super"): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    if (tier === "cool") {
      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = "bandpass";
        filt.frequency.setValueAtTime(2400, now);
        filt.frequency.exponentialRampToValueAtTime(760, now + 0.24);
        filt.Q.value = 1.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.14, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        noise.connect(filt);
        filt.connect(g);
        g.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.28);
      }
      return;
    }

    this.duckMusic(tier === "super" ? 0.24 : 0.45, tier === "super" ? 0.46 : 0.28);

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(tier === "super" ? 210 : 175, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + (tier === "super" ? 0.52 : 0.36));
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.exponentialRampToValueAtTime(tier === "super" ? 0.38 : 0.28, now + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + (tier === "super" ? 0.54 : 0.38));
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.56);

    const chord = tier === "super" ? [440, 554.37, 659.25, 880, 1108.73] : [392, 493.88, 587.33];
    chord.forEach((hz, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.02;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = tier === "super" ? "sawtooth" : "triangle";
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(tier === "super" ? 2800 : 2000, t);
      filt.frequency.exponentialRampToValueAtTime(520, t + 0.32);
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.03, t + 0.28);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(tier === "super" ? 0.072 : 0.075, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "highpass";
      filt.frequency.setValueAtTime(1600, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(0.14, now + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      noise.connect(filt);
      filt.connect(ng);
      ng.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.3);
    }
  }

  public playOverbreakReady(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [659.25, 880, 1318.51].forEach((hz, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.05;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playOverbreakStart(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.duckMusic(0.18, 0.55);
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(240, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 0.65);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.exponentialRampToValueAtTime(0.4, now + 0.012);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.7);

    [261.63, 329.63, 392.0, 523.25, 659.25, 1046.5].forEach((hz, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.028;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(3600, t);
      filt.frequency.exponentialRampToValueAtTime(700, t + 0.5);
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.068, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.54);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.56);
    });
  }

  public playSynergy(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((hz, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playHangarBuy(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [440, 659.25, 880].forEach((hz, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playOverheat(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.36);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(1000, now);
    filt.frequency.exponentialRampToValueAtTime(190, now + 0.36);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playCoolReady(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playGraze(combo: number): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastGrazeAt < 0.068) return;
    if (!this.trackVoice(0.08)) return;
    this.lastGrazeAt = now;
    const base = 920 + Math.min(12, combo) * 62;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.42, now + 0.055);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.068, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.072);
  }

  public playPickup(kind: "crate" | "slag" | "med"): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPickupAt < 0.35) {
      this.pickupStreak = Math.min(7, this.pickupStreak + 1);
    } else {
      this.pickupStreak = 0;
    }
    this.lastPickupAt = now;
    if (!this.trackVoice(0.18)) return;
    const pentatonic = [1, 1.122, 1.26, 1.498, 1.682, 2, 2.245, 2.52];
    const mult = pentatonic[this.pickupStreak];

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (kind === "med") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.06);
      osc.frequency.setValueAtTime(783.99, now + 0.12);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.11, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.26);
      return;
    }
    osc.type = "sine";
    const base = kind === "slag" ? 587.33 : 523.25;
    osc.frequency.setValueAtTime(base * mult, now);
    osc.frequency.setValueAtTime(base * 1.25 * mult, now + 0.036);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(kind === "slag" ? 0.065 : 0.088, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playPlayerHit(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(840, now);
    filt.frequency.exponentialRampToValueAtTime(150, now + 0.22);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nfilt = this.ctx.createBiquadFilter();
      nfilt.type = "bandpass";
      nfilt.frequency.setValueAtTime(520, now);
      nfilt.Q.value = 1.1;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(0.14, now + 0.008);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      noise.connect(nfilt);
      nfilt.connect(ng);
      ng.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.2);
    }
  }

  public playPlayerDeath(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.duckMusic(0.12, 0.95);
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(132, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.72);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.exponentialRampToValueAtTime(0.32, now + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.82);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = "lowpass";
      nf.frequency.setValueAtTime(1050, now);
      nf.frequency.exponentialRampToValueAtTime(120, now + 0.75);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(0.22, now + 0.018);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.85);
    }

    [329.63, 246.94, 164.81].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + 0.08 + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.72, t + 0.36);
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(900, t);
      filt.frequency.exponentialRampToValueAtTime(220, t + 0.36);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playBossCharge(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.38);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(600, now);
    filt.frequency.exponentialRampToValueAtTime(2100, now + 0.38);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.085, now + 0.32);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playUpgrade(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.048;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playUiClick(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.06, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.046);
  }

  public playWaveClear(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playLightning(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.trackVoice(0.1)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
    filt.type = "bandpass";
    filt.frequency.setValueAtTime(1750, now);
    filt.Q.value = 1.6;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.07, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playMissile(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.trackVoice(0.2)) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.setValueAtTime(880, now);
      filt.frequency.exponentialRampToValueAtTime(2200, now + 0.16);
      filt.Q.value = 2.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.1, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      noise.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.19);
    }
  }

  public playEmp(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.duckMusic(0.28, 0.42);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.55);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.26, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.6);

    const osc2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(1120, now);
    osc2.frequency.exponentialRampToValueAtTime(160, now + 0.42);
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.exponentialRampToValueAtTime(0.11, now + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    osc2.connect(g2);
    g2.connect(this.sfxGain);
    osc2.start(now);
    osc2.stop(now + 0.46);
  }

  public playShieldAbsorb(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShieldAbsorbAt < 0.065) return;
    if (!this.trackVoice(0.14)) return;
    this.lastShieldAbsorbAt = now;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(860 + Math.random() * 90, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.autoDisconnect(osc, g);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playTeleport(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.trackVoice(0.16)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.12);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.075, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playIonStrike(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "highpass";
      filt.frequency.setValueAtTime(900, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      noise.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.26);
    }
  }

  public playVictory(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    this.duckMusic(0.2, 0.85);
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.095;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playBossWarning(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [0, 0.36].forEach((offset) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.linearRampToValueAtTime(102, t + 0.28);
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(520, t);
      filt.frequency.linearRampToValueAtTime(240, t + 0.28);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.17, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playComboMilestone(combo: number): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const base = combo >= 16 ? 783.99 : combo >= 12 ? 659.25 : combo >= 8 ? 587.33 : 523.25;
    [base, base * 1.25, base * 1.5].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playRedlineCrit(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.trackVoice(0.07)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1240, now);
    osc.frequency.exponentialRampToValueAtTime(1680, now + 0.045);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.04, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playElimConfirm(streak = 1): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.trackVoice(0.18)) return;
    const now = this.ctx.currentTime;
    const pitchBoost = Math.min(streak, 6) * 55;
    // Signature crisp double-click metallic confirmation ding
    [980 + pitchBoost, 1480 + pitchBoost * 1.1].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.032;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(idx === 0 ? 0.075 : 0.065, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playShieldCrack(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShieldCrackAt < 0.08) return;
    if (!this.trackVoice(0.24)) return;
    this.lastShieldCrackAt = now;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1420, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.18);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.12, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.autoDisconnect(osc, g);
    osc.start(now);
    osc.stop(now + 0.22);
    // Shimmer crack overtone
    const hi = this.ctx.createOscillator();
    const hg = this.ctx.createGain();
    hi.type = "sine";
    hi.frequency.setValueAtTime(2200, now);
    hi.frequency.exponentialRampToValueAtTime(860, now + 0.12);
    hg.gain.setValueAtTime(0.0001, now);
    hg.gain.exponentialRampToValueAtTime(0.06, now + 0.004);
    hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    hi.connect(hg);
    hg.connect(this.sfxGain);
    this.autoDisconnect(hi, hg);
    hi.start(now);
    hi.stop(now + 0.14);
  }

  public playSupplyPickup(rarity: "common" | "rare" | "epic" | "legendary" = "rare"): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const chord =
      rarity === "legendary"
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : rarity === "epic"
          ? [493.88, 622.25, 739.99, 987.77]
          : [440, 554.37, 659.25];
    chord.forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.042;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = rarity === "legendary" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.095, t + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playBountyComplete(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playHitmarker(kind: "normal" | "crit" | "kill"): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const minGap = kind === "kill" ? 0.025 : 0.055;
    if (now - this.lastHitmarkerAt < minGap) return;
    if (!this.trackVoice(0.06)) return;
    this.lastHitmarkerAt = now;
    // Iconic razor-tight click-tick hitmarker feel
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    const f0 = kind === "kill" ? 2150 : kind === "crit" ? 1850 : 1420;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.42, now + 0.028);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(kind === "kill" ? 0.085 : kind === "crit" ? 0.055 : 0.032, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (kind === "kill" ? 0.048 : 0.03));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playStreakReady(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Crisp tactical radio double-beep
    [1046.5, 1318.5].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      const filt = this.ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = hz * 1.1;
      filt.Q.value = 3.2;
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.075, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.075);
    });
  }

  public playUavPing(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(1560, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playOrbitalStrike(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Descending whistling lock + booming impact
    const whistle = this.ctx.createOscillator();
    const wg = this.ctx.createGain();
    whistle.type = "sawtooth";
    const wf = this.ctx.createBiquadFilter();
    wf.type = "lowpass";
    wf.frequency.value = 1800;
    whistle.frequency.setValueAtTime(920, now);
    whistle.frequency.exponentialRampToValueAtTime(110, now + 0.42);
    wg.gain.setValueAtTime(0.0001, now);
    wg.gain.exponentialRampToValueAtTime(0.09, now + 0.04);
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    whistle.connect(wf);
    wf.connect(wg);
    wg.connect(this.sfxGain);
    whistle.start(now);
    whistle.stop(now + 0.5);

    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = "sine";
    boom.frequency.setValueAtTime(130, now + 0.28);
    boom.frequency.exponentialRampToValueAtTime(36, now + 0.85);
    bg.gain.setValueAtTime(0.0001, now + 0.28);
    bg.gain.exponentialRampToValueAtTime(0.24, now + 0.31);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    boom.connect(bg);
    bg.connect(this.sfxGain);
    boom.start(now + 0.28);
    boom.stop(now + 0.95);
  }

  public playNovaBlast(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = "triangle";
    sub.frequency.setValueAtTime(220, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.05);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.26, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    sub.connect(g);
    g.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.2);
    this.playBountyComplete();
  }

  public playSignature(hullId: HullId): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.trackVoice(0.32)) return;
    const now = this.ctx.currentTime;
    if (hullId === "kestrel") {
      // Phase blink whoosh
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(1480, now + 0.14);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (hullId === "anvil") {
      // Heavy plasma wall lock
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(1200, now);
      filt.frequency.exponentialRampToValueAtTime(340, now + 0.28);
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.28);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (hullId === "cinder") {
      // Thermal surge ignition
      [440, 659.25, 880].forEach((hz, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + idx * 0.03;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(hz, t);
        osc.frequency.exponentialRampToValueAtTime(hz * 1.18, t + 0.16);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.065, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.22);
      });
    } else {
      // Phantom stealth cloak shimmer
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1320, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.24);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.1, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  public playForgeCraft(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Metallic anvil strike + harmonic ring
    [523.25, 783.99, 1046.5, 1567.98].forEach((hz, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? "square" : "triangle";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(i === 0 ? 0.09 : 0.075, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playAlloyPickup(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || !this.trackVoice(0.24)) return;
    const now = this.ctx.currentTime;
    [987.77, 1318.51, 1760].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.036;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.085, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }
}

export const audio = new KeelbreakAudio();
