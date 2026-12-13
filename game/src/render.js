// EMBER GRID rendering: board, terrain, units, highlights, HUD, overlays.
// Everything is drawn with canvas shapes - no image files, readable at thumbnail size.
import { W, H, COLS, ROWS, TILE, BX, BY, PANEL_X, CLASSES, TERRAIN, MISSIONS } from './config.js';
import { state, reachable, attackTiles, rangeOf, terrainAt, turnOrder, lavaInRounds, living, unitAt } from './world.js';

export const BUTTONS = [];
const FONT = '"Segoe UI", system-ui, Arial, sans-serif';
let time = 0;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function outlined(ctx, s, x, y, size, color, align = 'center') {
  ctx.font = '900 ' + size + 'px ' + FONT; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(20,8,2,0.9)';
  ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
}
// deterministic per-tile decoration hash (no flicker between frames)
const hash = (x, y, n) => { let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };

function drawTerrain(ctx, x, y) {
  const ch = state.grid[y][x], t = TERRAIN[ch];
  const px = BX + x * TILE, py = BY + y * TILE;
  ctx.fillStyle = (x + y) % 2 ? t.fill : t.edge;
  ctx.fillRect(px, py, TILE, TILE);
  if (ch === 'F') {  // pine trees
    for (let i = 0; i < 3; i++) {
      const cx = px + 14 + hash(x, y, i) * 38, cy = py + 16 + hash(y, x, i) * 30, s = 11 + hash(x, y, i + 9) * 7;
      ctx.fillStyle = '#173d1c';
      ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx - s * 0.7, cy + s * 0.6); ctx.lineTo(cx + s * 0.7, cy + s * 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2f7d3a';
      ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.75); ctx.lineTo(cx - s * 0.45, cy + s * 0.35); ctx.lineTo(cx + s * 0.45, cy + s * 0.35); ctx.closePath(); ctx.fill();
    }
  } else if (ch === 'H') {  // hill chevrons
    ctx.strokeStyle = 'rgba(90,60,25,0.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const [ox, oy, s] of [[20, 42, 13], [44, 30, 10]]) {
      ctx.beginPath(); ctx.moveTo(px + ox - s, py + oy); ctx.lineTo(px + ox, py + oy - s); ctx.lineTo(px + ox + s, py + oy); ctx.stroke();
    }
    text(ctx, 'RNG+1', px + TILE / 2, py + 12, 11, '#fff3d6', 'center', 800);
  } else if (ch === '~') {  // waves
    ctx.strokeStyle = 'rgba(200,240,255,0.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let r = 0; r < 3; r++) {
      const wy = py + 16 + r * 18, off = Math.sin(time * 2 + x + r) * 3;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) ctx.lineTo(px + 8 + i * 13, wy + Math.sin(i * 1.6 + time * 3) * 3 + off * 0.2);
      ctx.stroke();
    }
  } else if (ch === '#') {  // boulder
    ctx.fillStyle = '#7c7c86';
    ctx.beginPath(); ctx.ellipse(px + 33, py + 38, 24, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9a9aa4';
    ctx.beginPath(); ctx.ellipse(px + 26, py + 30, 14, 10, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,36,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 22, py + 26); ctx.lineTo(px + 36, py + 40); ctx.lineTo(px + 30, py + 52); ctx.stroke();
  } else if (ch === 'L') {  // lava with bubbling crust
    const g = ctx.createRadialGradient(px + 33, py + 33, 4, px + 33, py + 33, 46);
    g.addColorStop(0, '#ffca28'); g.addColorStop(0.45, '#ff6d00'); g.addColorStop(1, '#bf360c');
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(62,20,4,0.85)';
    for (let i = 0; i < 3; i++) {
      const cx = px + 12 + hash(x, y, i + 20) * 42, cy = py + 12 + hash(y, x, i + 30) * 42;
      const r = 6 + hash(x, y, i + 40) * 8 + Math.sin(time * 2.4 + i * 2 + x) * 1.5;
      ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.6, hash(x, y, i) * 3, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, 'LAVA', px + TILE / 2, py + TILE - 10, 12, '#fff8e1', 'center', 900);
  } else {  // plain grass tufts
    ctx.strokeStyle = 'rgba(40,70,25,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + hash(x, y, i + 50) * 50, gy = py + 12 + hash(y, x, i + 60) * 44;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 9); ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(24,14,6,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function classSilhouette(ctx, cls, cx, cy, s, color) {
  ctx.fillStyle = color; ctx.strokeStyle = color;
  if (cls === 'knight') {          // shield
    ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s * 0.85, cy - s * 0.55);
    ctx.lineTo(cx + s * 0.85, cy + s * 0.25); ctx.quadraticCurveTo(cx + s * 0.8, cy + s * 0.85, cx, cy + s);
    ctx.quadraticCurveTo(cx - s * 0.8, cy + s * 0.85, cx - s * 0.85, cy + s * 0.25);
    ctx.lineTo(cx - s * 0.85, cy - s * 0.55); ctx.closePath(); ctx.fill();
  } else if (cls === 'archer') {   // bow arc + arrow
    ctx.lineWidth = s * 0.28; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx - s * 0.25, cy, s * 0.95, -1.15, 1.15); ctx.stroke();
    ctx.lineWidth = s * 0.16;
    ctx.beginPath(); ctx.moveTo(cx - s * 0.9, cy); ctx.lineTo(cx + s * 1.05, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + s * 1.05, cy); ctx.lineTo(cx + s * 0.55, cy - s * 0.32); ctx.lineTo(cx + s * 0.55, cy + s * 0.32); ctx.closePath(); ctx.fill();
  } else if (cls === 'mage' || cls === 'hexer') {  // star orb
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.45 : s;
      ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
  } else if (cls === 'healer') {   // cross
    const t = s * 0.38;
    ctx.fillRect(cx - t / 2, cy - s, t, s * 2); ctx.fillRect(cx - s, cy - t / 2, s * 2, t);
  } else if (cls === 'brute') {    // horned helm
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.15, s * 0.8, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - s * 0.8, cy + s * 0.1, s * 1.6, s * 0.55);
    for (const d of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx + d * s * 0.75, cy - s * 0.35);
      ctx.quadraticCurveTo(cx + d * s * 1.35, cy - s * 0.9, cx + d * s * 1.15, cy - s * 1.25);
      ctx.quadraticCurveTo(cx + d * s * 0.8, cy - s * 0.75, cx + d * s * 0.45, cy - s * 0.55); ctx.closePath(); ctx.fill();
    }
  } else if (cls === 'stinger') {  // spikes
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.15 + i * 0.175);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * s * 0.35, cy - Math.sin(a) * s * 0.35);
      ctx.lineTo(cx + Math.cos(a) * s * 1.15, cy - Math.sin(a) * s * 1.15);
      ctx.lineTo(cx + Math.cos(a + 0.32) * s * 0.35, cy - Math.sin(a + 0.32) * s * 0.35);
      ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.25, s * 0.62, 0, Math.PI * 2); ctx.fill();
  } else if (cls === 'boss') {     // crown
    ctx.beginPath();
    ctx.moveTo(cx - s, cy + s * 0.7); ctx.lineTo(cx - s, cy - s * 0.5); ctx.lineTo(cx - s * 0.45, cy + s * 0.05);
    ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s * 0.45, cy + s * 0.05); ctx.lineTo(cx + s, cy - s * 0.5);
    ctx.lineTo(cx + s, cy + s * 0.7); ctx.closePath(); ctx.fill();
  }
}

