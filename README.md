[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/khaliefk/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/khaliefk/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

# TILTWARD — the board tilts every round

A turn-based tactics game with one twist you can see from across the room:
**at the end of every round the whole board TILTS and every unit — yours and
the enemy's — slides one tile in the direction of the giant arrow.**
Forest anchors a unit in place (and gives cover). Lava burns. Rocks block.
Plan your attack, then plan where the tilt will dump everyone.

## The missions

1. **Tilting Meadow** — defeat the Rust Brutes, the Acid Spitter and the
   Gloom Wraith before the tilt feeds you to the lava river.
2. **The Magma Maw** — slay the boss. Its minions are optional; the tilt is not.

## Your heroes

| Hero | HP | Move | Range | DMG | Ability [Q] |
|---|---|---|---|---|---|
| ⚔ Lantern Knight | 18 | 3 | 1 | 7 | **Shield Slam** — 5 DMG and shove the enemy 1 tile; shove into lava/rock for +3 |
| ➶ Kite Archer | 12 | 3 | 3 | 5 | **Piercing Shot** — 4 DMG to every enemy in a straight line |
| ★ Comet Mage | 11 | 2 | 2 | 6 | **Comet** — 5 DMG to every enemy in a 3×3 blast |

Enemies: Rust Brute (tanky melee), Acid Spitter (ranged), Gloom Wraith
(fast, hard to hit — 80%), and the MAGMA MAW (32 HP, 8 DMG boss).

## How to play

- **Click a hero** — cyan tiles are where it can move, red corner brackets
  mark enemies in attack range with a DMG label (red = a kill).
- **Click a cyan tile** to move, **click a red enemy** to attack. Hovering an
  enemy shows the full preview: `DMG 7 → KILL!`, hit chance, and why it might
  miss (forest cover drops accuracy to 60%).
- **Q / ABILITY button** — aim the hero's special on the pink tiles.
- **E / END TURN** — enemies act, then **the board tilts**: everyone slides
  one tile with the arrow unless anchored in forest. Then a new round starts
  (lava burns for 3, shrines heal 4).
- Each hero moves once and acts once per round. The turn-order bar at the top
  shows every unit, its HP, and who can still act.
- Win by defeating every enemy (mission 2: slay the boss). Lose if all
  heroes fall. Score rewards KOs and fast wins; victory earns up to 3 stars.

## Controls

Mouse for everything, plus keyboard: **Tab** next hero, **Arrows/WASD** move
the cursor, **Enter/Space** confirm tile, **Q** ability, **E** end turn,
**Esc** cancel ability, **R** restart.

## Terrain

- **Forest ⚓** — cover (attackers hit only 60%) and an anchor: never slides.
- **Rock** — solid; blocks movement and sliding (crash into it for +3 via Slam).
- **Lava** — 3 damage at round start. The tilt loves pushing people in.
- **Shrine ✚** — heals 4 at round start.

## Running it

Static files, no build step, no network: serve `game/` with any static
server (`node serve.ts`, then http://localhost:8080) or open
`game/index.html` in desktop Chrome. Sound is synthesized with WebAudio and
stays silent if the browser blocks it.

## Structure

- `game/index.html` — page shell and canvas
- `game/src/config.js` — board geometry, classes, terrain, missions, tilt cycle
- `game/src/state.js` — game state and rules (movement, combat, abilities, tilt, rounds)
- `game/src/ai.js` — enemy planning (targets, positioning, cover/lava awareness)
- `game/src/render.js` — all canvas drawing: board, unit silhouettes, HUD, screens
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — guarded WebAudio sound effects
- `game/src/shots.js` — deterministic screenshot states (`?shot=cover|title|ability|victory`)
- `game/src/main.js` — entry point and game loop
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json`

## License

MIT — see `LICENSE`. All names, art (drawn in code) and sounds are original.
