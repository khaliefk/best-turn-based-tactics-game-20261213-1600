// Tiny WebAudio synth. Every call is guarded: if the browser blocks audio,
// the game simply stays silent and never throws.
let ctx = null;

function ensure() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(freq, dur, type = 'square', vol = 0.06, slideTo = null, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* silent */ }
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move:   () => tone(330, 0.12, 'triangle', 0.05, 440),
  hit:    () => { tone(180, 0.16, 'sawtooth', 0.08, 70); tone(90, 0.2, 'square', 0.06, 50, 0.02); },
  miss:   () => tone(900, 0.18, 'sine', 0.05, 300),
  ability:() => { tone(520, 0.12, 'triangle', 0.06); tone(780, 0.14, 'triangle', 0.06, null, 0.09); tone(1040, 0.2, 'triangle', 0.06, null, 0.18); },
  tilt:   () => tone(140, 0.55, 'sawtooth', 0.07, 320),
  death:  () => tone(420, 0.4, 'square', 0.06, 60),
  win:    () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, null, i * 0.13)),
  lose:   () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.26, 'triangle', 0.07, null, i * 0.15)),
};
