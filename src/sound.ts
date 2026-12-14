// Every sound in the game, made on the fly with the Web Audio API: noise, tones and filters,
// no sound files. Phones only allow sound after the first tap, so nothing plays until then.

export type Sfx =
  | 'tap' | 'build' | 'done' | 'join' | 'rank' | 'warn' | 'news' | 'omen'
  | 'slash' | 'hit' | 'shot' | 'shotgun' | 'rifle' | 'groan' | 'scream' | 'bite' | 'hurt' | 'fall'
  | 'bash' | 'break' | 'burst' | 'alarm' | 'door' | 'search' | 'heal' | 'win' | 'thunder' | 'bell';

const KEY = 'holdfast-sound';
let on = localStorage.getItem(KEY) !== 'off';
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let hum: GainNode | null = null;
let wind: GainNode | null = null;
const lastPlayed = new Map<Sfx, number>();
let curPan = 0; // where the sound being played sits, left to right

/** The shortest gap between two of the same sound, so a crowd doesn't turn into a roar. */
const GAP: Partial<Record<Sfx, number>> = {
  tap: 0.04, groan: 0.35, bash: 0.25, hit: 0.05, slash: 0.05, search: 0.3, news: 0.4, heal: 0.3, hurt: 0.12, bite: 0.08, door: 0.15,
};

export const soundOn = () => on;
/** For checking: 'running' once sound works, 'none' before the first tap. */
export const audioState = () => ac?.state ?? 'none';

export function setSound(v: boolean): void {
  on = v;
  localStorage.setItem(KEY, v ? 'on' : 'off');
  if (master && ac) master.gain.setTargetAtTime(v ? 0.7 : 0, ac.currentTime, 0.05);
}

/** Call on the player's first tap: browsers only start audio after one. */
export function unlockSound(): void {
  if (!ac) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = on ? 0.7 : 0;
    master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startAmbience();
  }
  if (ac.state === 'suspended') void ac.resume();
}

// ---------- Building blocks ----------

function out(pan: number): AudioNode {
  if (!ac || !master) throw new Error('no audio');
  pan = pan || curPan;
  if (!pan || !ac.createStereoPanner) return master;
  const p = ac.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(master);
  return p;
}

/** A tone that fades in fast and out over its length, maybe sliding in pitch. */
function tone(freq: number, dur: number, type: OscillatorType, vol: number, pan = 0, slideTo?: number, delay = 0, vibrato = 0): void {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  if (vibrato) {
    const lfo = ac.createOscillator();
    const lg = ac.createGain();
    lfo.frequency.value = vibrato;
    lg.gain.value = freq * 0.06;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + dur);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out(pan));
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** A burst of filtered noise: hits, cracks, rustles, gunshots. */
function noise(dur: number, vol: number, filter: BiquadFilterType, freq: number, pan = 0, freqTo?: number, q = 1, delay = 0): void {
  if (!ac || !noiseBuf) return;
  const t = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ac.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out(pan));
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

// ---------- The sounds ----------

const r = (a: number, b: number) => a + Math.random() * (b - a);

