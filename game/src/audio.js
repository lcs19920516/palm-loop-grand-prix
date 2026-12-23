// Tiny WebAudio synth: no audio files, everything is oscillators and noise.
// Sounds start on the first key press or click (browser autoplay rules).

let ctx = null, master = null, muted = false;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;

function tone(freq, dur, type = 'square', vol = 0.5, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  countBeep: () => tone(440, 0.16, 'square', 0.4),
  goBeep: () => tone(880, 0.45, 'square', 0.5),
  pickup: () => { tone(660, 0.09, 'triangle', 0.5); tone(990, 0.14, 'triangle', 0.5, null, 0.07); },
  boost: () => tone(220, 0.5, 'sawtooth', 0.32, 920),
  shield: () => tone(520, 0.3, 'sine', 0.5, 780),
  launch: () => tone(1200, 0.35, 'sawtooth', 0.25, 300),
  hit: () => tone(160, 0.35, 'square', 0.55, 60),
  spin: () => tone(700, 0.6, 'triangle', 0.4, 180),
  lap: () => { tone(587, 0.12, 'triangle', 0.5); tone(880, 0.2, 'triangle', 0.5, null, 0.1); },
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.55, null, i * 0.16)),
  bump: () => tone(110, 0.1, 'square', 0.3, 70),
};
