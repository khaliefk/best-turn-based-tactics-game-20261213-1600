# EMBER GRID

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/khaliefk/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/khaliefk/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)

Turn-based tactics where the arena itself is on a timer. You command four heroes
(Knight, Archer, Mage, Healer) against the Emberlord's guard across three
missions. The twist: **every two rounds the lava rises** and floods another row
of the 12x8 grid, shrinking the battlefield from the bottom up. Low ground is
death. Forest gives cover, hills extend range, water slows movement, and every
hero has a cooldown ability: Shield Bash (stun), Piercing Shot (whole line),
Fireball (3x3 blast, friendly fire included), Mend (heal).

## Play

Open `game/index.html` in a desktop browser, or serve it:

```
node serve.ts          # http://localhost:8080
```

No build step, no network requests, no assets. All art is canvas shapes and all
sound is WebAudio synth.

## Controls

- Mouse: click a hero, click a blue tile to move, click a red enemy to attack
- Tab: cycle heroes · Arrows + Enter: cursor play · A: ability · W: wait
- Space: end turn · Esc: cancel ability targeting

Defenders counterattack at half strength, crits hit for 1.6x, stunned units
skip a turn, and the boss erupts in a 3x3 fire blast. Clear all three missions
to win the campaign.

## Layout

- `game/` static game (index.html + ES modules in `game/src/`)
- `screenshots/` dossier screenshots (`?shot=title|battle|lava|victory`)
- `main.ts` hand-in program: copies game + screenshots to `/output`, writes `dossier.json`
- `vendor/makefun-game.ts` make.fun kit library, unchanged

## License

MIT. See [LICENSE](LICENSE).