/** Plays a sound. `pan` is -1 (left) to 1 (right); `vol` scales it (for far-off things). */
export function play(name: Sfx, pan = 0, vol = 1): void {
  if (!on || !ac || ac.state !== 'running' || vol <= 0.02) return;
  const now = ac.currentTime;
  const gap = GAP[name] ?? 0.02;
  if (now - (lastPlayed.get(name) ?? -9) < gap) return;
  lastPlayed.set(name, now);
  const v = vol;
  curPan = pan;
  switch (name) {
    // The base and the panels
    case 'tap': tone(820, 0.05, 'square', 0.025 * v, 0, 620); break;
    case 'build':
      noise(0.12, 0.25 * v, 'lowpass', 500);
      tone(150, 0.12, 'triangle', 0.15 * v, 0, 90);
      noise(0.12, 0.2 * v, 'lowpass', 450, 0, undefined, 1, 0.16);
      break;
    case 'done': tone(523, 0.25, 'triangle', 0.12 * v); tone(784, 0.4, 'triangle', 0.1 * v, 0, undefined, 0.12); break;
    case 'join':
      noise(0.25, 0.05 * v, 'bandpass', 2500, 0, 1500, 2);
      for (let i = 0; i < 3; i++) tone(1100 + i * 260, 0.08, 'sine', 0.06 * v, 0, undefined, 0.08 + i * 0.1);
      break;
    case 'rank': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09 * v, 0, undefined, i * 0.09)); break;
    case 'warn': tone(330, 0.16, 'square', 0.05 * v); tone(262, 0.22, 'square', 0.05 * v, 0, undefined, 0.2); break;
    case 'news': tone(660, 0.08, 'sine', 0.05 * v); tone(990, 0.1, 'sine', 0.04 * v, 0, undefined, 0.07); break;
    case 'omen': tone(98, 1.2, 'sawtooth', 0.05 * v, 0, 82); noise(1.2, 0.04 * v, 'lowpass', 300, 0, 120); break;
    case 'win': [392, 523, 659].forEach((f, i) => tone(f, 0.35, 'triangle', 0.09 * v, 0, undefined, i * 0.12)); break;
    // Fights
    case 'slash': noise(0.09, 0.22 * v, 'bandpass', 3000, 0, 700, 1.5); break;
    case 'hit': noise(0.08, 0.35 * v, 'lowpass', 600, 0, 150); tone(r(80, 100), 0.08, 'sine', 0.25 * v, 0, 45); break;
    case 'shot':
      noise(0.05, 0.5 * v, 'highpass', 1800);
      noise(0.22, 0.45 * v, 'lowpass', 900, 0, 120);
      tone(120, 0.15, 'sine', 0.35 * v, 0, 40);
      break;
    case 'shotgun':
      noise(0.07, 0.6 * v, 'highpass', 1200);
      noise(0.45, 0.6 * v, 'lowpass', 700, 0, 80);
      tone(90, 0.3, 'sine', 0.45 * v, 0, 30);
      break;
    case 'rifle':
      noise(0.03, 0.7 * v, 'highpass', 3000);
      noise(0.6, 0.35 * v, 'bandpass', 1400, 0, 200, 0.7);
      tone(150, 0.12, 'sine', 0.3 * v, 0, 50);
      break;
    case 'groan': {
      const f = r(70, 105);
      tone(f, r(0.5, 0.8), 'sawtooth', 0.05 * v, 0, f * 0.75, 0, r(4, 7));
      noise(0.6, 0.03 * v, 'bandpass', 400, 0, 250, 3);
      break;
    }
    case 'scream': tone(500, 1.1, 'sawtooth', 0.09 * v, 0, 1500, 0, 28); noise(1.0, 0.08 * v, 'bandpass', 2000, 0, 3500, 4); break;
    case 'bite': noise(0.12, 0.3 * v, 'bandpass', 1300, 0, 500, 2); tone(220, 0.12, 'square', 0.06 * v, 0, 110); break;
    case 'hurt': tone(r(170, 200), 0.14, 'square', 0.06 * v, 0, 120); break;
    case 'fall': tone(220, 1.3, 'sine', 0.12 * v, 0, 55); tone(330, 1.3, 'sine', 0.06 * v, 0, 82); break;
    case 'bash': noise(0.2, 0.3 * v, 'lowpass', 220, 0, 90); tone(r(55, 70), 0.18, 'sine', 0.3 * v, 0, 40); break;
    case 'break':
      noise(0.35, 0.5 * v, 'bandpass', 900, 0, 300, 1.2);
      for (let i = 0; i < 4; i++) noise(0.04, 0.3 * v, 'highpass', 2500, 0, undefined, 1, 0.05 + i * r(0.04, 0.08));
      break;
    case 'thunder': noise(0.25, 0.5 * v, 'lowpass', 1800, pan, 400); noise(2.6, 0.55 * v, 'lowpass', 260, pan, 60, 1, 0.15); break;
    case 'burst': noise(0.5, 0.5 * v, 'lowpass', 700, 0, 100); tone(90, 0.35, 'sine', 0.3 * v, 0, 30); noise(1.4, 0.06 * v, 'highpass', 3000, 0, 6000, 1, 0.2); break;
    case 'alarm': for (let i = 0; i < 4; i++) tone(i % 2 ? 620 : 840, 0.18, 'square', 0.04 * v, 0, undefined, i * 0.2); break;
    case 'bell': tone(1046, 1.4, 'sine', 0.07 * v, pan); tone(1568, 0.9, 'sine', 0.035 * v, pan); tone(2093, 0.5, 'sine', 0.02 * v, pan); break;
    case 'door': tone(r(280, 330), 0.28, 'sawtooth', 0.025 * v, 0, r(400, 460)); break;
    case 'search': noise(0.22, 0.08 * v, 'bandpass', 3500, 0, 1800, 1.5); break;
    case 'heal': tone(880, 0.18, 'sine', 0.04 * v); tone(1320, 0.2, 'sine', 0.03 * v, 0, undefined, 0.1); break;
  }
  curPan = 0;
}

// ---------- Ambience ----------

/** A low wind under everything, and the Hum, which only rises at night. */
function startAmbience(): void {
  if (!ac || !master || !noiseBuf) return;
  // Wind: slow, filtered noise
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 380;
  const lfo = ac.createOscillator();
  const lg = ac.createGain();
  lfo.frequency.value = 0.07;
  lg.gain.value = 160;
  lfo.connect(lg).connect(f.frequency);
  wind = ac.createGain();
  wind.gain.value = 0;
  src.connect(f).connect(wind).connect(master);
  src.start();
  lfo.start();
  // The Hum: two low tones a hair apart, so it slowly throbs
  hum = ac.createGain();
  hum.gain.value = 0;
  hum.connect(master);
  for (const [freq, vol] of [[55, 0.6], [55.6, 0.6], [110.3, 0.15]] as const) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g).connect(hum);
    o.start();
  }
}

/** 0 to 1: how loud the wind and the Hum are now. They change slowly. */
export function setAmbience(windLevel: number, humLevel: number): void {
  if (!ac || !wind || !hum) return;
  wind.gain.setTargetAtTime(0.05 * windLevel, ac.currentTime, 1.5);
  hum.gain.setTargetAtTime(0.09 * humLevel, ac.currentTime, 2.5);
}
