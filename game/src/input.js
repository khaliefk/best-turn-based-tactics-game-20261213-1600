// Mouse + keyboard input. Clicks are resolved against the same geometry
// render.js draws (BOARD / BTN from config.js).
import { BOARD, BTN, CLASSES, COLS, ROWS, dist, inBoard, key } from './config.js';
import { S, abilityTiles, alive, attack, endPlayerTurn, heroMove, log, moveTiles,
         selectHero, selected, startGame, startMission, unitAt, useAbility } from './state.js';
import { planEnemyTurn } from './ai.js';

const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

export function toGameCoords(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (canvas.width / rect.width),
    y: (ev.clientY - rect.top) * (canvas.height / rect.height),
  };
}

export function tileAtPoint(p) {
  const x = Math.floor((p.x - BOARD.x) / BOARD.tw);
  const y = Math.floor((p.y - BOARD.y) / BOARD.th);
  return inBoard(x, y) ? { x, y } : null;
}

function afterHeroActed(u) {
  // Auto-advance selection to the next hero who can still do something.
  if (S.screen !== 'battle') return;
  const next = alive('hero').find((h) => h.id !== u.id && !h.acted);
  if (next) selectHero(next);
  else if (u.acted) { S.selectedId = u.id; log('All heroes acted — press END TURN [E]. The board will tilt!'); }
}

export function clickTile(x, y) {
  if (S.screen !== 'battle' || S.phase !== 'player') return;
  S.cursor = { x, y };
  const sel = selected();
  const target = unitAt(x, y);

  if (sel && S.mode === 'ability' && !sel.acted) {
    if (abilityTiles(sel).has(key(x, y))) {
      useAbility(sel, x, y);
      afterHeroActed(sel);
    } else {
      log(CLASSES[sel.cls].ability + ' cannot reach there. Pink tiles are valid targets.');
    }
    return;
  }

  if (target && target.side === 'hero') { selectHero(target); return; }

  if (sel && target && target.side === 'enemy') {
    if (sel.acted) { log(CLASSES[sel.cls].name + ' already acted this round.'); return; }
    if (dist(sel, target) <= CLASSES[sel.cls].range) {
      attack(sel, target);
      afterHeroActed(sel);
    } else {
      log('Out of range — ' + CLASSES[sel.cls].name + ' range is ' + CLASSES[sel.cls].range + '. Move closer (cyan tiles).');
    }
    return;
  }

  if (sel && !sel.moved && moveTiles(sel).has(key(x, y))) {
    heroMove(sel, x, y);
    return;
  }
  if (sel && sel.moved) log(CLASSES[sel.cls].name + ' already moved. Attack a red enemy, use [Q] ability, or pick another hero.');
}

export function pressAbility() {
  const sel = selected();
  if (S.screen !== 'battle' || S.phase !== 'player' || !sel || sel.acted) return;
  S.mode = S.mode === 'ability' ? 'move' : 'ability';
  if (S.mode === 'ability') log(CLASSES[sel.cls].ability + ': click a pink target tile. [Q] again to cancel.');
}

export function pressEndTurn() {
  endPlayerTurn(planEnemyTurn);
}

export function bindInput(canvas) {
  canvas.addEventListener('mousemove', (ev) => {
    S.hover = tileAtPoint(toGameCoords(canvas, ev));
  });
  canvas.addEventListener('mouseleave', () => { S.hover = null; });
  canvas.addEventListener('click', (ev) => {
    const p = toGameCoords(canvas, ev);
    if (S.screen === 'title') { if (inRect(p, BTN.start)) startGame(); return; }
    if (S.screen === 'victory' || S.screen === 'defeat') {
      if (inRect(p, BTN.next)) {
        if (S.screen === 'victory' && S.mission === 0) startMission(1);
        else startGame();
      }
      return;
    }
    if (inRect(p, BTN.end)) { pressEndTurn(); return; }
    if (inRect(p, BTN.ability)) { pressAbility(); return; }
    const t = tileAtPoint(p);
    if (t) clickTile(t.x, t.y);
  });

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (S.screen === 'title') { if (k === ' ' || k === 'enter') { ev.preventDefault(); startGame(); } return; }
    if (S.screen === 'victory' || S.screen === 'defeat') {
      if (k === 'enter' || k === ' ' || k === 'r') {
        ev.preventDefault();
        if (S.screen === 'victory' && S.mission === 0) startMission(1); else startGame();
      }
      return;
    }
    if (k === 'e') pressEndTurn();
    else if (k === 'q') pressAbility();
    else if (k === 'r') startGame();
    else if (k === 'escape') { S.mode = 'move'; }
    else if (k === 'tab') {
      ev.preventDefault();
      const heroes = alive('hero');
      const i = heroes.findIndex((h) => h.id === S.selectedId);
      const next = heroes[(i + 1) % heroes.length];
      if (next) selectHero(next);
    }
    else if (k === 'arrowleft' || k === 'a') S.cursor.x = Math.max(0, S.cursor.x - 1);
    else if (k === 'arrowright' || k === 'd') S.cursor.x = Math.min(COLS - 1, S.cursor.x + 1);
    else if (k === 'arrowup' || k === 'w') S.cursor.y = Math.max(0, S.cursor.y - 1);
    else if (k === 'arrowdown' || k === 's') S.cursor.y = Math.min(ROWS - 1, S.cursor.y + 1);
    else if (k === 'enter' || k === ' ') { ev.preventDefault(); S.hover = { ...S.cursor }; clickTile(S.cursor.x, S.cursor.y); }
    S.hover = { ...S.cursor };
  });
}