function drawUnit(ctx, u) {
  const c = CLASSES[u.cls];
  const bob = u.dead ? 0 : Math.sin(time * 3 + u.id * 1.7) * 1.6;
  let cx = BX + u.px * TILE + TILE / 2, cy = BY + u.py * TILE + TILE / 2 + bob;
  if (u.lunge > 0) { const k = Math.sin((0.3 - u.lunge) / 0.3 * Math.PI) * 14; cx += u.lx * k; cy += u.ly * k; }
  const boss = u.cls === 'boss', R = boss ? 29 : 24;
  // ground shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + R + 4, R * 0.95, 7, 0, 0, Math.PI * 2); ctx.fill();
  const acted = u.team === 'player' && u.acted && state.phase === 'player';
  ctx.beginPath(); ctx.arc(cx, cy, R + 4, 0, Math.PI * 2);
  ctx.fillStyle = u.team === 'player' ? '#1565c0' : '#b71c1c'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = u.team === 'player' ? '#90caf9' : '#ffcdd2'; ctx.stroke();
  const g = ctx.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, R);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, c.color); g.addColorStop(1, c.color);
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = acted ? '#8d8d8d' : g; ctx.fill();
  if (u.flash > 0) { ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.85, u.flash * 2) + ')'; ctx.fill(); }
  classSilhouette(ctx, u.cls, cx, cy - 3, boss ? 15 : 12.5, acted ? '#555' : 'rgba(20,16,10,0.88)');
  outlined(ctx, c.glyph, cx + R - 4, cy + R - 5, 17, '#ffffff');
  if (state.selected === u) {
    ctx.beginPath(); ctx.arc(cx, cy, R + 9 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
    ctx.lineWidth = 4; ctx.strokeStyle = '#ffeb3b'; ctx.stroke();
  }
  if (u.stunned) outlined(ctx, 'STUN', cx, cy - R - 16, 14, '#80d8ff');
  if (acted) outlined(ctx, 'DONE', cx, cy - R - 15, 13, '#cfd8dc');
  // HP bar with number
  const bw = boss ? 62 : 54, bx = cx - bw / 2, by = cy + R + 7;
  ctx.fillStyle = 'rgba(10,6,3,0.85)'; rr(ctx, bx - 2, by - 2, bw + 4, 15, 4); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#43d17c' : frac > 0.25 ? '#ffb300' : '#e53935';
  if (frac > 0) { rr(ctx, bx, by, bw * frac, 11, 3); ctx.fill(); }
  text(ctx, u.hp + '/' + u.maxHp, cx, by + 6, 11, '#ffffff', 'center', 900);
}

