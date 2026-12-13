// EMBER GRID entry point: canvas fit, game loop, enemy-phase pacing.
import { W, H } from './config.js';
import { state, startCampaign, startMission, stepEnemy, setSeed, living, reachable, rangeOf, endPlayerTurn } from './world.js';
import { draw } from './render.js';
import { attachInput, clickTile } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
  canvas.style.left = Math.floor((window.innerWidth - W * scale) / 2) + 'px';
  canvas.style.top = Math.floor((window.innerHeight - H * scale) / 2) + 'px';
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
setSeed(Number(params.get('seed')) || 20261213);
startCampaign();
state.screen = 'title'; state.banner = null;
const shot = params.get('shot');
if (shot) applyShot(shot);
attachInput(canvas);

let last = performance.now(), statusTick = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const u of state.units) {
    u.px += (u.x - u.px) * Math.min(1, dt * 9);
    u.py += (u.y - u.py) * Math.min(1, dt * 9);
    if (u.flash > 0) u.flash -= dt;
    if (u.lunge > 0) u.lunge -= dt;
  }
  for (const e of state.effects) e.t += dt;
  state.effects = state.effects.filter(e => e.t < e.dur);
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t >= state.banner.dur) state.banner = null;
  }
  if (state.screen === 'battle' && state.phase === 'enemy' && now >= state.busyUntil) stepEnemy();
  draw(ctx, dt);
  if (++statusTick % 30 === 0 && status) {
    status.textContent = 'Ember Grid, mission ' + (state.mission + 1) + ', round ' + state.round +
      ', ' + state.phase + ' phase, ' + living('enemy').length + ' enemies left.';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless-test handle: lets automated checks drive real turns without pixels.
window.__game = { state, clickTile, startCampaign, startMission, reachable, rangeOf, endPlayerTurn };
