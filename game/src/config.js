// TILTWARD — static configuration: board geometry, unit classes, terrain, missions.
// The twist: at the end of every round the whole board TILTS and every unit
// slides one tile in the tilt direction. Forest anchors a unit in place.

export const W = 1280;
export const H = 720;
export const COLS = 9;
export const ROWS = 6;
export const BOARD = { x: 24, y: 118, tw: 100, th: 88 };
export const PANEL = { x: 948, y: 118, w: 308, h: 528 };

export const BTN = {
  start:   { x: 440, y: 576, w: 400, h: 84 },
  ability: { x: 964, y: 470, w: 276, h: 56 },
  end:     { x: 964, y: 538, w: 276, h: 84 },
  next:    { x: 440, y: 500, w: 400, h: 80 },
};

export const TILTS = [
  { name: 'EAST',  dx: 1,  dy: 0,  arrow: '▶▶▶' },
  { name: 'SOUTH', dx: 0,  dy: 1,  arrow: '▼▼▼' },
  { name: 'WEST',  dx: -1, dy: 0,  arrow: '◀◀◀' },
  { name: 'NORTH', dx: 0,  dy: -1, arrow: '▲▲▲' },
];

// Terrain codes in mission maps: . plain, F forest, R rock, L lava, S shrine.
export const TERRAIN = {
  '.': { name: 'Plain',  desc: 'Open ground.' },
  F: { name: 'Forest', desc: 'Cover: attackers hit only 60%. ANCHOR: never slides when the board tilts.' },
  R: { name: 'Rock',   desc: 'Solid. Blocks movement and sliding.' },
  L: { name: 'Lava',   desc: 'Burns for 3 HP at the start of a round. Do not get tilted into it.' },
  S: { name: 'Shrine', desc: 'Heals 4 HP at the start of a round.' },
};

export const CLASSES = {
  knight: { name: 'Lantern Knight', side: 'hero', hp: 18, move: 3, range: 1, dmg: 7,
            color: '#2f7fe0', dark: '#174a8a', icon: '⚔',
            ability: 'SHIELD SLAM', abilityDesc: 'Hit for 5 and shove the enemy 1 tile. Shove into lava or rock for +3.' },
  archer: { name: 'Kite Archer', side: 'hero', hp: 12, move: 3, range: 3, dmg: 5,
            color: '#27b364', dark: '#13663a', icon: '➶',
            ability: 'PIERCING SHOT', abilityDesc: 'Shoot through the target: every enemy in that row segment takes 4.' },
  mage:   { name: 'Comet Mage', side: 'hero', hp: 11, move: 2, range: 2, dmg: 6,
            color: '#9b4de0', dark: '#5b2790', icon: '★',
            ability: 'COMET', abilityDesc: 'Call a comet on a 3x3 area: 5 damage to every enemy inside.' },
  brute:  { name: 'Rust Brute', side: 'enemy', hp: 14, move: 2, range: 1, dmg: 5,
            color: '#e04a3a', dark: '#8a2418', icon: '◆' },
  spitter:{ name: 'Acid Spitter', side: 'enemy', hp: 9, move: 2, range: 2, dmg: 4,
            color: '#f08a1d', dark: '#9a5510', icon: '●' },
  wraith: { name: 'Gloom Wraith', side: 'enemy', hp: 10, move: 4, range: 1, dmg: 4,
            color: '#4a3a6e', dark: '#241a3d', icon: '☾' },
  boss:   { name: 'MAGMA MAW', side: 'enemy', hp: 32, move: 2, range: 1, dmg: 8,
            color: '#ff5a1d', dark: '#8a2400', icon: '♛', boss: true },
};

export const MISSIONS = [
  {
    title: 'MISSION 1 · TILTING MEADOW',
    objective: 'Defeat every enemy!',
    map: [
      '..F...F..',
      '.R..L..R.',
      '....L....',
      '.F..L..F.',
      '....S....',
      '..F...F..',
    ],
    heroes: [['knight', 1, 2], ['archer', 0, 4], ['mage', 1, 4]],
    enemies: [['brute', 7, 2], ['spitter', 8, 1], ['wraith', 6, 4], ['brute', 7, 5]],
  },
  {
    title: 'MISSION 2 · THE MAGMA MAW',
    objective: 'Slay the MAGMA MAW!',
    map: [
      '.F..L..F.',
      '....L....',
      '.R..L..R.',
      '....L....',
      '.F..S..F.',
      '....L....',
    ],
    heroes: [['knight', 1, 2], ['archer', 0, 1], ['mage', 1, 4]],
    enemies: [['boss', 7, 2], ['spitter', 8, 4], ['wraith', 6, 0], ['brute', 6, 5]],
  },
];

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tileCenter = (x, y) => ({
  x: BOARD.x + x * BOARD.tw + BOARD.tw / 2,
  y: BOARD.y + y * BOARD.th + BOARD.th / 2,
});
