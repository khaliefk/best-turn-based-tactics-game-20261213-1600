// TILTWARD rendering: one 1280x720 canvas, everything drawn with shapes.
// Design rule: readable at thumbnail size — giant units, giant HUD numbers,
// the tilt arrow visible in every battle frame.
import { BOARD, BTN, CLASSES, COLS, H, MISSIONS, PANEL, ROWS, TERRAIN, W, dist, key, tileCenter } from './config.js';
import { S, abilityTiles, alive, moveTiles, preview, selected, terrainAt, tilt, unitAt } from './state.js';

const F = (px, weight = 900) => weight + ' ' + px + 'px Arial, Helvetica, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, px, color = '#fff', align = 'left', weight = 900) {
  ctx.font = F(px, weight);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y + px * 0.36);
}
function strokeText(ctx, str, x, y, px, fill, align = 'center') {
  ctx.font = F(px);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  y = y + px * 0.36;
  ctx.lineWidth = Math.max(4, px / 7);
  ctx.strokeStyle = 'rgba(10,16,32,0.9)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

export function draw(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#16264d');
  g.addColorStop(1, '#0a1226');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // faint background chevrons, always pointing the tilt way
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffd23e';
  ctx.font = F(300);
  ctx.textAlign = 'center';
  ctx.fillText(tilt().arrow[0], W / 2, H / 2 + 20);
  ctx.restore();

  if (S.screen === 'title') return drawTitle(ctx);
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * 10 * S.shake, (Math.random() - 0.5) * 8 * S.shake);
  drawTopBar(ctx);
  drawBoard(ctx);
  drawPanel(ctx);
  drawLog(ctx);
  drawFloaters(ctx);
  if (S.banner) drawBanner(ctx);
  ctx.restore();
  if (S.screen === 'victory' || S.screen === 'defeat') drawEnd(ctx);
}

// --- top bar: title, objective, TURN ORDER, round/score -------------------
function drawTopBar(ctx) {
  const m = MISSIONS[S.mission];
  text(ctx, 'TILTWARD', 24, 30, 40, '#ffd23e');
  text(ctx, m.title, 24, 66, 19, '#bfe3ff');
  text(ctx, '★ ' + m.objective, 24, 92, 19, '#ffffff');

  text(ctx, 'TURN ORDER', 640, 18, 16, '#8fb8e8', 'center');
  const order = [...S.units.filter((u) => u.side === 'hero'), ...S.units.filter((u) => u.side === 'enemy')];
  const cw = 58, total = order.length * cw;
  let x = 640 - total / 2;
  for (const u of order) {
    const c = CLASSES[u.cls];
    const active = S.phase === 'player' ? (u.side === 'hero' && u.hp > 0 && !u.acted) : u.side === 'enemy' && u.hp > 0;
    rr(ctx, x + 3, 30, cw - 6, 62, 10);
    ctx.fillStyle = u.hp <= 0 ? '#2a3242' : c.color;
    ctx.fill();
    ctx.lineWidth = active ? 4 : 2;
    ctx.strokeStyle = S.selectedId === u.id ? '#ffffff' : active ? '#ffd23e' : 'rgba(0,0,0,0.45)';
    ctx.stroke();
    drawUnitShape(ctx, u.cls, x + cw / 2, 56, 0.42, u.hp <= 0);
    text(ctx, u.hp <= 0 ? 'KO' : String(u.hp), x + cw / 2, 84, 15, u.hp <= 0 ? '#ff8a7a' : '#ffffff', 'center');
    if (u.side === 'hero' && u.acted && u.hp > 0) text(ctx, '✓', x + cw - 12, 40, 18, '#9fe8b0', 'center');
    x += cw;
  }
  text(ctx, S.phase === 'player' ? '▶ YOUR TURN' : S.phase === 'enemy' ? '▶ ENEMY TURN' : S.phase === 'tilt' ? '▶ TILTING!' : '★ BATTLE OVER', 640, 104, 17,
       S.phase === 'player' ? '#9fe8b0' : '#ff9a8a', 'center');

  text(ctx, 'ROUND ' + S.round, 1256, 30, 34, '#ffffff', 'right');
  text(ctx, 'SCORE ' + S.score, 1256, 66, 22, '#ffd23e', 'right');
  text(ctx, 'KOs ' + S.kills, 1256, 92, 18, '#bfe3ff', 'right');
}