function drawHighlights(ctx) {
  const u = state.selected;
  if (!u || state.phase !== 'player' || state.screen !== 'battle') return;
  const tileRect = (x, y, fill, stroke, lw = 3) => {
    ctx.fillStyle = fill; ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(BX + x * TILE + 3, BY + y * TILE + 3, TILE - 6, TILE - 6); }
  };
  if (state.mode === 'ability') {
    if (u.cls === 'mage') {
      for (const [x, y] of attackTiles(u)) tileRect(x, y, 'rgba(179,136,255,0.30)', 'rgba(179,136,255,0.8)', 2);
      const h = state.hover;
      if (h && Math.abs(h.x - u.x) + Math.abs(h.y - u.y) <= rangeOf(u))
        for (let y = h.y - 1; y <= h.y + 1; y++) for (let x = h.x - 1; x <= h.x + 1; x++)
          if (x >= 0 && y >= 0 && x < COLS && y < ROWS) tileRect(x, y, 'rgba(255,87,34,0.55)', '#ffccbc', 3);
    } else if (u.cls === 'archer') {
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]])
        for (let i = 1; i <= 6; i++) {
          const x = u.x + dx * i, y = u.y + dy * i;
          if (x < 0 || y < 0 || x >= COLS || y >= ROWS) break;
          tileRect(x, y, 'rgba(105,240,174,0.40)', '#b9f6ca', 2);
        }
    } else {
      const wantTeam = u.cls === 'healer' ? 'player' : 'enemy';
      for (const t of living(wantTeam))
        if (Math.abs(t.x - u.x) + Math.abs(t.y - u.y) <= rangeOf(u))
          tileRect(t.x, t.y, u.cls === 'healer' ? 'rgba(105,240,174,0.55)' : 'rgba(255,64,64,0.55)', '#ffffff', 4);
    }
    return;
  }
  if (!u.moved && !u.acted) {
    for (const key of reachable(u).keys()) {
      const [x, y] = key.split(',').map(Number);
      tileRect(x, y, 'rgba(41,182,246,0.42)', 'rgba(179,229,252,0.9)', 2);
      ctx.fillStyle = '#e1f5fe';
      ctx.beginPath(); ctx.arc(BX + x * TILE + TILE / 2, BY + y * TILE + TILE / 2, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (!u.acted) {
    for (const t of living('enemy')) {
      if (Math.abs(t.x - u.x) + Math.abs(t.y - u.y) <= rangeOf(u)) {
        tileRect(t.x, t.y, 'rgba(255,40,40,0.45)', '#ffeb3b', 4);
        const cx = BX + t.x * TILE + TILE / 2, cy = BY + t.y * TILE + TILE / 2;
        ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, 30 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
        outlined(ctx, 'ATK ' + CLASSES[u.cls].atk, cx, BY + t.y * TILE - 8, 15, '#ffeb3b');
      }
    }
  }
}

function button(ctx, id, x, y, w, h, label, fill, sub, disabled) {
  BUTTONS.push({ id, x, y, w, h, disabled: !!disabled });
  const hov = state.mouse && state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.fillStyle = disabled ? '#4a423c' : fill;
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.lineWidth = hov && !disabled ? 4 : 2;
  ctx.strokeStyle = hov && !disabled ? '#ffffff' : 'rgba(255,255,255,0.45)';
  rr(ctx, x, y, w, h, 12); ctx.stroke();
  outlined(ctx, label, x + w / 2, y + h / 2 - (sub ? 11 : 0), sub ? 24 : 26, disabled ? '#9e968e' : '#ffffff');
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 17, 15, disabled ? '#8d857d' : '#fff8e1', 'center', 700);
}

function drawTopBar(ctx) {
  ctx.fillStyle = '#241207'; ctx.fillRect(0, 0, W, 70);
  ctx.fillStyle = '#ff6d00'; ctx.fillRect(0, 68, W, 3);
  outlined(ctx, 'EMBER GRID', 14, 24, 23, '#ffb74d', 'left');
  text(ctx, 'TURN ORDER', 16, 52, 13, '#ffccbc', 'left', 800);
  // turn-order chips, fastest first; acted heroes dim, selected ringed
  const order = turnOrder();
  let cx = 168;
  for (const u of order) {
    const c = CLASSES[u.cls], dim = u.team === 'player' && u.acted && state.phase === 'player';
    ctx.beginPath(); ctx.arc(cx + 19, 30, 19, 0, Math.PI * 2);
    ctx.fillStyle = dim ? '#555' : c.color; ctx.fill();
    ctx.lineWidth = state.selected === u ? 4 : 2.5;
    ctx.strokeStyle = state.selected === u ? '#ffeb3b' : u.team === 'player' ? '#90caf9' : '#ffcdd2'; ctx.stroke();
    outlined(ctx, c.glyph, cx + 19, 31, 19, '#ffffff');
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(cx + 2, 52, 34, 6);
    ctx.fillStyle = '#43d17c'; ctx.fillRect(cx + 2, 52, 34 * Math.max(0, u.hp / u.maxHp), 6);
    cx += 41;
  }
  const phaseText = state.screen !== 'battle' ? '' : state.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN';
  outlined(ctx, phaseText, 1035, 24, 24, state.phase === 'player' ? '#69f0ae' : '#ff8a65');
  outlined(ctx, 'ROUND ' + state.round, 1035, 52, 18, '#ffffff');
  const lava = lavaInRounds();
  ctx.fillStyle = lava <= 1 ? '#b71c1c' : '#4e2600';
  rr(ctx, 1128, 8, 140, 54, 10); ctx.fill();
  ctx.strokeStyle = '#ff6d00'; ctx.lineWidth = 2; rr(ctx, 1128, 8, 140, 54, 10); ctx.stroke();
  outlined(ctx, 'LAVA RISES', 1198, 24, 16, '#ffccbc');
  outlined(ctx, lava <= 0 ? 'NOW!' : 'in ' + lava + (lava === 1 ? ' round' : ' rounds'), 1198, 47, 19, '#ffeb3b');
}

function drawPanel(ctx) {
  const x = PANEL_X, w = W - PANEL_X - 12;
  ctx.fillStyle = '#2a1608'; rr(ctx, x, 78, w, 528, 14); ctx.fill();
  ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 2; rr(ctx, x, 78, w, 528, 14); ctx.stroke();
  const m = MISSIONS[state.mission];
  outlined(ctx, m.title.toUpperCase(), x + w / 2, 102, 21, '#ffd54f');
  text(ctx, 'OBJECTIVE: ' + m.objective, x + w / 2, 128, 16, '#ffffff', 'center', 800);
  text(ctx, 'Enemies left: ' + living('enemy').length + '   Heroes standing: ' + living('player').length + '/4',
       x + w / 2, 150, 15, '#ffccbc', 'center', 700);

  const u = state.selected || (state.hover && unitAt(state.hover.x, state.hover.y));
  let y = 168;
  if (u) {
    const c = CLASSES[u.cls];
    ctx.fillStyle = u.team === 'player' ? '#123a5c' : '#5c1414'; rr(ctx, x + 12, y, w - 24, 118, 12); ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 3; rr(ctx, x + 12, y, w - 24, 118, 12); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 52, y + 44, 30, 0, Math.PI * 2); ctx.fillStyle = c.color; ctx.fill();
    classSilhouette(ctx, u.cls, x + 52, y + 41, 16, 'rgba(20,16,10,0.9)');
    outlined(ctx, c.name.toUpperCase(), x + 96, y + 30, 26, '#ffffff', 'left');
    text(ctx, (u.team === 'player' ? 'HERO' : 'ENEMY') + ' on ' + terrainAt(u.x, u.y).name +
         (terrainAt(u.x, u.y).def ? ' (cover -' + terrainAt(u.x, u.y).def + ' dmg)' : '') +
         (state.grid[u.y][u.x] === 'H' && c.rng > 1 ? ' (+1 range!)' : ''),
         x + 96, y + 58, 15, '#ffe0b2', 'left', 700);
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; rr(ctx, x + 96, y + 70, w - 132, 18, 5); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#43d17c' : frac > 0.25 ? '#ffb300' : '#e53935';
    if (frac > 0) { rr(ctx, x + 96, y + 70, (w - 132) * frac, 18, 5); ctx.fill(); }
    text(ctx, 'HP ' + u.hp + ' / ' + u.maxHp, x + 96 + (w - 132) / 2, y + 80, 14, '#ffffff', 'center', 900);
    const stats = [['MOV', c.mov], ['RNG', rangeOf(u)], ['ATK', c.atk], ['SPD', c.spd]];
    stats.forEach(([k, v], i) => {
      const sx = x + 24 + i * ((w - 48) / 4);
      text(ctx, k, sx + 34, y + 102, 13, '#ffccbc', 'center', 800);
      outlined(ctx, String(v), sx + 66, y + 102, 20, '#ffffff');
    });
    y += 130;
  } else {
    text(ctx, 'Click a blue hero to command it.', x + w / 2, y + 40, 18, '#ffe0b2', 'center', 700);
    y += 130;
  }

  const sel = state.selected;
  const canAct = sel && state.phase === 'player' && state.screen === 'battle' && !sel.acted;
  const abilityReady = canAct && sel.cd === 0 && CLASSES[sel.cls].ability;
  button(ctx, 'ability', x + 12, y, (w - 36) / 2, 62,
         sel && CLASSES[sel.cls].ability ? CLASSES[sel.cls].ability.toUpperCase() : 'ABILITY',
         state.mode === 'ability' ? '#7b1fa2' : '#6a1b9a',
         !sel ? 'select a hero' : sel.cd > 0 ? 'cooldown ' + sel.cd + ' rounds' : CLASSES[sel.cls].abilityText,
         !abilityReady);
  button(ctx, 'wait', x + 24 + (w - 36) / 2, y, (w - 36) / 2, 62, 'WAIT', '#546e7a',
         'end this hero (W)', !canAct);
  y += 74;
  button(ctx, 'endturn', x + 12, y, w - 24, 64, 'END TURN  >>', '#2e7d32',
         'Space - enemies move next', state.phase !== 'player' || state.screen !== 'battle');
  y += 78;
  // terrain legend
  text(ctx, 'FOREST cover-3  HILL rng+1  WATER slow  ROCK blocks  LAVA burns', x + w / 2, y, 12.5, '#ffccbc', 'center', 800);
  y += 22;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 12, y, w - 24, 606 - y, 10); ctx.fill();
  state.log.slice(-5).forEach((line, i) => text(ctx, line, x + 22, y + 16 + i * 21, 14.5, i === state.log.length - 1 ? '#ffffff' : '#d7ccc8', 'left', 600));
}

