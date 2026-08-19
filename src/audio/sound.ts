import { G } from '../core/state';

/**
 * All audio is synthesized with WebAudio — no audio files in the repo.
 * Sfx: short procedural effects. Music: seeded ambient pads + sparse plucks.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicNodes: AudioNode[] = [];
  private musicTimer: number | null = null;
  private stormNoise: AudioBufferSourceNode | null = null;
  private stormGain: GainNode | null = null;

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = G.meta.settings.musicVol * 0.5;
      this.musicGain.connect(this.master);
    } catch { return null; }
    return this.ctx;
  }

  /** Call on first user gesture. */
  unlock(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    const v = vol * G.meta.settings.sfxVol;
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq = 1200, delay = 0): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = vol * G.meta.settings.sfxVol;
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0);
  }

  // ---------------- SFX ----------------
  hit(): void { this.noise(0.08, 0.5, 2400); this.tone(160, 0.08, 'square', 0.16, 90); }
  whiff(): void { this.noise(0.06, 0.14, 900); }
  shoot(): void { this.tone(760, 0.12, 'sawtooth', 0.1, 320); }
  hurt(): void { this.tone(220, 0.18, 'square', 0.22, 90); this.noise(0.12, 0.3, 900); }
  cast(): void { this.tone(420, 0.16, 'sine', 0.2, 840); }
  deny(): void { this.tone(180, 0.1, 'square', 0.12, 140); }
  pickup(): void { this.tone(880, 0.07, 'sine', 0.12, 1200); }
  shard(): void { this.tone(1180, 0.09, 'triangle', 0.14, 1500); }
  chest(): void { this.tone(520, 0.12, 'triangle', 0.16); this.tone(780, 0.14, 'triangle', 0.16, undefined, 0.1); }
  levelup(): void { [440, 550, 660, 880].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.18, undefined, i * 0.09)); }
  vow(): void { [220, 330, 440, 660, 880].forEach((f, i) => this.tone(f, 0.7, 'sine', 0.15, undefined, i * 0.16)); }
  thunder(): void { this.noise(0.9, 0.6, 300); this.tone(70, 0.7, 'sine', 0.3, 40); }
  death(): void { this.tone(440, 1.1, 'sine', 0.24, 60); this.noise(0.7, 0.3, 500, 0.1); }
  ui(): void { this.tone(660, 0.05, 'sine', 0.08); }
  pylon(): void { [330, 495, 660].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.16, undefined, i * 0.12)); }
  gate(): void { [220, 277, 330, 440, 554, 660].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.13, undefined, i * 0.1)); }
  bossRoar(): void { this.tone(90, 0.9, 'sawtooth', 0.3, 45); this.noise(0.6, 0.4, 400); }

  // ---------------- storm wind loop ----------------
  setStormWind(intensity: number): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    if (intensity <= 0) {
      if (this.stormGain) this.stormGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);
      return;
    }
    if (!this.stormNoise) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 8; }
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 380; filter.Q.value = 0.6;
      this.stormGain = ctx.createGain();
      this.stormGain.gain.value = 0;
      src.connect(filter); filter.connect(this.stormGain); this.stormGain.connect(this.master);
      src.start();
      this.stormNoise = src;
    }
    this.stormGain!.gain.linearRampToValueAtTime(0.35 * intensity * G.meta.settings.sfxVol, ctx.currentTime + 1.2);
  }

  // ---------------- ambient music ----------------
  /** Seeded ambient: two detuned pads on a drone + sparse pentatonic plucks. */
  startMusic(rootHz: number, minor = true): void {
    const ctx = this.ensure();
    if (!ctx || !this.musicGain) return;
    this.stopMusic();
    const mkPad = (freq: number, type: OscillatorType, vol: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      osc.type = type; osc.frequency.value = freq;
      lfo.frequency.value = 0.06 + Math.random() * 0.05;
      lfoG.gain.value = vol * 0.5;
      g.gain.value = vol * 0.5;
      lfo.connect(lfoG); lfoG.connect(g.gain);
      osc.connect(g); g.connect(this.musicGain!);
      osc.start(); lfo.start();
      this.musicNodes.push(osc, lfo, g);
    };
    mkPad(rootHz, 'sine', 0.12);
    mkPad(rootHz * (minor ? 1.189 : 1.26), 'sine', 0.07);
    mkPad(rootHz * 1.5, 'triangle', 0.045);
    mkPad(rootHz / 2, 'sine', 0.1);
    // sparse plucks
    const scale = minor ? [1, 1.189, 1.335, 1.5, 1.782] : [1, 1.26, 1.335, 1.5, 1.682];
    const pluck = () => {
      if (!this.ctx) return;
      const f = rootHz * 2 * scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.3 ? 2 : 1);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = f;
      const t0 = this.ctx.currentTime;
      g.gain.setValueAtTime(0.09, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
      osc.connect(g); g.connect(this.musicGain!);
      osc.start(); osc.stop(t0 + 2.3);
      this.musicTimer = window.setTimeout(pluck, 2500 + Math.random() * 5000);
    };
    this.musicTimer = window.setTimeout(pluck, 1500);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) { clearTimeout(this.musicTimer); this.musicTimer = null; }
    for (const n of this.musicNodes) {
      try { (n as OscillatorNode).stop?.(); } catch { /* already stopped */ }
      n.disconnect();
    }
    this.musicNodes = [];
  }

  refreshVolumes(): void {
    if (this.musicGain) this.musicGain.gain.value = G.meta.settings.musicVol * 0.5;
  }
}

export const sound = new SoundEngine();