// --- board ------------------------------------------------------------------
function drawBoard(ctx) {
  const sel = selected();
  const moves = sel && S.phase === 'player' && !sel.moved && S.mode === 'move' ? moveTiles(sel) : new Map();
  const ability = sel && S.phase === 'player' && !sel.acted && S.mode === 'ability' ? abilityTiles(sel) : new Set();

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD.x + x * BOARD.tw, py = BOARD.y + y * BOARD.th;
    const ter = terrainAt(x, y);
    ctx.fillStyle = ter === 'L' ? '#c33d08' : ter === 'S' ? '#1d7a6e' : (x + y) % 2 ? '#e6d29b' : '#f2e2b0';
    ctx.fillRect(px, py, BOARD.tw, BOARD.th);
    if (ter === 'F') drawForest(ctx, px, py);
    if (ter === 'R') drawRock(ctx, px, py);
    if (ter === 'L') drawLava(ctx, px, py, x, y);
    if (ter === 'S') { text(ctx, '✚', px + 50, py + 44, 44, '#baffec', 'center'); }
    ctx.strokeStyle = 'rgba(90,64,20,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, BOARD.tw - 2, BOARD.th - 2);

    if (moves.has(key(x, y))) {
      ctx.fillStyle = 'rgba(20,180,255,0.34)';
      ctx.fillRect(px + 4, py + 4, BOARD.tw - 8, BOARD.th - 8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px + 50, py + 44, 9, 0, 7); ctx.fill();
    }
    if (ability.has(key(x, y))) {
      ctx.fillStyle = 'rgba(255,60,200,0.28)';
      ctx.fillRect(px + 4, py + 4, BOARD.tw - 8, BOARD.th - 8);
      ctx.strokeStyle = '#ff3cc8'; ctx.lineWidth = 4;
      ctx.strokeRect(px + 4, py + 4, BOARD.tw - 8, BOARD.th - 8);
    }
  }

  // mage comet blast preview follows the mouse
  if (sel && sel.cls === 'mage' && S.mode === 'ability' && S.hover) {
    for (let yy = S.hover.y - 1; yy <= S.hover.y + 1; yy++)
      for (let xx = S.hover.x - 1; xx <= S.hover.x + 1; xx++) {
        if (xx < 0 || yy < 0 || xx >= COLS || yy >= ROWS) continue;
        ctx.fillStyle = 'rgba(255,140,0,0.55)';
        ctx.fillRect(BOARD.x + xx * BOARD.tw + 3, BOARD.y + yy * BOARD.th + 3, BOARD.tw - 6, BOARD.th - 6);
      }
    const c = tileCenter(S.hover.x, S.hover.y);
    strokeText(ctx, '☄ COMET 5 DMG', Math.min(c.x, 780), BOARD.y + 26, 28, '#ffd23e');
  }

  // giant tilt chevrons across the board — the twist, always on screen
  const t = tilt();
  ctx.save();
  ctx.globalAlpha = 0.16 + 0.07 * Math.sin(S.time * 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = F(120);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const bx = BOARD.x + COLS * BOARD.tw / 2, by = BOARD.y + ROWS * BOARD.th / 2;
  if (t.dx) { ctx.fillText(t.arrow[0], bx - 300, by); ctx.fillText(t.arrow[0], bx, by); ctx.fillText(t.arrow[0], bx + 300, by); }
  else { ctx.fillText(t.arrow[0], bx - 300, by); ctx.fillText(t.arrow[0], bx, by); ctx.fillText(t.arrow[0], bx + 300, by); }
  ctx.restore();

  // hover + keyboard cursor
  if (S.hover) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.strokeRect(BOARD.x + S.hover.x * BOARD.tw + 2, BOARD.y + S.hover.y * BOARD.th + 2, BOARD.tw - 4, BOARD.th - 4);
  }
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(20,40,80,0.8)'; ctx.lineWidth = 3;
  ctx.strokeRect(BOARD.x + S.cursor.x * BOARD.tw + 7, BOARD.y + S.cursor.y * BOARD.th + 7, BOARD.tw - 14, BOARD.th - 14);
  ctx.restore();

  // units, back row first
  for (const u of S.units.filter((u) => u.hp > 0).sort((a, b) => a.y - b.y)) drawUnit(ctx, u, sel);

  // board frame
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 5;
  ctx.strokeRect(BOARD.x - 3, BOARD.y - 3, COLS * BOARD.tw + 6, ROWS * BOARD.th + 6);
}

