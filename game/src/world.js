// EMBER GRID rules: state, movement BFS, combat, abilities, enemy AI, rising lava.
import { COLS, ROWS, CLASSES, TERRAIN, MISSIONS, LAVA_EVERY, LAVA_DAMAGE, HEAL_AMOUNT } from './config.js';
import { sfx } from './audio.js';

let seed = 1234567;
export function setSeed(n) { seed = n >>> 0 || 1; }
export function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

export const state = {
  screen: 'title',        // title | battle | victory | defeat | campaign
  mission: 0, round: 1, phase: 'player',   // player | enemy | over
  grid: [], units: [], selected: null, mode: 'move', // move | ability
  cursor: { x: 1, y: 3 }, hover: null,
  effects: [], log: [], banner: null, lavaRows: 0,
  stats: { kills: 0, damage: 0, healed: 0 }, busyUntil: 0, enemyQueue: [],
  message: '',
};

let nextId = 1;
function makeUnit(cls, team, x, y) {
  const c = CLASSES[cls];
  return { id: nextId++, cls, team, x, y, px: x, py: y, hp: c.hp, maxHp: c.hp,
           moved: false, acted: false, cd: 0, stunned: false, flash: 0, dead: false, lunge: 0, lx: 0, ly: 0 };
}

export function startMission(idx) {
  const m = MISSIONS[idx];
  state.mission = idx; state.round = 1; state.phase = 'player'; state.screen = 'battle';
  state.grid = m.map.map(row => row.split(''));
  state.lavaRows = 0; state.effects = []; state.log = []; state.selected = null; state.mode = 'move';
  state.units = [
    ...m.heroes.map(([c, x, y]) => makeUnit(c, 'player', x, y)),
    ...m.enemies.map(([c, x, y]) => makeUnit(c, 'enemy', x, y)),
  ];
  log(m.title + ': ' + m.objective + '.');
  log('Lava rises every ' + LAVA_EVERY + ' rounds. Do not camp low ground!');
  banner(m.title.toUpperCase(), m.objective, '#ffd54f');
  selectUnit(state.units[0]);
}
export function startCampaign() { state.stats = { kills: 0, damage: 0, healed: 0 }; startMission(0); }

export function log(s) { state.log.push(s); if (state.log.length > 6) state.log.shift(); }
export function banner(text, sub, color) { state.banner = { text, sub, color, t: 0, dur: 2.2 }; }
export const living = team => state.units.filter(u => u.team === team && !u.dead);
export const unitAt = (x, y) => state.units.find(u => !u.dead && u.x === x && u.y === y);
export const terrainAt = (x, y) => TERRAIN[state.grid[y][x]];
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function rangeOf(u) {
  const c = CLASSES[u.cls];
  const hillBonus = state.grid[u.y][u.x] === 'H' && c.rng > 1 ? 1 : 0;
  return c.rng + hillBonus;
}

// Dijkstra over terrain costs; occupied tiles block, lava and rock are walls.
export function reachable(u) {
  const c = CLASSES[u.cls], seen = new Map(), q = [[u.x, u.y, 0]];
  seen.set(u.x + ',' + u.y, 0);
  while (q.length) {
    const [x, y, cost] = q.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const step = terrainAt(nx, ny).cost;
      if (step >= 99) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ !== u) continue;
      const nc = cost + step, key = nx + ',' + ny;
      if (nc <= c.mov && (seen.get(key) === undefined || nc < seen.get(key))) { seen.set(key, nc); q.push([nx, ny, nc]); }
    }
  }
  seen.delete(u.x + ',' + u.y);
  return seen;
}
export function attackTiles(u) {
  const r = rangeOf(u), out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    if (Math.abs(x - u.x) + Math.abs(y - u.y) <= r && !(x === u.x && y === u.y)) out.push([x, y]);
  return out;
}
export function targetsInRange(u, team) {
  return living(team).filter(t => dist(u, t) <= rangeOf(u));
}

export function selectUnit(u) {
  state.selected = u; state.mode = 'move';
  if (u) { state.cursor = { x: u.x, y: u.y }; sfx.select(); }
}
function floatText(x, y, text, color, big) {
  state.effects.push({ kind: 'text', x, y, text, color, big: !!big, t: 0, dur: 1.15 });
}
function projectile(a, b, color) {
  state.effects.push({ kind: 'shot', x: a.x, y: a.y, tx: b.x, ty: b.y, color, t: 0, dur: 0.32 });
}
export function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, sp = 0.8 + rnd() * 2.4;
    state.effects.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, color, t: 0, dur: 0.55 + rnd() * 0.4 });
  }
}

