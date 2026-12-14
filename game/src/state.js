// TILTWARD game state and rules. No rendering here: render.js reads this,
// input.js mutates it through the actions below, ai.js plans enemy turns.
import { CLASSES, COLS, MISSIONS, ROWS, TILTS, dist, inBoard, key } from './config.js';
import { sfx } from './audio.js';

let nextId = 1;

export const S = {
  screen: 'title',          // title | battle | victory | defeat
  mission: 0,
  round: 1,
  phase: 'player',          // player | enemy | tilt | over
  units: [],
  map: [],
  selectedId: null,
  mode: 'move',             // move | ability
  hover: null,              // {x,y}
  cursor: { x: 1, y: 2 },   // keyboard cursor
  log: [],
  floaters: [],             // {x,y,text,color,t}
  banner: null,             // {text, sub, t}
  queue: [],                // timed enemy/tilt steps {at, fn}
  score: 0,
  kills: 0,
  tiltIdx: 0,
  shake: 0,
  time: 0,
  rng: Math.random,
};

export const unitById = (id) => S.units.find((u) => u.id === id) || null;
export const selected = () => unitById(S.selectedId);
export const alive = (side) => S.units.filter((u) => u.hp > 0 && (!side || u.side === side));
export const unitAt = (x, y) => S.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
export const terrainAt = (x, y) => (inBoard(x, y) ? S.map[y][x] : 'R');
export const tilt = () => TILTS[S.tiltIdx % TILTS.length];

function makeUnit(cls, x, y) {
  const c = CLASSES[cls];
  return { id: nextId++, cls, side: c.side, x, y, hp: c.hp, maxHp: c.hp,
           moved: false, acted: false, flash: 0, slideX: 0, slideY: 0 };
}

export function log(msg) {
  S.log.unshift(msg);
  S.log = S.log.slice(0, 4);
}

export function floater(x, y, text, color = '#fff') {
  S.floaters.push({ x, y, text, color, t: 0 });
}

export function startMission(idx) {
  const m = MISSIONS[idx];
  S.mission = idx;
  S.map = m.map.map((row) => row.split(''));
  S.units = [
    ...m.heroes.map(([c, x, y]) => makeUnit(c, x, y)),
    ...m.enemies.map(([c, x, y]) => makeUnit(c, x, y)),
  ];
  S.round = 1;
  S.phase = 'player';
  S.screen = 'battle';
  S.tiltIdx = idx; // mission 2 opens tilting SOUTH, for variety
  S.selectedId = S.units[0].id;
  S.mode = 'move';
  S.queue = [];
  S.floaters = [];
  S.banner = { text: m.title, sub: m.objective + '  ·  Board tilts ' + tilt().name + ' ' + tilt().arrow + ' at round end!', t: 0 };
  log(m.objective + ' Board tilts ' + tilt().name + ' at round end — forest anchors you.');
}

export function startGame() {
  S.score = 0;
  S.kills = 0;
  startMission(0);
}

// --- movement -------------------------------------------------------------
// BFS over passable tiles; rock and living units block, lava is walkable (ouch).
export function moveTiles(u) {
  const c = CLASSES[u.cls];
  const seen = new Map([[key(u.x, u.y), 0]]);
  const frontier = [{ x: u.x, y: u.y, d: 0 }];
  while (frontier.length) {
    const cur = frontier.shift();
    if (cur.d >= c.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny) || seen.has(key(nx, ny))) continue;
      if (terrainAt(nx, ny) === 'R') continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.id !== u.id) continue;
      seen.set(key(nx, ny), cur.d + 1);
      frontier.push({ x: nx, y: ny, d: cur.d + 1 });
    }
  }
  seen.delete(key(u.x, u.y));
  return seen; // Map "x,y" -> steps
}

// --- combat ---------------------------------------------------------------
export function hitChance(att, def) {
  if (def.cls === 'wraith') return 80;               // hard to pin down
  return terrainAt(def.x, def.y) === 'F' ? 60 : 90; // forest cover
}

export function preview(att, def) {
  const dmg = CLASSES[att.cls].dmg;
  return { dmg, hit: hitChance(att, def), kill: dmg >= def.hp };
}

