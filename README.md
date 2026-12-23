# Palm Loop Grand Prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/lcs19920516/palm-loop-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/lcs19920516/palm-loop-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

![Palm Loop Grand Prix](screenshots/1-race.jpg)

An original offline kart racer for the desktop browser. Eight karts, three
laps around a sunset coast circuit, item crates, drift boosts, boost pads,
and one sandy shortcut across the eastern hairpin.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

No network, no build step, no dependencies.

## Controls

- **WASD / Arrow keys** — drive
- **Shift** — drift (hold through a corner, release for a mini-boost)
- **Space** — use item
- **P** pause · **R** restart · **M** mute
- Mouse: click START, hold left/right half to steer, click the item slot

## Items

Grab a `?` crate to draw one of four tools, weighted for comebacks —
racers further back draw stronger items more often:

- 🌶 **Turbo Chili** — a burst of boost
- 🫧 **Bubble Shield** — absorbs one hit
- 🛢 **Slick Puddle** — dropped behind you; spins whoever crosses it
- ⭐ **Seeker Star** — homes in on the kart ahead

A hit spins a kart exactly once. Grass is slow, the sandy shortcut is
quicker than it looks, and boost pads reward the brave line.

## Source layout

- `game/src/track.js` — circuit spline, racing line, shortcut, grid
- `game/src/karts.js` — kart physics, drift model, rival AI, standings
- `game/src/items.js` — crates, comeback-weighted draws, item effects
- `game/src/render.js` — circuit, scenery, karts and particles
- `game/src/hud.js` — lap counter, position, standings, minimap, podium
- `game/src/audio.js` — synthesized sound effects (no audio files)
- `game/src/main.js` — race director: countdown, laps, camera, input
- `main.ts` — hand-in program; copies the game out and writes the dossier

MIT licensed.
