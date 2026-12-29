// Synthesised rink sounds with WebAudio — no audio files. A low ice rumble
// while a stone slides, a granite clack on contact, broom swishes while
// sweeping, and a soft chime when points are scored.
export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.sweepGain = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    // Looping filtered noise: the stone-on-pebbled-ice rumble.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04; // brownish
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = 420;
    this.rumbleGain = ctx.createGain(); this.rumbleGain.gain.value = 0;
    src.connect(low).connect(this.rumbleGain).connect(ctx.destination);
    src.start();
    // Brighter noise band for brooms.
    const src2 = ctx.createBufferSource();
    src2.buffer = buf; src2.loop = true; src2.playbackRate.value = 1.7;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 2400; band.Q.value = 0.7;
    this.sweepGain = ctx.createGain(); this.sweepGain.gain.value = 0;
    src2.connect(band).connect(this.sweepGain).connect(ctx.destination);
    src2.start();
  }

  setSlide(speed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = this.muted ? 0 : Math.min(0.16, speed / 2600);
    const swish = this.muted || !sweeping ? 0 : 0.05;
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    this.sweepGain.gain.setTargetAtTime(swish, t, 0.05);
  }

  clack(force) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = Math.min(0.5, 0.08 + force / 700);
    for (const [freq, gain, decay] of [[1900, vol, 0.09], [3100, vol * 0.5, 0.05], [720, vol * 0.7, 0.14]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq * (0.96 + Math.random() * 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(g).connect(ctx.destination);
      osc.start(t); osc.stop(t + decay + 0.02);
    }
  }

  chime(good) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const notes = good ? [659.25, 880] : [392, 329.63];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle'; osc.frequency.value = freq;
      const g = ctx.createGain();
      const at = t + i * 0.13;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.14, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
      osc.connect(g).connect(ctx.destination);
      osc.start(at); osc.stop(at + 0.6);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setSlide(0, false);
    return this.muted;
  }
}