function applyDamage(target, dmg, sourceName) {
  target.hp -= dmg;
  target.flash = 1;
  floater(target.x, target.y, '-' + dmg, target.side === 'hero' ? '#ff8a7a' : '#ffd23e');
  if (target.hp <= 0) {
    target.hp = 0;
    floater(target.x, target.y, 'KO!', '#ffffff');
    log(CLASSES[target.cls].name + ' is defeated!');
    sfx.death();
    if (target.side === 'enemy') { S.kills++; S.score += CLASSES[target.cls].boss ? 500 : 100; }
    if (S.selectedId === target.id) S.selectedId = null;
  }
  checkEnd();
}

export function attack(att, def) {
  const p = preview(att, def);
  att.acted = true;
  if (S.rng() * 100 < p.hit) {
    log(CLASSES[att.cls].name + ' hits ' + CLASSES[def.cls].name + ' for ' + p.dmg + '.');
    sfx.hit();
    applyDamage(def, p.dmg, att.cls);
  } else {
    const why = terrainAt(def.x, def.y) === 'F' ? 'forest cover!' : def.cls === 'wraith' ? 'it phased away!' : 'a clean dodge!';
    floater(def.x, def.y, 'MISS', '#bfe3ff');
    log(CLASSES[att.cls].name + ' MISSES ' + CLASSES[def.cls].name + ' — ' + why);
    sfx.miss();
  }
}

// --- hero actions ---------------------------------------------------------
export function selectHero(u) {
  S.selectedId = u ? u.id : null;
  S.mode = 'move';
  if (u) { S.cursor = { x: u.x, y: u.y }; sfx.select(); }
}

export function heroMove(u, x, y) {
  u.x = x; u.y = y; u.moved = true;
  sfx.move();
  log(CLASSES[u.cls].name + ' moves. ' + (terrainAt(x, y) === 'F' ? 'Forest: anchored + cover.' : 'Click a red enemy to attack, or END TURN.'));
}

export function abilityTiles(u) {
  // Tiles the ability can be aimed at, by class.
  const tiles = new Set();
  if (u.cls === 'knight') {           // adjacent enemy
    for (const e of alive('enemy')) if (dist(u, e) === 1) tiles.add(key(e.x, e.y));
  } else if (u.cls === 'archer') {    // any enemy within range 4 in a straight row/col
    for (const e of alive('enemy')) {
      if ((e.x === u.x || e.y === u.y) && dist(u, e) <= 4) tiles.add(key(e.x, e.y));
    }
  } else if (u.cls === 'mage') {      // any tile within range 3 (3x3 blast)
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) tiles.add(key(x, y));
    }
  }
  return tiles;
}

export function useAbility(u, x, y) {
  u.acted = true;
  S.mode = 'move';
  sfx.ability();
  if (u.cls === 'knight') {
    const def = unitAt(x, y);
    if (!def) return;
    const dx = Math.sign(def.x - u.x), dy = Math.sign(def.y - u.y);
    const nx = def.x + dx, ny = def.y + dy;
    log('SHIELD SLAM! ' + CLASSES[def.cls].name + ' is shoved ' + (dx > 0 ? 'east' : dx < 0 ? 'west' : dy > 0 ? 'south' : 'north') + '.');
    applyDamage(def, 5, 'slam');
    if (def.hp > 0) {
      if (!inBoard(nx, ny) || terrainAt(nx, ny) === 'R' || unitAt(nx, ny)) {
        floater(def.x, def.y, 'CRASH +3', '#ffd23e');
        applyDamage(def, 3, 'crash');
      } else {
        def.x = nx; def.y = ny;
        if (terrainAt(nx, ny) === 'L') { floater(nx, ny, 'LAVA +3', '#ff9a3e'); applyDamage(def, 3, 'lava'); }
      }
    }
  } else if (u.cls === 'archer') {
    const dx = Math.sign(x - u.x), dy = Math.sign(y - u.y);
    log('PIERCING SHOT down the line!');
    let cx = u.x + dx, cy = u.y + dy;
    while (inBoard(cx, cy) && Math.abs(cx - u.x) + Math.abs(cy - u.y) <= 4) {
      const t = unitAt(cx, cy);
      if (t && t.side === 'enemy') applyDamage(t, 4, 'pierce');
      cx += dx; cy += dy;
    }
  } else if (u.cls === 'mage') {
    log('COMET falls!');
    S.shake = 1;
    for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) {
      if (!inBoard(xx, yy)) continue;
      floater(xx, yy, '✦', '#ffb3ff');
      const t = unitAt(xx, yy);
      if (t && t.side === 'enemy') applyDamage(t, 5, 'comet');
    }
  }
}