function drawEffects(ctx) {
  for (const e of state.effects) {
    const k = e.t / e.dur;
    if (e.kind === 'text') {
      const px = BX + e.x * TILE + TILE / 2, py = BY + e.y * TILE + 6 - k * 44;
      ctx.globalAlpha = 1 - k * k;
      outlined(ctx, e.text, px, py, e.big ? 34 : 24, e.color);
      ctx.globalAlpha = 1;
    } else if (e.kind === 'shot') {
      const x = BX + (e.x + (e.tx - e.x) * k) * TILE + TILE / 2;
      const y = BY + (e.y + (e.ty - e.y) * k) * TILE + TILE / 2 - Math.sin(k * Math.PI) * 26;
      ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = e.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (e.tx - e.x) * 9, y - (e.ty - e.y) * 9 + 6); ctx.stroke();
    } else if (e.kind === 'spark') {
      const px = BX + e.x * TILE + TILE / 2 + e.vx * e.t * TILE * 0.55;
      const py = BY + e.y * TILE + TILE / 2 + e.vy * e.t * TILE * 0.55 + e.t * e.t * 60;
      ctx.globalAlpha = 1 - k; ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(px, py, 4.5 * (1 - k) + 1, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (e.kind === 'blast') {
      const px = BX + e.x * TILE + TILE / 2, py = BY + e.y * TILE + TILE / 2;
      const r = 20 + k * TILE * 1.55;
      const g = ctx.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, 'rgba(255,255,220,' + (0.95 * (1 - k)) + ')');
      g.addColorStop(0.5, 'rgba(255,140,0,' + (0.8 * (1 - k)) + ')');
      g.addColorStop(1, 'rgba(200,40,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawBanner(ctx) {
  const b = state.banner;
  if (!b) return;
  const k = b.t / b.dur;
  const alpha = b.dur > 10 ? 1 : k < 0.12 ? k / 0.12 : k > 0.8 ? (1 - k) / 0.2 : 1;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(24,8,2,0.82)';
  rr(ctx, W / 2 - 370, 90, 740, 106, 18); ctx.fill();
  ctx.strokeStyle = b.color; ctx.lineWidth = 4; rr(ctx, W / 2 - 370, 90, 740, 106, 18); ctx.stroke();
  outlined(ctx, b.text, W / 2, 128, 46, b.color);
  text(ctx, b.sub, W / 2, 168, 21, '#ffffff', 'center', 700);
  ctx.globalAlpha = 1;
}

function overlayPanel(ctx, title, titleColor, lines, btnId, btnLabel, btnSub) {
  ctx.fillStyle = 'rgba(16,6,2,0.84)'; ctx.fillRect(0, 70, W, H - 70);
  ctx.fillStyle = '#2a1608'; rr(ctx, W / 2 - 430, 128, 860, 470, 22); ctx.fill();
  ctx.strokeStyle = '#ff6d00'; ctx.lineWidth = 4; rr(ctx, W / 2 - 430, 128, 860, 470, 22); ctx.stroke();
  outlined(ctx, title, W / 2, 196, 76, titleColor);
  lines.forEach((line, i) => text(ctx, line, W / 2, 258 + i * 34, 22, '#ffe0b2', 'center', 700));
  button(ctx, btnId, W / 2 - 220, 258 + lines.length * 34 + 18, 440, 76, btnLabel, '#e65100', btnSub, false);
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(16,6,2,0.74)'; ctx.fillRect(0, 70, W, H - 70);
  ctx.fillStyle = 'rgba(38,18,6,0.94)'; rr(ctx, 120, 92, W - 240, 548, 24); ctx.fill();
  ctx.strokeStyle = '#ff6d00'; ctx.lineWidth = 4; rr(ctx, 120, 92, W - 240, 548, 24); ctx.stroke();
  outlined(ctx, 'EMBER GRID', W / 2, 168, 104, '#ffb74d');
  outlined(ctx, 'TURN-BASED TACTICS WHERE THE LAVA RISES', W / 2, 232, 30, '#ffccbc');
  text(ctx, 'Command 4 heroes against the Emberlord. Every 2 rounds the lava floods another row,',
       W / 2, 276, 22, '#ffffff', 'center', 700);
  text(ctx, 'shrinking the arena. Use forest cover, hill range and abilities - or burn.',
       W / 2, 306, 22, '#ffffff', 'center', 700);
  const heroes = ['knight', 'archer', 'mage', 'healer'];
  heroes.forEach((cls, i) => {
    const c = CLASSES[cls], x = W / 2 - 396 + i * 204;
    ctx.fillStyle = 'rgba(42,22,8,0.95)'; rr(ctx, x, 336, 188, 128, 14); ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 3; rr(ctx, x, 336, 188, 128, 14); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 94, 376, 27, 0, Math.PI * 2); ctx.fillStyle = c.color; ctx.fill();
    classSilhouette(ctx, cls, x + 94, 373, 14, 'rgba(20,16,10,0.9)');
    outlined(ctx, c.name.toUpperCase(), x + 94, 420, 21, '#ffffff');
    text(ctx, c.ability, x + 94, 446, 15, '#ffd54f', 'center', 800);
  });
  button(ctx, 'start', W / 2 - 230, 492, 460, 80, 'START BATTLE', '#e65100', '3 missions - Enter', false);
  text(ctx, 'Click hero, click blue tile to move, click red enemy to attack. Tab cycle, Space end turn, A ability, Esc cancel.',
       W / 2, 606, 18, '#ffccbc', 'center', 700);
}

export function draw(ctx, dt) {
  time += dt;
  BUTTONS.length = 0;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2b1407'); bg.addColorStop(1, '#170a04');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  // lava glow behind the board grows as rows flood
  ctx.fillStyle = 'rgba(255,80,0,' + (0.10 + state.lavaRows * 0.05) + ')';
  rr(ctx, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); ctx.fill();

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, x, y);
  drawHighlights(ctx);
  // cursor + hover
  if (state.screen === 'battle') {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(BX + state.cursor.x * TILE + 2, BY + state.cursor.y * TILE + 2, TILE - 4, TILE - 4);
    if (state.hover) {
      ctx.strokeStyle = 'rgba(255,235,59,0.9)'; ctx.lineWidth = 2;
      ctx.strokeRect(BX + state.hover.x * TILE + 5, BY + state.hover.y * TILE + 5, TILE - 10, TILE - 10);
    }
  }
  const sorted = [...state.units].filter(u => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u);
  drawEffects(ctx);
  ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 3;
  ctx.strokeRect(BX - 2, BY - 2, COLS * TILE + 4, ROWS * TILE + 4);

  drawTopBar(ctx);
  drawPanel(ctx);

  // hint strip under the board
  ctx.fillStyle = '#241207'; rr(ctx, BX, 616, COLS * TILE, 92, 12); ctx.fill();
  ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 2; rr(ctx, BX, 616, COLS * TILE, 92, 12); ctx.stroke();
  const hint = state.screen !== 'battle' ? 'EMBER GRID - 3 missions, 4 heroes, one rising lava flood.'
    : state.phase === 'enemy' ? 'Enemy phase - watch their moves. Stunned enemies skip.'
    : state.mode === 'ability' ? 'ABILITY: click a highlighted target. Esc cancels.'
    : state.selected ? CLASSES[state.selected.cls].name + ' selected: blue = move, red = attack, purple = ' +
        CLASSES[state.selected.cls].ability + '.'
    : 'All heroes acted - press END TURN (Space).';
  text(ctx, hint, BX + 18, 642, 19, '#ffe0b2', 'left', 700);
  text(ctx, 'Click hero / tile / enemy   Tab: next   Arrows+Enter: cursor   A: ability   W: wait   Space: end turn',
       BX + 18, 678, 16, '#ffab91', 'left', 700);
  text(ctx, 'Kills ' + state.stats.kills + '   Damage dealt ' + state.stats.damage + '   Healing ' + state.stats.healed,
       PANEL_X + 12, 642, 17, '#ffccbc', 'left', 800);
  text(ctx, 'Mission ' + (state.mission + 1) + ' of 3', PANEL_X + 12, 678, 17, '#ffccbc', 'left', 800);

  if (state.screen === 'title') drawTitle(ctx);
  else if (state.screen === 'victory') overlayPanel(ctx, 'VICTORY!', '#69f0ae',
    [MISSIONS[state.mission].title + ' cleared in ' + state.round + ' rounds.',
     'Heroes standing: ' + living('player').length + '/4    Kills: ' + state.stats.kills,
     'The lava keeps rising. Next mission is harder.'],
    'next', 'NEXT MISSION >>', 'Enter');
  else if (state.screen === 'defeat') overlayPanel(ctx, 'DEFEAT', '#ff5252',
    ['Your squad fell on ' + MISSIONS[state.mission].title + ' in round ' + state.round + '.',
     'Tip: forest cover cuts damage, hills extend range,',
     'and low ground floods first. Keep moving up.'],
    'retry', 'RETRY MISSION', 'Enter');
  else if (state.screen === 'campaign') overlayPanel(ctx, 'CAMPAIGN WON!', '#ffd54f',
    ['The EMBERLORD is defeated and the grid cools at last.',
     'Total kills: ' + state.stats.kills + '    Damage dealt: ' + state.stats.damage + '    Healing: ' + state.stats.healed,
     'Thanks for playing EMBER GRID.'],
    'again', 'PLAY AGAIN', 'Enter');

  drawBanner(ctx);
}
