// Tiny WebAudio synth: no audio files, every sound is a few oscillators.
let ctx = null;
export function unlockAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
function tone(freq, dur, type = 'square', vol = 0.08, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move:   () => tone(300, 0.12, 'triangle', 0.05, 420),
  swing:  () => tone(900, 0.14, 'sawtooth', 0.05, 180),
  shoot:  () => tone(1400, 0.16, 'square', 0.04, 500),
  boom:   () => { tone(120, 0.45, 'sawtooth', 0.14, 40); tone(60, 0.5, 'triangle', 0.16, 30); },
  hit:    () => tone(180, 0.16, 'square', 0.1, 90),
  heal:   () => { tone(523, 0.18, 'sine', 0.09); tone(784, 0.24, 'sine', 0.09, null, 0.1); },
  lava:   () => { tone(90, 0.7, 'sawtooth', 0.12, 55); tone(140, 0.7, 'triangle', 0.1, 70, 0.08); },
  turn:   () => { tone(440, 0.12, 'triangle', 0.08); tone(587, 0.16, 'triangle', 0.08, null, 0.1); },
  win:    () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, null, i * 0.14)),
  lose:   () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.16)),
};