// --- round flow: enemy phase and the TILT ---------------------------------
export function endPlayerTurn(enemyPlanner) {
  if (S.phase !== 'player' || S.screen !== 'battle') return;
  S.phase = 'enemy';
  S.selectedId = null;
  S.banner = { text: 'ENEMY TURN', sub: 'Then the board tilts ' + tilt().name + ' ' + tilt().arrow, t: 0 };
  const steps = enemyPlanner();
  let at = S.time + 0.7;
  for (const fn of steps) { S.queue.push({ at, fn }); at += 0.55; }
  S.queue.push({ at: at + 0.2, fn: doTilt });
}

export function doTilt() {
  if (S.screen !== 'battle') return;
  const t = tilt();
  S.phase = 'tilt';
  S.shake = 1;
  sfx.tilt();
  S.banner = { text: 'THE BOARD TILTS ' + t.name + ' ' + t.arrow, sub: 'Everyone slides 1 tile — forest anchors hold!', t: 0 };
  log('BOARD TILTS ' + t.name + '! Units slide unless anchored in forest.');
  // Resolve front-to-back so chains can follow into vacated tiles.
  const order = alive().sort((a, b) => (b.x * t.dx + b.y * t.dy) - (a.x * t.dx + a.y * t.dy));
  for (const u of order) {
    if (terrainAt(u.x, u.y) === 'F') { floater(u.x, u.y, '⚓ ANCHORED', '#9fe8b0'); continue; }
    const nx = u.x + t.dx, ny = u.y + t.dy;
    if (!inBoard(nx, ny) || terrainAt(nx, ny) === 'R' || unitAt(nx, ny)) {
      floater(u.x, u.y, 'BLOCKED', '#cfd8e3');
      continue;
    }
    u.slideX = -t.dx; u.slideY = -t.dy; // render offset, decays to 0
    u.x = nx; u.y = ny;
  }
  S.queue.push({ at: S.time + 1.1, fn: nextRound });
}

function nextRound() {
  if (S.screen !== 'battle') return;
  S.round++;
  S.tiltIdx++;
  S.phase = 'player';
  for (const u of S.units) { u.moved = false; u.acted = false; }
  // Terrain ticks at round start.
  for (const u of alive()) {
    const ter = terrainAt(u.x, u.y);
    if (ter === 'L') { log(CLASSES[u.cls].name + ' burns in lava (-3)!'); applyDamage(u, 3, 'lava'); }
    if (ter === 'S' && u.hp > 0 && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + 4);
      floater(u.x, u.y, '+4', '#8affd1');
      log(CLASSES[u.cls].name + ' is healed by the shrine (+4).');
    }
  }
  if (S.screen !== 'battle') return;
  const first = alive('hero').find((u) => !u.acted);
  S.selectedId = first ? first.id : null;
  S.banner = { text: 'ROUND ' + S.round, sub: 'Your move. Board tilts ' + tilt().name + ' ' + tilt().arrow + ' at round end.', t: 0 };
  log('Round ' + S.round + '. Next tilt: ' + tilt().name + ' ' + tilt().arrow);
}

export function checkEnd() {
  if (S.screen !== 'battle') return;
  const boss = S.units.find((u) => CLASSES[u.cls].boss);
  const enemiesLeft = alive('enemy').length;
  const heroesLeft = alive('hero').length;
  if (heroesLeft === 0) {
    S.screen = 'defeat'; S.phase = 'over'; S.queue = [];
    sfx.lose();
    log('All heroes have fallen.');
  } else if (enemiesLeft === 0 || (boss && boss.hp <= 0)) {
    S.screen = 'victory'; S.phase = 'over'; S.queue = [];
    S.score += Math.max(0, 300 - (S.round - 1) * 40);
    sfx.win();
    log('Victory in ' + S.round + ' rounds!');
  }
}

export function tick(dt) {
  S.time += dt;
  S.shake = Math.max(0, S.shake - dt * 2.2);
  if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.4) S.banner = null; }
  S.floaters = S.floaters.filter((f) => (f.t += dt) < 1.25);
  for (const u of S.units) {
    u.flash = Math.max(0, u.flash - dt * 3);
    u.slideX *= Math.pow(0.0018, dt); u.slideY *= Math.pow(0.0018, dt);
    if (Math.abs(u.slideX) < 0.01) u.slideX = 0;
    if (Math.abs(u.slideY) < 0.01) u.slideY = 0;
  }
  while (S.queue.length && S.queue[0].at <= S.time) {
    const step = S.queue.shift();
    step.fn();
  }
}
