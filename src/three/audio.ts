export class SynthAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Warm engine purr & intake rush
  private engineSubOsc: OscillatorNode | null = null;
  private engineHarmOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  // Flight turbine whistle
  private turbineOsc: OscillatorNode | null = null;
  private turbineGain: GainNode | null = null;

  // Continuous filtered noise for tire screech / wind / airbrake
  private brakeGain: GainNode | null = null;
  private brakeFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;

  // Police YPX hi-lo siren
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private muted = false;
  private initialized = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (!mute && !this.initialized) {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended' && !mute) {
      this.ctx.resume().catch(() => {});
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.28, this.ctx.currentTime, 0.06);
    }
  }

  public unlock(): void {
    if (!this.muted && !this.initialized) {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink/brownish noise for natural wind & engine air rush
      data[i] = (lastOut + 0.06 * white) / 1.06;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    return buf;
  }

  private init(): void {
    if (this.initialized) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.28;
    this.masterGain.connect(this.ctx.destination);

    // 1. Warm Engine Growl (Triangle + Soft Sawtooth through dynamic Lowpass)
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;
    this.engineFilter.Q.value = 1.6;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 44;
    this.engineSubOsc.connect(this.engineFilter);
    this.engineSubOsc.start();

    this.engineHarmOsc = this.ctx.createOscillator();
    this.engineHarmOsc.type = 'sawtooth';
    this.engineHarmOsc.frequency.value = 88;
    const harmScale = this.ctx.createGain();
    harmScale.gain.value = 0.25;
    this.engineHarmOsc.connect(harmScale);
    harmScale.connect(this.engineFilter);
    this.engineHarmOsc.start();

    // 2. Smooth Aerospace Turbine Spool
    this.turbineOsc = this.ctx.createOscillator();
    this.turbineOsc.type = 'sine';
    this.turbineOsc.frequency.value = 210;
    this.turbineGain = this.ctx.createGain();
    this.turbineGain.gain.value = 0;
    this.turbineOsc.connect(this.turbineGain);
    this.turbineGain.connect(this.masterGain);
    this.turbineOsc.start();

    // 3. Looping Noise Buffer for Tire Screech / Brake Friction & Air Wind Rush
    const noiseBuf = this.createNoiseBuffer(this.ctx, 2.0);

    const brakeSrc = this.ctx.createBufferSource();
    brakeSrc.buffer = noiseBuf;
    brakeSrc.loop = true;
    this.brakeFilter = this.ctx.createBiquadFilter();
    this.brakeFilter.type = 'bandpass';
    this.brakeFilter.frequency.value = 1650;
    this.brakeFilter.Q.value = 5.5;
    this.brakeGain = this.ctx.createGain();
    this.brakeGain.gain.value = 0;
    brakeSrc.connect(this.brakeFilter);
    this.brakeFilter.connect(this.brakeGain);
    this.brakeGain.connect(this.masterGain);
    brakeSrc.start();

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 0.9;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSrc.start();

    // 4. YPX Police Hi-Lo Siren
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'sawtooth';
    this.sirenOsc.frequency.value = 660;
    const sirenFilter = this.ctx.createBiquadFilter();
    sirenFilter.type = 'lowpass';
    sirenFilter.frequency.value = 1800;
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc.connect(sirenFilter);
    sirenFilter.connect(this.sirenGain);
    this.sirenGain.connect(this.masterGain);
    this.sirenOsc.start();

    this.initialized = true;
  }

  public update(params: {
    speedMps: number;
    flightBlend: number;
    throttle: number;
    braking: boolean;
    grounded: boolean;
    boosting: boolean;
    engineRunning: boolean;
  }): void {
    if (
      !this.ctx ||
      !this.engineSubOsc ||
      !this.engineHarmOsc ||
      !this.engineFilter ||
      !this.engineGain ||
      !this.turbineOsc ||
      !this.turbineGain ||
      !this.brakeGain ||
      !this.brakeFilter ||
      !this.windGain ||
      !this.windFilter ||
      this.muted
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const absSpeed = Math.abs(params.speedMps);
    const gasActive = params.engineRunning && params.throttle > 0.05;

    if (!params.engineRunning) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      this.turbineGain.gain.setTargetAtTime(0, now, 0.12);
    } else {
      // Natural RPM growl rising with speed & gas throttle
      const baseFreq = 42 + absSpeed * 1.15 + (gasActive ? 16 : 0) + (params.boosting ? 24 : 0);
      this.engineSubOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
      this.engineHarmOsc.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.08);

      const cutoff = 160 + absSpeed * 5.2 + (gasActive ? 190 : 0) + (params.boosting ? 260 : 0);
      this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.08);

      const targetEngGain =
        0.12 + (gasActive ? 0.14 : 0) + Math.min(0.14, absSpeed * 0.002) + (params.boosting ? 0.08 : 0);
      this.engineGain.gain.setTargetAtTime(targetEngGain, now, 0.09);

      // Gentle flight turbine spool
      const turbFreq = 220 + absSpeed * 2.4 + (params.boosting ? 140 : 0);
      const turbVol =
        params.flightBlend * (0.03 + Math.min(0.06, absSpeed * 0.0008) + (params.boosting ? 0.04 : 0));
      this.turbineOsc.frequency.setTargetAtTime(turbFreq, now, 0.09);
      this.turbineGain.gain.setTargetAtTime(turbVol, now, 0.09);
    }

    // Natural Brake Sound: Tire screech on road OR aerodynamic airbrake dump in flight
    const brakeActive = params.braking && absSpeed > 3.5;
    if (brakeActive) {
      if (params.grounded) {
        // Tire/brake screech
        this.brakeFilter.frequency.setTargetAtTime(1450 + absSpeed * 12, now, 0.05);
        this.brakeFilter.Q.setTargetAtTime(6.0, now, 0.05);
        this.brakeGain.gain.setTargetAtTime(Math.min(0.28, absSpeed * 0.009), now, 0.05);
      } else {
        // Airbrake pneumatic whoosh
        this.brakeFilter.frequency.setTargetAtTime(420 + absSpeed * 4, now, 0.06);
        this.brakeFilter.Q.setTargetAtTime(1.2, now, 0.06);
        this.brakeGain.gain.setTargetAtTime(Math.min(0.22, absSpeed * 0.004), now, 0.06);
      }
    } else {
      this.brakeGain.gain.setTargetAtTime(0, now, 0.07);
    }

    // Natural Wind & Air Rush at high speed
    const windFreq = 260 + absSpeed * 6.5 + (params.boosting ? 300 : 0);
    const windVol = Math.min(0.32, Math.max(0, (absSpeed - 12) * 0.0032) + (params.boosting ? 0.1 : 0));
    this.windFilter.frequency.setTargetAtTime(windFreq, now, 0.09);
    this.windGain.gain.setTargetAtTime(windVol, now, 0.09);
  }

  public playIgnition(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Starter crank pulses -> warm turbine/motor swell
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(95, t);
      osc.frequency.exponentialRampToValueAtTime(135, t + 0.08);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.01, t + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.1);
    }

    // Engine roar catch
    const swell = this.ctx.createOscillator();
    const swellGain = this.ctx.createGain();
    swell.type = 'sawtooth';
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now + 0.3);
    lp.frequency.exponentialRampToValueAtTime(520, now + 0.52);
    lp.frequency.exponentialRampToValueAtTime(190, now + 1.05);

    swell.frequency.setValueAtTime(55, now + 0.3);
    swell.frequency.exponentialRampToValueAtTime(112, now + 0.52);
    swell.frequency.exponentialRampToValueAtTime(48, now + 1.05);

    swellGain.gain.setValueAtTime(0.01, now + 0.3);
    swellGain.gain.linearRampToValueAtTime(0.32, now + 0.5);
    swellGain.gain.exponentialRampToValueAtTime(0.01, now + 1.1);

    swell.connect(lp);
    lp.connect(swellGain);
    swellGain.connect(this.masterGain);
    swell.start(now + 0.3);
    swell.stop(now + 1.15);
  }

  public playShutdown(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.45);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playTransform(toFlight: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(toFlight ? 160 : 380, now);
    osc.frequency.exponentialRampToValueAtTime(toFlight ? 420 : 125, now + 0.36);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playCrash(intensity: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const clampInt = Math.min(1, Math.max(0.25, intensity));

    // Heavy structural thud
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(95, now);
    thud.frequency.exponentialRampToValueAtTime(24, now + 0.34);
    thudGain.gain.setValueAtTime(0.65 * clampInt, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.4);

    // Metallic crunch + glass shatter crackle
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.35);
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 0.85;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.55 * clampInt, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  public playRingCollect(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playPickup(kind: 'fuel' | 'repair'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = kind === 'repair' ? [440, 554.37, 659.25] : [392, 523.25, 783.99];
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = kind === 'repair' ? 'sine' : 'triangle';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public updatePoliceSiren(active: boolean, proximity: number, elapsed: number): void {
    if (!this.ctx || !this.sirenOsc || !this.sirenGain) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted || proximity <= 0.02) {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const wail = Math.sin(elapsed * 5.2);
    const freq = wail > 0 ? 780 : 585;
    this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.03);
    const vol = Math.min(0.18, 0.03 + proximity * 0.14);
    this.sirenGain.gain.setTargetAtTime(vol, now, 0.08);
  }

  public playDoorLatch(opening: boolean): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const f1 = opening ? 190 : 140;
    const f2 = opening ? 260 : 95;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + 0.09);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playViolationAlert(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [880, 660, 880];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  public playFuelPump(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playWreck(): void {
    this.playCrash(1.0);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.85);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    sub.connect(g);
    g.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.95);
  }

  public dispose(): void {
    try {
      this.engineSubOsc?.stop();
      this.engineHarmOsc?.stop();
      this.turbineOsc?.stop();
      this.sirenOsc?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}
