// EMBER GRID input: mouse clicks on tiles/buttons and full keyboard play.
import { COLS, ROWS, TILE, BX, BY, CLASSES } from './config.js';
import { state, unitAt, reachable, rangeOf, selectUnit, doMove, doAttack, doAbility, doWait,
         endPlayerTurn, startCampaign, startMission, living, log } from './world.js';
import { BUTTONS } from './render.js';
import { unlockAudio, sfx } from './audio.js';

export function tileFromEvent(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  const mx = (ev.clientX - r.left) * (canvas.width / r.width);
  const my = (ev.clientY - r.top) * (canvas.height / r.height);
  state.mouse = { x: mx, y: my };
  const x = Math.floor((mx - BX) / TILE), y = Math.floor((my - BY) / TILE);
  return { mx, my, tile: x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null };
}

function pressButton(id) {
  sfx.select();
  if (id === 'start' || id === 'again') startCampaign();
  else if (id === 'next') startMission(state.mission + 1);
  else if (id === 'retry') startMission(state.mission);
  else if (id === 'endturn') endPlayerTurn();
  else if (id === 'wait' && state.selected) doWait(state.selected);
  else if (id === 'ability' && state.selected) {
    state.mode = state.mode === 'ability' ? 'move' : 'ability';
    if (state.mode === 'ability') log(CLASSES[state.selected.cls].ability + ': ' + CLASSES[state.selected.cls].abilityText + '. Click a target.');
  }
}

export function clickTile(x, y) {
  if (state.screen !== 'battle' || state.phase !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAt(x, y);
  const sel = state.selected;

  if (state.mode === 'ability' && sel && !sel.acted) {
    const inRange = Math.abs(x - sel.x) + Math.abs(y - sel.y) <= rangeOf(sel);
    if (sel.cls === 'mage' && inRange) return doAbility(sel, x, y);
    if (sel.cls === 'archer' && (x === sel.x || y === sel.y) && !(x === sel.x && y === sel.y)) return doAbility(sel, x, y);
    if (sel.cls === 'knight' && clicked && clicked.team === 'enemy' && inRange) return doAbility(sel, x, y);
    if (sel.cls === 'healer' && clicked && clicked.team === 'player' && inRange) return doAbility(sel, x, y);
    state.mode = 'move';
    return;
  }
  if (clicked && clicked.team === 'player') {
    if (sel === clicked && !clicked.acted) { /* second click on self: nothing, use WAIT */ }
    selectUnit(clicked);
    return;
  }
  if (!sel || sel.acted) {
    if (clicked) selectUnit(clicked);   // inspect an enemy
    return;
  }
  if (clicked && clicked.team === 'enemy') {
    if (Math.abs(x - sel.x) + Math.abs(y - sel.y) <= rangeOf(sel)) return doAttack(sel, clicked);
    log(CLASSES[clicked.cls].name + ' is out of range (RNG ' + rangeOf(sel) + '). Move closer first.');
    selectUnit(clicked);
    return;
  }
  if (!sel.moved && reachable(sel).has(x + ',' + y)) return doMove(sel, x, y);
}

export function attachInput(canvas) {
  canvas.addEventListener('pointermove', ev => {
    const { tile } = tileFromEvent(canvas, ev);
    state.hover = tile;
  });
  canvas.addEventListener('pointerdown', ev => {
    unlockAudio();
    const { mx, my, tile } = tileFromEvent(canvas, ev);
    const btn = [...BUTTONS].reverse().find(b => !b.disabled && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
    if (btn) return pressButton(btn.id);
    if (tile) clickTile(tile.x, tile.y);
  });
  window.addEventListener('keydown', ev => {
    unlockAudio();
    const k = ev.key;
    if (['Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) ev.preventDefault();
    if (state.screen !== 'battle') {
      if (k === 'Enter' || k === ' ') {
        if (state.screen === 'title' || state.screen === 'campaign') startCampaign();
        else if (state.screen === 'victory') startMission(state.mission + 1);
        else if (state.screen === 'defeat') startMission(state.mission);
      }
      return;
    }
    if (k === 'Tab') {
      const heroes = living('player').filter(u => !u.acted);
      if (heroes.length) {
        const i = heroes.indexOf(state.selected);
        selectUnit(heroes[(i + 1) % heroes.length]);
      }
    } else if (k === ' ' || k === 'Spacebar') endPlayerTurn();
    else if (k === 'Escape') { state.mode = 'move'; }
    else if ((k === 'a' || k === 'A') && state.selected && state.selected.cd === 0 && !state.selected.acted)
      pressButton('ability');
    else if ((k === 'w' || k === 'W') && state.selected && !state.selected.acted) doWait(state.selected);
    else if (k.startsWith('Arrow')) {
      const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
      state.cursor.x = Math.max(0, Math.min(COLS - 1, state.cursor.x + d[0]));
      state.cursor.y = Math.max(0, Math.min(ROWS - 1, state.cursor.y + d[1]));
      state.hover = { ...state.cursor };
    } else if (k === 'Enter') clickTile(state.cursor.x, state.cursor.y);
  });
}
