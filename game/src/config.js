// EMBER GRID data: board geometry, unit classes, terrain, and the three missions.
// Terrain legend in map strings: . plain  F forest(cover)  H hill(range+1)  ~ water(slow)  # rock(blocked)

export const W = 1280, H = 720;
export const COLS = 12, ROWS = 8, TILE = 66;
export const BX = 16, BY = 78;                 // board top-left
export const PANEL_X = 824;                    // right HUD panel

export const CLASSES = {
  knight: { name: 'Knight', glyph: 'K', hp: 36, mov: 4, rng: 1, atk: 11, spd: 5, color: '#3fa9f5',
            ability: 'Shield Bash', abilityText: 'Hit + STUN (skip next turn)', cd: 3 },
  archer: { name: 'Archer', glyph: 'A', hp: 22, mov: 4, rng: 3, atk: 9,  spd: 8, color: '#39d98a',
            ability: 'Piercing Shot', abilityText: 'Arrow pierces a whole line', cd: 3 },
  mage:   { name: 'Mage',   glyph: 'M', hp: 20, mov: 3, rng: 2, atk: 12, spd: 6, color: '#b388ff',
            ability: 'Fireball', abilityText: 'Blast a 3x3 area', cd: 3 },
  healer: { name: 'Healer', glyph: 'H', hp: 24, mov: 4, rng: 2, atk: 6,  spd: 7, color: '#ffd54f',
            ability: 'Mend', abilityText: 'Heal an ally for 14 HP', cd: 2 },
  brute:  { name: 'Brute',  glyph: 'B', hp: 28, mov: 3, rng: 1, atk: 9, spd: 3, color: '#ef5350' },
  stinger:{ name: 'Stinger',glyph: 'S', hp: 18, mov: 5, rng: 1, atk: 7,  spd: 9, color: '#ff7043' },
  hexer:  { name: 'Hexer',  glyph: 'X', hp: 20, mov: 3, rng: 3, atk: 8,  spd: 6, color: '#ec407a' },
  boss:   { name: 'EMBERLORD', glyph: 'E', hp: 54, mov: 3, rng: 2, atk: 13, spd: 4, color: '#d32f2f' },
};

export const TERRAIN = {
  '.': { name: 'Plain',  cost: 1, def: 0, fill: '#7a9a4e', edge: '#68853f' },
  'F': { name: 'Forest', cost: 1, def: 3, fill: '#2e6b34', edge: '#24562a' },
  'H': { name: 'Hill',   cost: 1, def: 1, fill: '#b0894f', edge: '#96743f' },
  '~': { name: 'Water',  cost: 2, def: 0, fill: '#2b7fb8', edge: '#226a99' },
  '#': { name: 'Rock',   cost: 99, def: 0, fill: '#5d5d66', edge: '#494951' },
  'L': { name: 'LAVA',   cost: 99, def: 0, fill: '#e64a00', edge: '#bf360c' },
};

// Heroes always enter from the left; enemies hold the right. Lava eats the board
// from the bottom row up every second round, so camping low ground is death.
export const MISSIONS = [
  {
    title: 'Mission 1 - Ashen Ford',
    objective: 'Defeat all enemies',
    map: [
      '....F...#...',
      '..F....F....',
      '.....~...F..',
      '.H...~..H...',
      '.....~......',
      '..F....F.#..',
      '.....H......',
      '....F....F..',
    ],
    heroes: [['knight',1,3],['archer',0,2],['mage',0,5],['healer',1,4]],
    enemies: [['brute',9,3],['stinger',10,1],['stinger',10,6],['hexer',11,4],['brute',8,5]],
  },
  {
    title: 'Mission 2 - Cinderwood',
    objective: 'Defeat all enemies - mind the lava',
    map: [
      '.F..F...F...',
      '....#..F..F.',
      '..F....~~...',
      '.H..F..~~.H.',
      '....F.......',
      '..#....F..#.',
      '.F..H....F..',
      '....F..F....',
    ],
    heroes: [['knight',1,3],['archer',0,2],['mage',0,5],['healer',1,4]],
    enemies: [['brute',9,2],['brute',9,5],['stinger',10,0],['stinger',10,7],['hexer',11,3],['hexer',11,5]],
  },
  {
    title: 'Mission 3 - Throne of Embers',
    objective: 'Slay the EMBERLORD and his guard',
    map: [
      '....#....#..',
      '..F.....F...',
      '.....HH.....',
      '.H...HH...H.',
      '.....HH.....',
      '..F......F..',
      '....#....#..',
      '......~~....',
    ],
    heroes: [['knight',1,3],['archer',0,2],['mage',0,5],['healer',1,4]],
    enemies: [['boss',10,3],['brute',9,2],['brute',9,5],['hexer',11,1],['hexer',11,6],['stinger',8,4]],
  },
];

export const LAVA_EVERY = 2;      // rounds between lava advances
export const LAVA_DAMAGE = 7;     // HP per round standing in lava
export const HEAL_AMOUNT = 14;
