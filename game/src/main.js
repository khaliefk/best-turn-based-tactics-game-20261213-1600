// TILTWARD entry point: canvas setup, fixed-logical-size scaling, game loop.
import { H, W } from './config.js';
import { S, tick } from './state.js';
import { draw } from './render.js';
import { bindInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) applyShot(shot, Number(params.get('seed') || 1));

bindInput(canvas);

// Exposed for automated play-testing (headless click-through checks).
window.TILTWARD = S;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt);
  draw(ctx);
  const status = document.getElementById('status');
  if (status) {
    const label = S.screen === 'title' ? 'TILTWARD title screen. Press Enter to start.'
      : S.screen + ', round ' + S.round + ', ' + S.phase + ' phase. ' + (S.log[0] || '');
    if (status.textContent !== label) status.textContent = label;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
