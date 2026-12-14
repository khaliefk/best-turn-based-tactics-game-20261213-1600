// Deterministic screenshot states (?shot=cover|title|ability|victory).
// Each one is a real game state reached through the normal rules code,
// arranged so a single frame shows grid, ranges, turn order and the tilt.
import { S, startGame, startMission } from './state.js';

function seeded(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const find = (cls, nth = 0) => S.units.filter((u) => u.cls === cls)[nth];
function place(u, x, y, hp) { u.x = x; u.y = y; if (hp !== undefined) u.hp = hp; }

export function applyShot(name, seed = 1) {
  S.rng = seeded(seed);
  if (name === 'title') { S.screen = 'title'; return true; }

  if (name === 'cover') {
    startGame();
    S.round = 3; S.score = 200; S.kills = 2; S.tiltIdx = 0; // tilts EAST
    const knight = find('knight'), archer = find('archer'), mage = find('mage');
    place(knight, 5, 2, 14);
    place(archer, 3, 4, 12); archer.moved = true;
    place(mage, 2, 3, 9);
    place(find('brute', 0), 6, 2, 6);   // DMG 7 -> KILL preview target
    place(find('spitter'), 8, 1, 9);
    place(find('wraith'), 6, 4, 7);
    place(find('brute', 1), 7, 5, 11);
    S.selectedId = knight.id;
    S.hover = { x: 6, y: 2 };
    S.cursor = { x: 6, y: 2 };
    S.banner = null;
    S.log = ['Lantern Knight can finish the Rust Brute — DMG 7 → KILL!',
             'Then the board tilts EAST ▶▶▶ — the Wraith will slide toward lava.'];
    return true;
  }

  if (name === 'ability') {
    startGame();
    startMission(1);
    S.round = 2; S.score = 350; S.kills = 3; // mission 2 tilts SOUTH first
    const knight = find('knight'), archer = find('archer'), mage = find('mage');
    place(knight, 3, 3, 15); knight.acted = true; knight.moved = true;
    place(archer, 2, 1, 10);
    place(mage, 4, 2, 11);
    place(find('boss'), 7, 2, 24);
    place(find('spitter'), 8, 3, 9);
    place(find('wraith'), 6, 1, 6);
    place(find('brute'), 6, 3, 12);
    S.selectedId = mage.id;
    S.mode = 'ability';
    S.hover = { x: 7, y: 2 };
    S.cursor = { x: 7, y: 2 };
    S.banner = null;
    S.log = ['COMET aimed at the MAGMA MAW — 5 DMG to everything in the blast!',
             'Board tilts SOUTH ▼▼▼ at round end. Forest anchors hold.'];
    return true;
  }

  if (name === 'victory') {
    startGame();
    startMission(1);
    S.round = 5; S.score = 850; S.kills = 7;
    place(find('knight'), 6, 2, 12);
    place(find('archer'), 5, 4, 8);
    place(find('mage'), 5, 1, 11);
    for (const e of S.units.filter((u) => u.side === 'enemy')) e.hp = 0;
    S.screen = 'victory';
    S.phase = 'over';
    S.banner = null;
    S.log = ['Victory in 5 rounds!'];
    return true;
  }
  return false;
}
