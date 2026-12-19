// Aurora Rings — fully synthesized WebAudio: engine hum, wind, chimes.
// Everything is generated with oscillators and filtered noise; no samples.
export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.wind = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);

    // Engine: two detuned sawtooths through a low-pass, pitch follows throttle.
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineFilter.Q.value = 2.2;
    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 72;
    const oscB = ctx.createOscillator();
    oscB.type = 'square';
    oscB.frequency.value = 36;
    const oscBGain = ctx.createGain();
    oscBGain.gain.value = 0.5;
    oscA.connect(engineFilter);
    oscB.connect(oscBGain).connect(engineFilter);
    engineFilter.connect(engineGain).connect(this.master);
    oscA.start(); oscB.start();
    // Propeller chop: slow amplitude wobble.
    const chop = ctx.createOscillator();
    chop.frequency.value = 11;
    const chopGain = ctx.createGain();
    chopGain.gain.value = 0.012;
    chop.connect(chopGain).connect(engineGain.gain);
    chop.start();
    this.engine = { oscA, oscB, engineGain, engineFilter, chop };

    // Wind: looped noise through a band-pass, louder with airspeed.
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 640;
    windFilter.Q.value = 0.55;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(this.master);
    noise.start();
    this.wind = { windGain, windFilter };
  }

  update(state) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const flying = state.mode === 'fly';
    const rpm = 58 + state.throttle * 96 + (state.boost ? 22 : 0);
    this.engine.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engine.oscB.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engine.chop.frequency.setTargetAtTime(8 + state.throttle * 9, t, 0.1);
    this.engine.engineFilter.frequency.setTargetAtTime(320 + state.throttle * 720, t, 0.1);
    this.engine.engineGain.gain.setTargetAtTime(flying ? 0.045 + state.throttle * 0.05 : 0.012, t, 0.15);
    const windLevel = flying ? Math.min(0.11, Math.max(0, (state.speed - 45) / 130) * 0.11) : 0.008;
    this.wind.windGain.gain.setTargetAtTime(windLevel, t, 0.2);
    this.wind.windFilter.frequency.setTargetAtTime(420 + state.speed * 5.2, t, 0.2);
  }

  tone(freq, start, dur, type = 'sine', gain = 0.16) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(this.master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  ringChime(centreHit) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = centreHit ? [880, 1108.7, 1318.5, 1760] : [784, 987.8, 1174.7];
    notes.forEach((f, i) => this.tone(f, t + i * 0.09, 0.55, 'sine', 0.15));
    this.tone(notes[0] * 2, t, 0.3, 'triangle', 0.05);
  }

  fanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
      this.tone(f, t + i * 0.16, 0.7, 'triangle', 0.17));
    this.tone(261.6, t, 1.4, 'sine', 0.1);
    this.tone(392, t + 0.32, 1.2, 'sine', 0.09);
  }

  thud() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.5);
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + 0.65);
    // Splash / crunch noise burst.
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.value = 0.25;
    noise.connect(filter).connect(ng).connect(this.master);
    noise.start(t);
  }

  click() {
    if (!this.ctx) return;
    this.tone(660, this.ctx.currentTime, 0.12, 'triangle', 0.08);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }
}
