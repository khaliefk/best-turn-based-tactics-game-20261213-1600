// Enemy AI: each living enemy, in turn order, walks toward the hero it can
// hurt most (preferring low-HP heroes it can reach) and attacks if in range.
// Returns a list of timed steps so the player watches the enemy phase play out.
import { CLASSES, dist } from './config.js';
import { S, alive, attack, log, moveTiles, terrainAt } from './state.js';

function bestDestination(e, hero) {
  const c = CLASSES[e.cls];
  let best = { x: e.x, y: e.y };
  let bestScore = -Infinity;
  const options = [{ x: e.x, y: e.y }, ...[...moveTiles(e).keys()].map((k) => {
    const [x, y] = k.split(',').map(Number);
    return { x, y };
  })];
  for (const o of options) {
    const d = Math.abs(o.x - hero.x) + Math.abs(o.y - hero.y);
    let score = -d * 10;
    if (d <= c.range) score += 100;                    // can attack from here
    if (terrainAt(o.x, o.y) === 'F') score += 18;      // cover + anchor vs tilt
    if (terrainAt(o.x, o.y) === 'L') score -= 60;      // never stand in lava
    if (score > bestScore) { bestScore = score; best = o; }
  }
  return best;
}

export function planEnemyTurn() {
  const steps = [];
  for (const e of alive('enemy')) {
    steps.push(() => {
      if (e.hp <= 0 || S.screen !== 'battle') return;
      const heroes = alive('hero');
      if (!heroes.length) return;
      // Target: reachable kill first, then nearest, then weakest.
      const c = CLASSES[e.cls];
      const hero = heroes.slice().sort((a, b) => {
        const ka = c.dmg >= a.hp && dist(e, a) <= c.move + c.range ? 0 : 1;
        const kb = c.dmg >= b.hp && dist(e, b) <= c.move + c.range ? 0 : 1;
        return ka - kb || dist(e, a) - dist(e, b) || a.hp - b.hp;
      })[0];
      const dest = bestDestination(e, hero);
      if (dest.x !== e.x || dest.y !== e.y) {
        e.x = dest.x; e.y = dest.y;
        log(CLASSES[e.cls].name + ' advances on ' + CLASSES[hero.cls].name + '.');
      }
      if (dist(e, hero) <= c.range && hero.hp > 0) attack(e, hero);
    });
  }
  return steps;
}