function drawForest(ctx, px, py) {
  ctx.fillStyle = 'rgba(34,140,70,0.35)';
  ctx.fillRect(px, py, BOARD.tw, BOARD.th);
  for (const [ox, oy, r] of [[28, 34, 20], [62, 26, 24], [48, 58, 22], [76, 62, 16]]) {
    ctx.fillStyle = '#1e7a3c';
    ctx.beginPath(); ctx.arc(px + ox, py + oy, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#2fa653';
    ctx.beginPath(); ctx.arc(px + ox - 5, py + oy - 6, r * 0.62, 0, 7); ctx.fill();
  }
  text(ctx, '⚓', px + 84, py + 16, 20, '#eaffea', 'center');
}
function drawRock(ctx, px, py) {
  ctx.fillStyle = '#6e7684';
  ctx.beginPath();
  ctx.moveTo(px + 12, py + 78); ctx.lineTo(px + 26, py + 26); ctx.lineTo(px + 52, py + 10);
  ctx.lineTo(px + 82, py + 30); ctx.lineTo(px + 90, py + 78); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#98a2b3';
  ctx.beginPath();
  ctx.moveTo(px + 26, py + 26); ctx.lineTo(px + 52, py + 10); ctx.lineTo(px + 62, py + 44); ctx.lineTo(px + 38, py + 52);
  ctx.closePath(); ctx.fill();
}
function drawLava(ctx, px, py, x, y) {
  ctx.fillStyle = '#ff7a1d';
  for (let i = 0; i < 4; i++) {
    const bx = px + 20 + ((x * 37 + i * 23) % 60);
    const by = py + 18 + ((y * 29 + i * 19) % 52) + Math.sin(S.time * 3 + i + x) * 3;
    ctx.beginPath(); ctx.arc(bx, by, 8 + (i % 3) * 3, 0, 7); ctx.fill();
  }
  text(ctx, '♨', px + 50, py + 44, 30, '#ffe08a', 'center');
}

// --- units ------------------------------------------------------------------
function drawUnit(ctx, u, sel) {
  const c = CLASSES[u.cls];
  const ctr = tileCenter(u.x, u.y);
  const cx = ctr.x + (u.slideX || 0) * BOARD.tw;
  const cy = ctr.y + (u.slideY || 0) * BOARD.th;
  const done = u.side === 'hero' && u.acted;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 32, 34, 10, 0, 0, 7); ctx.fill();

  if (sel && sel.id === u.id) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(cx, cy + 30, 42 + Math.sin(S.time * 6) * 3, 14, 0, 0, 7); ctx.stroke();
  }
  // attackable marker + mini damage label
  if (sel && S.phase === 'player' && !sel.acted && u.side === 'enemy' && S.mode === 'move' &&
      dist(sel, u) <= CLASSES[sel.cls].range) {
    ctx.strokeStyle = '#ff2e2e'; ctx.lineWidth = 6;
    const px = BOARD.x + u.x * BOARD.tw, py = BOARD.y + u.y * BOARD.th;
    for (const [ox, oy, sx, sy] of [[6, 6, 1, 1], [94, 6, -1, 1], [6, 82, 1, -1], [94, 82, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox + 22 * sx, py + oy); ctx.lineTo(px + ox, py + oy); ctx.lineTo(px + ox, py + oy + 20 * sy);
      ctx.stroke();
    }
    const p = preview(sel, u);
    rr(ctx, cx - 48, py - 30, 96, 28, 8);
    ctx.fillStyle = p.kill ? '#ff2e2e' : '#16264d'; ctx.fill();
    text(ctx, p.kill ? 'DMG ' + p.dmg + ' KILL' : 'DMG ' + p.dmg, cx, py - 15, 15, '#ffffff', 'center');
  }

  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  drawUnitShape(ctx, u.cls, cx, cy - 2, c.boss ? 1.18 : 1, false);
  ctx.restore();
  if (u.flash > 0) {
    ctx.save();
    ctx.globalAlpha = u.flash * 0.65;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 36, 0, 7); ctx.fill();
    ctx.restore();
  }

  // HP bar + big HP number
  const bw = 72, bx = cx - bw / 2, by = cy + 34;
  rr(ctx, bx - 2, by - 2, bw + 4, 15, 6); ctx.fillStyle = 'rgba(8,14,28,0.9)'; ctx.fill();
  rr(ctx, bx, by, bw * Math.max(0, u.hp / u.maxHp), 11, 5);
  ctx.fillStyle = u.side === 'hero' ? '#37e08a' : '#ff5040'; ctx.fill();
  strokeText(ctx, String(u.hp), cx + 41, cy + 22, 24, '#ffffff');
  // class icon badge
  ctx.beginPath(); ctx.arc(cx - 38, cy - 34, 15, 0, 7);
  ctx.fillStyle = c.dark; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
  text(ctx, c.icon, cx - 38, cy - 33, 17, '#ffffff', 'center');
  if (done) strokeText(ctx, '✓ DONE', cx, cy - 46, 17, '#cfd8e3');
}

