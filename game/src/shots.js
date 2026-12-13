// Deterministic screenshot states (?shot=title|battle|lava|victory) so the
// dossier screenshots show real gameplay moments: title over the live board,
// mid-battle move/attack highlights, the lava rising under a Fireball aim,
// and the campaign victory after the boss falls.
import { state, startMission, startCampaign, selectUnit, banner, burst } from './world.js';

function place(cls, x, y, hp) {
  const u = state.units.find(u => u.cls === cls && !u.dead);
  if (u) { u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp; }
  return u;
}
function freezeBanner(text, sub, color) {
  banner(text, sub, color);
  state.banner.t = 0.6; state.banner.dur = 999;   // hold for the screenshot
}

export function applyShot(name) {
  if (name === 'title') {
    startCampaign();
    state.screen = 'title'; state.banner = null;
    place('knight', 3, 3); place('archer', 2, 2); place('mage', 2, 5); place('healer', 3, 4);
    selectUnit(state.units[0]);
  } else if (name === 'battle') {
    startMission(0);
    state.round = 2; state.banner = null;
    place('knight', 6, 3, 29); place('archer', 4, 2, 22); place('mage', 3, 5, 16); place('healer', 4, 4, 24);
    place('brute', 7, 3, 19); place('stinger', 8, 1, 18); place('hexer', 9, 4, 20);
    const secondBrute = state.units.filter(u => u.cls === 'brute')[1];
    if (secondBrute) { secondBrute.x = 8; secondBrute.y = 5; secondBrute.px = 8; secondBrute.py = 5; secondBrute.hp = 28; }
    const secondStinger = state.units.filter(u => u.cls === 'stinger')[1];
    if (secondStinger) { secondStinger.x = 9; secondStinger.y = 6; secondStinger.px = 9; secondStinger.py = 6; }
    state.units.find(u => u.cls === 'healer').acted = true;
    selectUnit(state.units.find(u => u.cls === 'archer'));   // blue move tiles + red ATK target
    state.effects.push({ kind: 'text', x: 7, y: 3, text: 'CRIT -14', color: '#ffeb3b', big: true, t: 0.25, dur: 999 });
    state.effects.push({ kind: 'text', x: 6, y: 2.3, text: '+9 HP', color: '#69f0ae', big: false, t: 0.25, dur: 999 });
    burst(7, 3, '#ff8a65', 14);
    state.effects.forEach(e => { if (e.kind === 'spark') e.dur = 999; });
    state.log = ['Knight hits Brute for 14 (CRIT).', 'Healer mends Knight for 9.', 'Archer: blue = move, red = attack.'];
  } else if (name === 'lava') {
    startMission(2);
    state.round = 5; state.lavaRows = 2;
    for (const y of [7, 6]) for (let x = 0; x < 12; x++) state.grid[y][x] = 'L';
    place('knight', 5, 3, 27); place('archer', 4, 2, 18); place('mage', 6, 4, 20); place('healer', 4, 4, 21);
    place('boss', 9, 3, 38);
    const brutes = state.units.filter(u => u.cls === 'brute');
    brutes[0].x = 8; brutes[0].y = 2; brutes[0].px = 8; brutes[0].py = 2; brutes[0].hp = 22;
    brutes[1].x = 8; brutes[1].y = 4; brutes[1].px = 8; brutes[1].py = 4; brutes[1].hp = 17;
    const hexers = state.units.filter(u => u.cls === 'hexer');
    hexers[0].x = 10; hexers[0].y = 1; hexers[0].px = 10; hexers[0].py = 1;
    hexers[1].x = 10; hexers[1].y = 5; hexers[1].px = 10; hexers[1].py = 5; hexers[1].hp = 12;
    place('stinger', 7, 5, 9);
    const mage = selectUnit(state.units.find(u => u.cls === 'mage')) || state.selected;
    state.mode = 'ability';
    state.hover = { x: 8, y: 3 };   // Fireball 3x3 preview over boss + brutes
    state.cursor = { x: 8, y: 3 };
    freezeBanner('THE LAVA RISES!', 'Row 7 is flooded - get to high ground!', '#ff6d00');
    state.log = ['LAVA floods row 7!', 'Mage aims Fireball (3x3 blast).', 'Boss EMBERLORD: 38/54 HP.'];
  } else if (name === 'victory') {
    startMission(2);
    state.round = 6; state.banner = null;
    place('knight', 8, 3, 19); place('archer', 6, 2, 14); place('mage', 6, 5, 11); place('healer', 7, 4, 22);
    for (const u of state.units) if (u.team === 'enemy') { u.dead = true; u.hp = 0; }
    state.stats = { kills: 17, damage: 412, healed: 96 };
    state.phase = 'over'; state.screen = 'campaign'; state.selected = null;
    burst(9, 3, '#ffd54f', 26); burst(8, 4, '#ff6d00', 20);
    state.effects.forEach(e => { e.dur = 999; });
    state.log = ['EMBERLORD is down!', 'The grid cools at last.'];
  }
}
