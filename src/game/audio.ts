export class RacingAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  private muted = false;
  private initialized = false;

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.36;
      this.masterGain.connect(this.ctx.destination);

      // Multi-harmonic engine synthesizer
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineFilter.Q.value = 2.8;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOscA = this.ctx.createOscillator();
      this.engineOscA.type = 'sawtooth';
      this.engineOscA.frequency.value = 52;

      this.engineOscB = this.ctx.createOscillator();
      this.engineOscB.type = 'triangle';
      this.engineOscB.frequency.value = 104;

      this.engineSub = this.ctx.createOscillator();
      this.engineSub.type = 'sine';
      this.engineSub.frequency.value = 26;

      this.engineOscA.connect(this.engineFilter);
      this.engineOscB.connect(this.engineFilter);
      this.engineSub.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOscA.start();
      this.engineOscB.start();
      this.engineSub.start();

      // Shared white-noise buffer for aerodynamic wind & tire screech
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const windSource = this.ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 420;
      this.windFilter.Q.value = 0.7;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSource.start();

      const screechSource = this.ctx.createBufferSource();
      screechSource.buffer = noiseBuffer;
      screechSource.loop = true;
      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1850;
      this.screechFilter.Q.value = 8;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSource.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      screechSource.start();

      this.initialized = true;
    } catch {
      // AudioContext blocked or unsupported
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.36,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateEngine(
    active: boolean,
    rpmRatio: number,
    isBoosting: boolean,
    speedRatio: number,
    steerSlip = 0,
  ) {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.engineOscA ||
      !this.engineOscB ||
      !this.engineSub ||
      !this.engineFilter ||
      !this.engineGain ||
      !this.windFilter ||
      !this.windGain ||
      !this.screechGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.windGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const baseFreq = 46 + rpmRatio * 108 + (isBoosting ? 24 : 0);
    this.engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOscB.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engineSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(
      260 + rpmRatio * 1050 + (isBoosting ? 500 : 0),
      now,
      0.05,
    );
    const targetGain = 0.075 + speedRatio * 0.095 + (isBoosting ? 0.05 : 0);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.05);

    // Wind rush above ~70 km/h
    const windLevel = Math.max(0, speedRatio - 0.25) * (isBoosting ? 0.14 : 0.09);
    this.windFilter.frequency.setTargetAtTime(360 + speedRatio * 900, now, 0.06);
    this.windGain.gain.setTargetAtTime(windLevel, now, 0.06);

    // Tire scrub screech on sharp lateral slip at speed
    const screechLevel = steerSlip > 0.55 && speedRatio > 0.45 ? (steerSlip - 0.5) * 0.07 : 0;
    this.screechGain.gain.setTargetAtTime(screechLevel, now, 0.04);
  }

  public playGearShift(upshift: boolean) {
    if (this.muted || !this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(upshift ? 135 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.07);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playNearMiss(combo: number) {
    if (this.muted || !this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const pitch = Math.min(1250, 520 + combo * 75);
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.35, now + 0.14);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playPickup() {
    if (this.muted || !this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playCrash(heavy: boolean) {
    if (this.muted || !this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 120 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + (heavy ? 0.45 : 0.22));

    gain.gain.setValueAtTime(heavy ? 0.55 : 0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.48 : 0.25));

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public dispose() {
    try {
      this.engineOscA?.stop();
      this.engineOscB?.stop();
      this.engineSub?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.initialized = false;
  }
}