// Big readable silhouettes, one per class. s = scale (1 ≈ 72px tall).
export function drawUnitShape(ctx, cls, cx, cy, s = 1, dead = false) {
  const c = CLASSES[cls];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  if (dead) ctx.globalAlpha = 0.45;
  const body = dead ? '#5a6474' : c.color, dark = dead ? '#39414f' : c.dark;
  ctx.lineJoin = 'round';

  if (cls === 'knight') {
    ctx.fillStyle = body; // shield body
    ctx.beginPath();
    ctx.moveTo(-26, -22); ctx.lineTo(26, -22); ctx.lineTo(26, 8); ctx.quadraticCurveTo(26, 30, 0, 38);
    ctx.quadraticCurveTo(-26, 30, -26, 8); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = dark; ctx.stroke();
    ctx.fillStyle = '#ffd23e'; ctx.fillRect(-4, -22, 8, 52); // cross stripe
    ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(0, -30, 15, 0, 7); ctx.fill(); // helm face
    ctx.fillStyle = '#e04a3a'; // plume
    ctx.beginPath(); ctx.moveTo(-4, -44); ctx.quadraticCurveTo(16, -56, 24, -40); ctx.quadraticCurveTo(8, -38, 2, -32); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#dfe9f5'; ctx.lineWidth = 6; // sword
    ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(44, -22); ctx.stroke();
    ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(18, 8); ctx.lineTo(30, 14); ctx.stroke();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(-32, 4, 8, 0, 7); ctx.fill(); // lantern
    ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 3; ctx.strokeRect(-38, -6, 12, 20);
  } else if (cls === 'archer') {
    ctx.fillStyle = body; // hooded cloak triangle
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(28, 36); ctx.lineTo(-28, 36); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = dark; ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(0, -18, 13, 0, 7); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, -24, 15, Math.PI, 0); ctx.fill(); // hood top
    ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 6; // bow
    ctx.beginPath(); ctx.arc(18, 2, 30, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(27, -26); ctx.lineTo(27, 30); ctx.stroke();
    ctx.strokeStyle = '#dfe9f5'; ctx.lineWidth = 4; // arrow
    ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(34, 2); ctx.stroke();
    ctx.fillStyle = '#ffd23e'; // kite tail ribbons
    ctx.beginPath(); ctx.moveTo(-20, 34); ctx.lineTo(-38, 48); ctx.lineTo(-14, 46); ctx.closePath(); ctx.fill();
  } else if (cls === 'mage') {
    ctx.fillStyle = body; // robe
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(28, 38); ctx.lineTo(-28, 38); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = dark; ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(0, -20, 13, 0, 7); ctx.fill();
    ctx.fillStyle = dark; // comet hat
    ctx.beginPath(); ctx.moveTo(-24, -28); ctx.lineTo(24, -28); ctx.lineTo(6, -62); ctx.quadraticCurveTo(-8, -44, -24, -28); ctx.fill();
    text(ctx, '★', 2, -42, 20, '#ffd23e', 'center');
    ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 5; // staff
    ctx.beginPath(); ctx.moveTo(26, 36); ctx.lineTo(34, -26); ctx.stroke();
    ctx.fillStyle = '#ff9df5'; ctx.beginPath(); ctx.arc(35, -32, 10, 0, 7); ctx.fill();
    text(ctx, '✦', -14, 16, 20, '#ffd9ff', 'center');
  } else if (cls === 'brute') {
    ctx.fillStyle = body; // bulky slab
    rr(ctx, -30, -26, 60, 62, 14); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = dark; ctx.stroke();
    ctx.fillStyle = '#f2e2b0'; // horns
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sx * 24, -24); ctx.lineTo(sx * 44, -44); ctx.lineTo(sx * 34, -12); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = dark; rr(ctx, -18, 8, 36, 18, 6); ctx.fill(); // jaw
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 9, 10); ctx.lineTo(-10 + i * 9, 20); ctx.lineTo(-6 + i * 9, 10); ctx.fill(); }
    ctx.fillStyle = '#7a4a21'; rr(ctx, -44, -6, 14, 34, 6); ctx.fill(); rr(ctx, 30, -6, 14, 34, 6); ctx.fill(); // arms
  } else if (cls === 'spitter') {
    ctx.fillStyle = body; // blob
    ctx.beginPath(); ctx.arc(0, 4, 32, 0, 7); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = dark; ctx.stroke();
    ctx.fillStyle = dark; // spots
    for (const [ox, oy, r] of [[-16, -12, 7], [14, 16, 6], [-8, 22, 5]]) { ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ffd23e'; // snout tube
    rr(ctx, -8, 2, 40, 16, 8); ctx.fill();
    ctx.fillStyle = '#5a2c00'; ctx.beginPath(); ctx.arc(30, 10, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#b6ff5e'; ctx.beginPath(); ctx.arc(38, 18, 5, 0, 7); ctx.fill(); // acid drop
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-10, -16, 9, 0, 7); ctx.arc(12, -18, 7, 0, 7); ctx.fill();
  } else if (cls === 'wraith') {
    ctx.fillStyle = body; // ghost sheet with wavy hem
    ctx.beginPath();
    ctx.moveTo(-26, 36); ctx.lineTo(-26, -14); ctx.quadraticCurveTo(-26, -42, 0, -42);
    ctx.quadraticCurveTo(26, -42, 26, -14); ctx.lineTo(26, 36);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(19 - i * 13, 24, 13 - i * 13, 36);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = dark; ctx.stroke();
    ctx.fillStyle = '#aef3ff'; // glowing eyes
    ctx.beginPath(); ctx.arc(-10, -14, 6, 0, 7); ctx.arc(10, -14, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#0c0c1c'; ctx.beginPath(); ctx.ellipse(0, 4, 8, 12, 0, 0, 7); ctx.fill(); // scream
    text(ctx, '☾', 0, -32, 18, '#e6dcff', 'center');
  } else if (cls === 'boss') {
    ctx.fillStyle = body; // magma maw
    ctx.beginPath(); ctx.arc(0, 2, 38, 0, 7); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = dark; ctx.stroke();
    ctx.fillStyle = '#f2e2b0'; // horns
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sx * 28, -24); ctx.lineTo(sx * 52, -52); ctx.lineTo(sx * 40, -8); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#3d0d00'; ctx.beginPath(); ctx.ellipse(0, 14, 26, 18, 0, 0, 7); ctx.fill(); // maw
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-22 + i * 11, 0); ctx.lineTo(-17 + i * 11, 14); ctx.lineTo(-12 + i * 11, 0); ctx.fill(); }
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4; // lava cracks
    ctx.beginPath(); ctx.moveTo(-30, -18); ctx.lineTo(-14, -6); ctx.lineTo(-22, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(28, -22); ctx.lineTo(16, -10); ctx.stroke();
    text(ctx, '♛', 0, -40, 26, '#ffd23e', 'center');
  }
  // eyes for the faced classes
  if (['knight', 'archer', 'mage', 'brute', 'spitter'].includes(cls)) {
    const ey = cls === 'brute' ? -12 : cls === 'spitter' ? -16 : cls === 'knight' ? -30 : -18;
    const ex = cls === 'spitter' ? 0 : 6;
    ctx.fillStyle = '#16202e';
    ctx.beginPath(); ctx.arc(-ex - (cls === 'spitter' ? 10 : 0), ey, 3.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(ex + (cls === 'spitter' ? 12 : 0), ey + (cls === 'spitter' ? -2 : 0), 3.2, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// --- right panel --------------------------------------------------------------
function drawPanel(ctx) {
  const t = tilt();
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.fillStyle = '#101e3d'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#33507f'; ctx.stroke();

  // THE TWIST banner — biggest thing in the panel
  rr(ctx, PANEL.x + 12, PANEL.y + 12, PANEL.w - 24, 104, 14);
  ctx.fillStyle = '#ffd23e'; ctx.fill();
  text(ctx, 'BOARD TILTS ' + t.name, PANEL.x + PANEL.w / 2, PANEL.y + 38, 23, '#5a3a00', 'center');
  text(ctx, t.arrow, PANEL.x + PANEL.w / 2, PANEL.y + 78, 44, '#b33a00', 'center');
  text(ctx, 'at round end · slide 1 tile · ⚓ forest anchors', PANEL.x + PANEL.w / 2, PANEL.y + 104, 12.5, '#eaf3ff', 'center', 700);

  const sel = selected();
  const hoverUnit = S.hover ? unitAt(S.hover.x, S.hover.y) : null;
  const card = hoverUnit && hoverUnit.side === 'enemy' ? hoverUnit : sel;

  if (card) {
    const c = CLASSES[card.cls];
    rr(ctx, PANEL.x + 12, PANEL.y + 130, PANEL.w - 24, 108, 14);
    ctx.fillStyle = c.dark; ctx.fill();
    drawUnitShape(ctx, card.cls, PANEL.x + 52, PANEL.y + 186, 0.72, false);
    text(ctx, c.name.toUpperCase(), PANEL.x + 96, PANEL.y + 156, 21, '#ffffff');
    text(ctx, 'HP ' + card.hp + '/' + card.maxHp, PANEL.x + 96, PANEL.y + 186, 24, '#9fe8b0');
    text(ctx, 'MOVE ' + c.move + '  RANGE ' + c.range + '  DMG ' + c.dmg, PANEL.x + 96, PANEL.y + 216, 14.5, '#ffe9b0');
    if (card.side === 'hero') {
      text(ctx, card.acted ? '✓ acted' : card.moved ? 'moved — now attack!' : 'click cyan tile to move', PANEL.x + PANEL.w - 20, PANEL.y + 156, 15, '#bfe3ff', 'right', 700);
    }
  } else {
    text(ctx, 'Click a hero to command it.', PANEL.x + PANEL.w / 2, PANEL.y + 184, 19, '#bfe3ff', 'center', 700);
  }

  // damage preview / terrain / hint box
  const py = PANEL.y + 250;
  rr(ctx, PANEL.x + 12, py, PANEL.w - 24, 92, 14);
  let previewShown = false;
  if (sel && S.mode === 'ability' && S.phase === 'player') {
    ctx.fillStyle = '#7a1060'; ctx.fill();
    text(ctx, '✦ ' + CLASSES[sel.cls].ability, PANEL.x + PANEL.w / 2, py + 30, 26, '#ffffff', 'center');
    text(ctx, sel.cls === 'mage' ? '5 DMG to all in the blast — click!'
      : sel.cls === 'archer' ? '4 DMG down the whole line — click a pink enemy!'
      : '5 DMG + shove 1 tile — click a pink enemy!', PANEL.x + PANEL.w / 2, py + 66, 15.5, '#ffd9f5', 'center', 700);
    previewShown = true;
  } else if (sel && hoverUnit && hoverUnit.side === 'enemy' && S.phase === 'player') {
    const inRange = dist(sel, hoverUnit) <= CLASSES[sel.cls].range;
    const p = preview(sel, hoverUnit);
    ctx.fillStyle = inRange ? (p.kill ? '#c81e1e' : '#7a2c10') : '#26324a'; ctx.fill();
    if (inRange && !sel.acted) {
      text(ctx, 'DMG ' + p.dmg + (p.kill ? '  →  KILL!' : '  →  HP ' + (hoverUnit.hp - p.dmg)), PANEL.x + PANEL.w / 2, py + 32, 29, '#ffffff', 'center');
      text(ctx, p.hit + '% to hit' + (p.hit < 90 ? ' (forest cover!)' : '') + ' · click to attack', PANEL.x + PANEL.w / 2, py + 68, 17, '#ffe9b0', 'center', 700);
    } else {
      text(ctx, 'OUT OF RANGE', PANEL.x + PANEL.w / 2, py + 32, 30, '#ff9a8a', 'center');
      text(ctx, CLASSES[sel.cls].name + ' range ' + CLASSES[sel.cls].range + ' · distance ' + dist(sel, hoverUnit) + ' — move closer!', PANEL.x + PANEL.w / 2, py + 68, 16, '#bfe3ff', 'center', 700);
    }
    previewShown = true;
  }
  if (!previewShown) {
    ctx.fillStyle = '#16264d'; ctx.fill();
    if (S.hover) {
      const ter = TERRAIN[terrainAt(S.hover.x, S.hover.y)];
      text(ctx, ter.name.toUpperCase(), PANEL.x + 28, py + 26, 20, '#ffd23e');
      wrap(ctx, ter.desc, PANEL.x + 28, py + 52, PANEL.w - 56, 16, '#dbe9fb');
    } else if (sel) {
      text(ctx, CLASSES[sel.cls].ability, PANEL.x + 28, py + 26, 20, '#ff9df5');
      wrap(ctx, CLASSES[sel.cls].abilityDesc, PANEL.x + 28, py + 52, PANEL.w - 56, 16, '#dbe9fb');
    } else {
      wrap(ctx, 'Move every hero, attack red-marked enemies, then END TURN. Plan for the tilt!', PANEL.x + 28, py + 34, PANEL.w - 56, 17, '#dbe9fb');
    }
  }

  // buttons
  const ab = BTN.ability;
  const canAbility = sel && S.phase === 'player' && !sel.acted;
  rr(ctx, ab.x, ab.y, ab.w, ab.h, 14);
  ctx.fillStyle = S.mode === 'ability' ? '#ff3cc8' : canAbility ? '#7a2c90' : '#2a3242'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  text(ctx, sel ? '✦ ' + CLASSES[sel.cls].ability + '  [Q]' : '✦ ABILITY  [Q]', ab.x + ab.w / 2, ab.y + ab.h / 2, 22,
       canAbility || S.mode === 'ability' ? '#ffffff' : '#7d8aa0', 'center');

  const eb = BTN.end;
  const heroesLeft = alive('hero').filter((u) => !u.acted).length;
  rr(ctx, eb.x, eb.y, eb.w, eb.h, 16);
  ctx.fillStyle = S.phase === 'player' ? '#e04a3a' : '#2a3242'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffd23e'; ctx.stroke();
  text(ctx, S.phase === 'player' ? 'END TURN  [E]' : S.phase === 'enemy' ? 'ENEMY TURN…' : 'TILTING…',
       eb.x + eb.w / 2, eb.y + 32, 32, '#ffffff', 'center');
  if (S.phase === 'player') {
    text(ctx, heroesLeft ? heroesLeft + ' hero' + (heroesLeft > 1 ? 'es' : '') + ' can still act' : 'all heroes acted — end it!',
         eb.x + eb.w / 2, eb.y + 64, 16, '#ffe9b0', 'center', 700);
  }
}

function wrap(ctx, str, x, y, maxW, px, color) {
  ctx.font = F(px, 700);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, ly); line = ''; ly += px + 5; }
    line += w + ' ';
  }
  if (line) ctx.fillText(line, x, ly);
}