function dealDamage(target, raw, source) {
  const def = terrainAt(target.x, target.y).def;
  const crit = rnd() < 0.12;
  let dmg = Math.max(1, Math.round((raw - def) * (crit ? 1.6 : 1) + (rnd() * 3 - 1)));
  target.hp -= dmg; target.flash = 0.35;
  floatText(target.x, target.y, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffeb3b' : '#ff5252', crit);
  burst(target.x, target.y, crit ? '#ffeb3b' : '#ff8a65', crit ? 22 : 12);
  if (source && source.team === 'player') state.stats.damage += dmg;
  log(CLASSES[source?.cls]?.name + ' hits ' + CLASSES[target.cls].name + ' for ' + dmg + (def ? ' (cover -' + def + ')' : '') + '.');
  if (target.hp <= 0 && !target.dead) {
    target.hp = 0; target.dead = true;
    floatText(target.x, target.y, 'KO!', '#ffffff', true);
    burst(target.x, target.y, CLASSES[target.cls].color, 30);
    if (target.team === 'enemy') state.stats.kills++;
    log(CLASSES[target.cls].name + ' is down!');
  }
  checkEnd();
  return dmg;
}

export function doMove(u, x, y) {
  u.x = x; u.y = y; u.moved = true; sfx.move();
  state.cursor = { x, y };
}
export function doAttack(u, target) {
  const c = CLASSES[u.cls];
  u.acted = true; u.lunge = 0.3; u.lx = Math.sign(target.x - u.x); u.ly = Math.sign(target.y - u.y);
  if (c.rng > 1) { projectile(u, target, c.color); sfx.shoot(); } else sfx.swing();
  dealDamage(target, c.atk, u);
  sfx.hit();
  // Counterattack: a surviving defender in range strikes back at half strength.
  if (!target.dead && state.phase !== 'over' && dist(target, u) <= rangeOf(target)) {
    floatText(u.x, u.y, 'COUNTER', '#80d8ff');
    dealDamage(u, Math.ceil(CLASSES[target.cls].atk / 2), target);
  }
  afterPlayerAction(u);
}
export function doAbility(u, tx, ty) {
  const c = CLASSES[u.cls];
  u.acted = true; u.cd = c.cd;
  if (u.cls === 'knight') {
    const t = unitAt(tx, ty); u.lunge = 0.3; u.lx = Math.sign(tx - u.x); u.ly = Math.sign(ty - u.y);
    sfx.swing(); dealDamage(t, c.atk + 3, u);
    if (!t.dead) { t.stunned = true; floatText(t.x, t.y, 'STUNNED', '#80d8ff', true); }
  } else if (u.cls === 'archer') {
    const dx = Math.sign(tx - u.x), dy = Math.sign(ty - u.y);
    projectile(u, { x: u.x + dx * 6, y: u.y + dy * 6 }, '#a7ffeb'); sfx.shoot();
    for (let i = 1; i <= 6; i++) {
      const t = unitAt(u.x + dx * i, u.y + dy * i);
      if (t && t.team === 'enemy') dealDamage(t, c.atk + 2, u);
    }
    log('Piercing Shot rips down the line!');
  } else if (u.cls === 'mage') {
    sfx.boom();
    state.effects.push({ kind: 'blast', x: tx, y: ty, t: 0, dur: 0.6 });
    for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const t = unitAt(x, y);
      if (t) dealDamage(t, t.team === 'enemy' ? 13 : 6, u);   // friendly fire is real
    }
    log('Fireball! Watch the blast radius.');
  } else if (u.cls === 'healer') {
    const t = unitAt(tx, ty);
    const amt = Math.min(HEAL_AMOUNT, t.maxHp - t.hp);
    t.hp += amt; state.stats.healed += amt;
    floatText(t.x, t.y, '+' + amt + ' HP', '#69f0ae', true);
    burst(t.x, t.y, '#69f0ae', 18); sfx.heal();
    log('Healer mends ' + CLASSES[t.cls].name + ' for ' + amt + '.');
  }
  state.mode = 'move';
  afterPlayerAction(u);
}
export function doWait(u) { u.acted = true; u.moved = true; afterPlayerAction(u); }

function afterPlayerAction(u) {
  if (state.phase !== 'player') return;
  const next = living('player').find(p => !p.acted);
  if (next) selectUnit(next);
  else { state.selected = null; log('All heroes acted. Press END TURN (Space).'); }
}

function checkEnd() {
  if (state.screen !== 'battle') return;
  if (living('enemy').length === 0) {
    state.phase = 'over';
    if (state.mission >= MISSIONS.length - 1) { state.screen = 'campaign'; banner('CAMPAIGN WON!', 'The Emberlord falls. The grid cools.', '#69f0ae'); }
    else { state.screen = 'victory'; banner('VICTORY!', MISSIONS[state.mission].title + ' cleared', '#69f0ae'); }
    sfx.win();
  } else if (living('player').length === 0) {
    state.phase = 'over'; state.screen = 'defeat';
    banner('DEFEAT', 'The lava claims another squad.', '#ff5252'); sfx.lose();
  }
}

export function endPlayerTurn() {
  if (state.phase !== 'player' || state.screen !== 'battle') return;
  state.phase = 'enemy'; state.selected = null; state.mode = 'move';
  state.enemyQueue = living('enemy').sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd);
  banner('ENEMY PHASE', 'Hold the line!', '#ff7043'); sfx.turn();
  state.busyUntil = performance.now() + 650;
}

