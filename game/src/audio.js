// Synthesised rink sound — no audio files. Stone rumble, the clack of
// granite, brush swishes and small UI notes, all from WebAudio oscillators
// and filtered noise. Created lazily on the first user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Looping noise through a low-pass filter is the travelling stone.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = seed / 0x40000000 - 1;
    }
    this.noiseBuffer = buffer;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    source.connect(filter).connect(this.rumbleGain).connect(this.master);
    source.start();
  }

  setRumble(speed, sweeping) {
    if (!this.ctx || !this.rumbleGain) return;
    const level = this.muted ? 0 : Math.min(0.32, speed * 0.045) * (sweeping ? 1.5 : 1);
    this.rumbleGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.08);
  }

  burst(duration, frequency, gain, type = 'bandpass') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, ctx.currentTime);
    env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter).connect(env).connect(this.master);
    source.start();
    source.stop(ctx.currentTime + duration + 0.02);
  }

  tone(freq, duration, gain = 0.12, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const env = ctx.createGain();
    const at = ctx.currentTime + delay;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(gain, at + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, at + duration);
    osc.connect(env).connect(this.master);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  clack(strength) {
    this.burst(0.09, 2400, Math.min(0.5, 0.14 + strength * 0.12));
    this.tone(1180, 0.07, Math.min(0.16, strength * 0.05));
  }

  release() { this.burst(0.18, 700, 0.1); }
  sweepTick() { this.burst(0.07, 1500, 0.045); }
  click() { this.tone(660, 0.06, 0.06); }
  score(points) {
    for (let i = 0; i < Math.min(points, 4); i++) this.tone(523 * Math.pow(1.335, i), 0.35, 0.1, i * 0.11);
  }
  sad() { this.tone(330, 0.4, 0.09); this.tone(262, 0.55, 0.09, 0.16); }
}