function drawLog(ctx) {
  rr(ctx, 24, 658, 1232, 52, 12);
  ctx.fillStyle = 'rgba(10,20,40,0.92)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#33507f'; ctx.stroke();
  text(ctx, S.log[0] || '', 44, 676, 20, '#ffffff');
  text(ctx, S.log[1] || '', 44, 698, 16, '#8fb8e8', 'left', 700);
  text(ctx, 'Q ability · E end turn · Tab hero · Arrows+Enter', 1236, 676, 14, '#5f7ba3', 'right', 700);
}

function drawBanner(ctx) {
  const a = S.banner.t < 0.25 ? S.banner.t / 0.25 : S.banner.t > 1.9 ? Math.max(0, (2.4 - S.banner.t) / 0.5) : 1;
  ctx.save();
  ctx.globalAlpha = a;
  rr(ctx, 190, 300, 580, 118, 20);
  ctx.fillStyle = 'rgba(10,20,40,0.92)'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#ffd23e'; ctx.stroke();
  text(ctx, S.banner.text, 480, 342, 42, '#ffd23e', 'center');
  text(ctx, S.banner.sub, 480, 388, 19, '#ffffff', 'center', 700);
  ctx.restore();
}

function drawFloaters(ctx) {
  for (const f of S.floaters) {
    const c = tileCenter(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = 1 - f.t / 1.25;
    strokeText(ctx, f.text, c.x, c.y - 52 - f.t * 46, f.text.length > 6 ? 24 : 34, f.color);
    ctx.restore();
  }
}

// --- title & end screens ------------------------------------------------------
function drawTitle(ctx) {
  strokeText(ctx, 'TILTWARD', W / 2, 108, 118, '#ffd23e');
  rr(ctx, 170, 168, 940, 62, 16);
  ctx.fillStyle = '#ffd23e'; ctx.fill();
  text(ctx, 'THE BOARD TILTS EVERY ROUND — EVERYONE SLIDES!', W / 2, 200, 27, '#5a3a00', 'center');

  // heroes vs the horde, drawn huge
  const row = [['knight', 250], ['archer', 400], ['mage', 550], ['brute', 740], ['wraith', 880], ['boss', 1040]];
  for (const [cls, x] of row) {
    drawUnitShape(ctx, cls, x, 330, cls === 'boss' ? 1.5 : 1.35, false);
    text(ctx, CLASSES[cls].name, x, 412, 17, '#dbe9fb', 'center', 700);
  }
  text(ctx, 'VS', 645, 330, 44, '#ff5040', 'center');

  const boxes = [
    ['1 · MOVE + ATTACK', 'Click a hero, click a cyan tile,\nthen click a red enemy.\nDMG preview shows KILLs.'],
    ['2 · USE ABILITIES [Q]', 'Shield Slam shoves foes\ninto lava. Piercing Shot and\nComet hit whole groups.'],
    ['3 · SURVIVE THE TILT', 'Round end: all units slide 1\ntile with the arrow. Forest\n⚓ anchors you. Lava burns!'],
  ];
  boxes.forEach(([head, body], i) => {
    const x = 140 + i * 350;
    rr(ctx, x, 440, 320, 118, 14);
    ctx.fillStyle = 'rgba(16,30,61,0.95)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#33507f'; ctx.stroke();
    text(ctx, head, x + 160, 464, 20, '#ffd23e', 'center');
    body.split('\n').forEach((line, j) => text(ctx, line, x + 160, 494 + j * 24, 17, '#dbe9fb', 'center', 700));
  });

  const b = BTN.start;
  rr(ctx, b.x, b.y, b.w, b.h, 18);
  ctx.fillStyle = '#e04a3a'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#ffd23e'; ctx.stroke();
  text(ctx, '▶  START BATTLE', W / 2, b.y + b.h / 2, 40, '#ffffff', 'center');
  text(ctx, 'Mouse + keyboard · 2 missions · defeat the horde, then slay the MAGMA MAW', W / 2, 700, 17, '#8fb8e8', 'center', 700);
}

function drawEnd(ctx) {
  const win = S.screen === 'victory';
  ctx.fillStyle = 'rgba(6,10,22,0.72)';
  ctx.fillRect(0, 0, W, H);
  rr(ctx, 300, 150, 680, 430, 24);
  ctx.fillStyle = '#101e3d'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = win ? '#ffd23e' : '#ff5040'; ctx.stroke();
  strokeText(ctx, win ? '★ VICTORY! ★' : 'DEFEAT', W / 2, 228, 76, win ? '#ffd23e' : '#ff8a7a');
  text(ctx, win
    ? (S.mission === 0 ? 'The meadow is yours. The MAGMA MAW awaits…' : 'The MAGMA MAW is slain. The board rests — for now.')
    : 'The tilt claimed your heroes. Anchor in the forest and try again!',
    W / 2, 292, 21, '#ffffff', 'center', 700);
  text(ctx, 'SCORE ' + S.score + '    ·    KOs ' + S.kills + '    ·    ROUNDS ' + S.round, W / 2, 348, 30, '#bfe3ff', 'center');
  if (win) {
    const stars = S.round <= 4 ? 3 : S.round <= 7 ? 2 : 1;
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), W / 2, 394, 48, '#ffd23e', 'center');
  }
  // surviving heroes celebrate / fallen horde
  alive('hero').forEach((u, i) => drawUnitShape(ctx, u.cls, 520 + i * 120, 458, 0.9, false));
  const b = BTN.next;
  rr(ctx, b.x, b.y, b.w, b.h, 18);
  ctx.fillStyle = '#e04a3a'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#ffd23e'; ctx.stroke();
  text(ctx, win && S.mission === 0 ? '▶  MISSION 2: MAGMA MAW' : '↻  PLAY AGAIN', W / 2, b.y + b.h / 2, 32, '#ffffff', 'center');
}
