export class VillageAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;
  private windNode: AudioBufferSourceNode | null = null;
  private birdTimer = 0;
  private nextBirdDelay = 3.5;
  private stepAccum = 0;
  private tickAccum = 0;

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
      this.startAmbientWind();
      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.08);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private startAmbientWind(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 1.4;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.08;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    this.windNode = src;
  }

  ringBell(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const ringOnce = (offset: number) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      // Classic metallic double harmonic bicycle bell
      const freqs = [2093, 4186, 5600];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        const amp = idx === 0 ? 0.24 : idx === 1 ? 0.1 : 0.05;
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(amp, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 0 ? 0.65 : 0.35));
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.7);
      });
    };
    ringOnce(0);
    ringOnce(0.14);
  }

  playDoorToggle(opening: boolean): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Wooden latch click
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(opening ? 340 : 210, t);
    click.frequency.exponentialRampToValueAtTime(opening ? 140 : 90, t + 0.06);
    clickGain.gain.setValueAtTime(0.18, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    click.connect(clickGain);
    clickGain.connect(this.masterGain);
    click.start(t);
    click.stop(t + 0.08);

    // Subtle wooden hinge creak
    const creak = this.ctx.createOscillator();
    const creakGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 3.5;
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(opening ? 165 : 220, t + 0.04);
    creak.frequency.linearRampToValueAtTime(opening ? 235 : 150, t + 0.34);
    creakGain.gain.setValueAtTime(0.0001, t + 0.04);
    creakGain.gain.linearRampToValueAtTime(0.045, t + 0.12);
    creakGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    creak.connect(filter);
    filter.connect(creakGain);
    creakGain.connect(this.masterGain);
    creak.start(t + 0.04);
    creak.stop(t + 0.38);
  }

  playSplash(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const sampleRate = this.ctx.sampleRate;
    const dur = 0.42;
    const len = Math.floor(sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.8);
      data[i] = (Math.random() * 2 - 1) * env * 0.55;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(280, this.ctx.currentTime + dur);
    filter.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.28;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
  }

  playSwimStroke(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const sampleRate = this.ctx.sampleRate;
    const dur = 0.22;
    const len = Math.floor(sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.28;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.2;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const base = 1850 + Math.random() * 900;
    const chirps = Math.random() > 0.4 ? 2 : 1;
    for (let i = 0; i < chirps; i++) {
      const t = now + i * 0.16;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.28, t + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, t + 0.13);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.15);
    }
  }

  private playFootstep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95 + Math.random() * 25, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.07);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  private playFreewheelTick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, t);
    g.gain.setValueAtTime(0.012, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.015);
  }

  update(dt: number, speed: number, isRiding: boolean, grounded: boolean): void {
    if (!this.unlocked || this.muted) return;

    this.birdTimer += dt;
    if (this.birdTimer >= this.nextBirdDelay) {
      this.birdTimer = 0;
      this.nextBirdDelay = 4 + Math.random() * 6;
      this.playBirdChirp();
    }

    if (isRiding && speed > 1.2) {
      this.tickAccum += dt * speed;
      if (this.tickAccum > 1.05) {
        this.tickAccum = 0;
        this.playFreewheelTick();
      }
    } else if (!isRiding && grounded && speed > 0.6) {
      this.stepAccum += dt * speed;
      if (this.stepAccum > 1.95) {
        this.stepAccum = 0;
        this.playFootstep();
      }
    }
  }

  dispose(): void {
    try {
      this.windNode?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
