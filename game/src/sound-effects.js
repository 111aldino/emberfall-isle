// Synthesised sound effects with the WebAudio API — no audio files, no
// network. Short oscillator blips: chop, thud, pickup, bite, craft, death.
// Everything is created lazily on the first user gesture (browser policy).

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function blip(freq, dur, type = 'square', gain = 0.08, slideTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export const sfx = {
  chop()   { blip(180, 0.09, 'square', 0.07, 90); },
  mine()   { blip(320, 0.08, 'triangle', 0.08, 160); },
  pick()   { blip(620, 0.09, 'sine', 0.07, 880); },
  eat()    { blip(300, 0.14, 'sine', 0.09, 420); },
  hit()    { blip(140, 0.12, 'sawtooth', 0.09, 70); },
  hurt()   { blip(220, 0.18, 'sawtooth', 0.1, 110); },
  craft()  { blip(520, 0.1, 'triangle', 0.08); setTimeout(() => blip(780, 0.12, 'triangle', 0.08), 80); },
  place()  { blip(240, 0.1, 'square', 0.08, 180); },
  deny()   { blip(160, 0.15, 'square', 0.07, 120); },
  howl()   { blip(420, 0.5, 'sine', 0.06, 640); },
  death()  { blip(320, 0.7, 'sawtooth', 0.1, 60); },
  dawn()   { blip(523, 0.16, 'sine', 0.07); setTimeout(() => blip(784, 0.22, 'sine', 0.07), 140); },
};
