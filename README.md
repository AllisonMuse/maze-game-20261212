# EMBERLIGHT — the lantern maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/AllisonMuse/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/AllisonMuse/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A dark stone maze lit only by your lantern. Three depths down, one flame
between you and the dark.

Your lantern burns oil as you walk, so a wrong turn literally costs light —
the circle around you shrinks as the oil falls. Oil flasks hide in dead
ends, rewarding exploration. The minimap fills in as you explore, the teal
exit gate glows through the darkness (its light bleeds in from the screen
edge when it's off-screen), and every run is timed and step-counted, with a
grade at the end.

- **Move:** WASD / arrow keys (smooth, slides along walls)
- **Sprint:** Shift — faster, but burns oil much faster
- **Flare:** Space — a burst of light that costs a chunk of oil
- **Click** a corridor to walk there by the shortest route
- **R** restart depth · **M** mute

## Run it

```
node serve.ts
```

Then open the printed local address. Or serve `game/` with any static file
server. No build step, no dependencies, no network — plain canvas and
procedural WebAudio.

## Layout

- `game/src/maze-generator.js` — seeded recursive-backtracker mazes, braiding, BFS
- `game/src/lantern-lighting.js` — darkness veil, lantern glow, embers
- `game/src/player-movement.js` — movement, wall sliding, click waypoints
- `game/src/oil-and-flasks.js` — the lantern economy
- `game/src/exit-gate.js` — the glowing gate and its edge beacon
- `game/src/minimap.js` / `hud.js` — the filling map and run readout
- `game/src/title-and-win-screens.js`, `sound.js`, `shot-staging.js`, `main.js`
