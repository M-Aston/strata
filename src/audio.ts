// Every sound is synthesised with Web Audio, so there are no files to load.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabled = true;

function ac(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // brown-ish noise: rumbly rather than hissy
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (!on && ctx) void ctx.suspend();
  if (on && ctx) void ctx.resume();
}

/** Call from a user gesture so browsers allow playback. */
export function unlockAudio(): void {
  ac();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number): void {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(master);
  o.start(start);
  o.stop(start + dur + 0.05);
}

export const sfx = {
  click(): void {
    const c = ac();
    if (c) tone(520, c.currentTime, 0.06, 'square', 0.08);
  },
  tick(urgent: boolean): void {
    const c = ac();
    if (c) tone(urgent ? 880 : 660, c.currentTime, 0.05, 'square', 0.06);
  },
  countdown(final: boolean): void {
    const c = ac();
    if (c) tone(final ? 784 : 523, c.currentTime, 0.18, 'triangle', 0.18);
  },
  nope(): void {
    const c = ac();
    if (!c) return;
    tone(196, c.currentTime, 0.12, 'sawtooth', 0.08);
    tone(147, c.currentTime + 0.1, 0.16, 'sawtooth', 0.08);
  },
  stall(): void {
    const c = ac();
    if (!c) return;
    tone(220, c.currentTime, 0.25, 'sawtooth', 0.08);
    tone(110, c.currentTime + 0.2, 0.4, 'sawtooth', 0.08);
  },
  /** Drill rumble; returns a stop function. */
  drill(seconds: number): () => void {
    const c = ac();
    if (!c || !master || !noiseBuf) return () => {};
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.value = 900;
    const motor = c.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(55, t);
    motor.frequency.linearRampToValueAtTime(80, t + seconds * 0.5);
    motor.frequency.linearRampToValueAtTime(48, t + seconds);
    const motorGain = c.createGain();
    motorGain.gain.value = 0.05;
    const lfo = c.createOscillator();
    lfo.frequency.value = 18;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.25;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.12);
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(bp).connect(g);
    motor.connect(motorGain).connect(g);
    g.connect(master);
    src.start(t);
    motor.start(t);
    lfo.start(t);
    let stopped = false;
    return () => {
      if (stopped || !ctx) return;
      stopped = true;
      const now = ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + 0.15);
      src.stop(now + 0.2);
      motor.stop(now + 0.2);
      lfo.stop(now + 0.2);
    };
  },
  /** One rung of the tier ladder while drilling: rises with each band passed. */
  rung(index: number): void {
    const c = ac();
    if (!c) return;
    const notes = [392, 494, 587, 740, 988];
    tone(notes[Math.min(index, notes.length - 1)], c.currentTime, 0.12, 'square', 0.07);
  },
  /** Landing chime: more notes for deeper tiers. */
  land(level: number): void {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    tone(90, t, 0.25, 'sine', 0.35); // thud
    const scale = [523, 659, 784, 1047, 1319];
    for (let i = 0; i < level; i++) tone(scale[i], t + 0.08 + i * 0.09, 0.35, 'triangle', 0.14);
    if (level >= 5) {
      for (let i = 0; i < 4; i++) tone(1568 + i * 220, t + 0.6 + i * 0.07, 0.4, 'sine', 0.08);
    }
  },
  fanfare(): void {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.12, 0.5, 'triangle', 0.15));
  },
};