// One enemy activation per call; main.js paces these so the player can watch.
export function stepEnemy() {
  const u = state.enemyQueue.shift();
  if (u === '__round__') { startPlayerRound(); return; }
  if (!u || u.dead) { if (!state.enemyQueue.length) startPlayerRound(); return; }
  if (u.stunned) {
    u.stunned = false; floatText(u.x, u.y, 'STUNNED - skips', '#80d8ff', true);
    log(CLASSES[u.cls].name + ' is stunned and skips its turn.');
  } else {
    const heroes = living('player');
    if (!heroes.length) { checkEnd(); return; }
    let target = heroes.sort((a, b) => a.hp - b.hp).find(h => dist(u, h) <= rangeOf(u));
    if (!target) {
      // Advance: reachable tile that gets closest to the nearest hero, cover breaks ties.
      const near = heroes.reduce((best, h) => dist(u, h) < dist(u, best) ? h : best);
      let bestTile = null, bestScore = 1e9;
      for (const key of reachable(u).keys()) {
        const [x, y] = key.split(',').map(Number);
        const d = Math.abs(x - near.x) + Math.abs(y - near.y);
        const score = d * 10 - terrainAt(x, y).def * 2 - (state.grid[y][x] === 'H' ? 3 : 0);
        if (score < bestScore) { bestScore = score; bestTile = [x, y]; }
      }
      if (bestTile) doMove(u, bestTile[0], bestTile[1]);
      target = heroes.sort((a, b) => a.hp - b.hp).find(h => dist(u, h) <= rangeOf(u));
    }
    if (target && state.screen === 'battle') {
      if (u.cls === 'boss' && rnd() < 0.45) {
        sfx.boom(); state.effects.push({ kind: 'blast', x: target.x, y: target.y, t: 0, dur: 0.6 });
        banner('EMBERLORD ERUPTS!', 'Fire rains on ' + CLASSES[target.cls].name, '#ff5252');
        for (let y = target.y - 1; y <= target.y + 1; y++) for (let x = target.x - 1; x <= target.x + 1; x++) {
          const t = unitAt(x, y); if (t && t.team === 'player') dealDamage(t, 9, u);
        }
      } else {
        u.lunge = 0.3; u.lx = Math.sign(target.x - u.x); u.ly = Math.sign(target.y - u.y);
        if (CLASSES[u.cls].rng > 1) { projectile(u, target, '#ff8a80'); sfx.shoot(); } else sfx.swing();
        dealDamage(target, CLASSES[u.cls].atk, u); sfx.hit();
        if (!target.dead && dist(target, u) <= rangeOf(target))
          dealDamage(u, Math.ceil(CLASSES[target.cls].atk / 2), target);
      }
    }
  }
  state.busyUntil = performance.now() + 620;
  if (!state.enemyQueue.length && state.screen === 'battle') {
    // brief pause, then the new round starts in main loop via busyUntil
    state.enemyQueue = ['__round__'];
  } else if (state.enemyQueue[0] === '__round__') { /* handled below */ }
  checkEnd();
}

export function startPlayerRound() {
  if (state.screen !== 'battle') return;
  state.round++;
  // THE TWIST: the lava rises. Bottom rows flood, anyone caught there burns.
  if (state.round % LAVA_EVERY === 1 && state.round > 1 && state.lavaRows < ROWS - 3) {
    state.lavaRows++;
    const y = ROWS - state.lavaRows;
    for (let x = 0; x < COLS; x++) state.grid[y][x] = 'L';
    banner('THE LAVA RISES!', 'Row ' + (y + 1) + ' is flooded - get to high ground!', '#ff6d00');
    sfx.lava();
    log('LAVA floods row ' + (y + 1) + '!');
    for (const u of state.units) {
      if (!u.dead && u.y === y) {
        u.hp -= LAVA_DAMAGE; u.flash = 0.4;
        floatText(u.x, u.y, 'LAVA -' + LAVA_DAMAGE, '#ff6d00', true);
        burst(u.x, u.y, '#ff6d00', 20);
        if (u.hp <= 0) { u.hp = 0; u.dead = true; floatText(u.x, u.y, 'KO!', '#fff', true); if (u.team === 'enemy') state.stats.kills++; }
      }
    }
    checkEnd();
    if (state.screen !== 'battle') return;
  } else {
    banner('ROUND ' + state.round, 'Your move, commander.', '#80d8ff');
  }
  state.phase = 'player';
  for (const u of state.units) {
    u.moved = false; u.acted = false;
    if (u.cd > 0) u.cd--;
    if (!u.dead && state.grid[u.y][u.x] === 'L') { u.hp -= LAVA_DAMAGE; floatText(u.x, u.y, 'LAVA -' + LAVA_DAMAGE, '#ff6d00', true); if (u.hp <= 0) { u.hp = 0; u.dead = true; } }
  }
  checkEnd();
  const first = living('player')[0];
  if (first) selectUnit(first);
  sfx.turn();
}

export function turnOrder() {
  return state.units.filter(u => !u.dead)
    .sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd || a.id - b.id);
}
export function lavaInRounds() {
  // rounds until the next lava advance (for the HUD warning)
  for (let r = state.round + 1; r < state.round + 6; r++) if (r % LAVA_EVERY === 1 && r > 1) return r - state.round;
  return 0;
}
