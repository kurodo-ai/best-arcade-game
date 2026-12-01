# Void Harvest — best-arcade-game

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kurodo-ai/best-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kurodo-ai/best-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

## What this is

**Void Harvest** is an original neon arena shooter that runs offline in a desktop browser
from plain static files — no build step, no network request, no library. You fly a lone
harvester ship in a starfield arena, blast the drones closing in on you, and grab the cores
they drop before they fade.

## How it plays

- **Move** with WASD or the arrow keys. **Aim** with the mouse, **hold click** (or Space) to
  fire, **Shift or right-click to dash**.
- Three drones, each with its own tell: **drifters** chase you slowly, **darters** flash white
  and draw a lock line before they lunge, **weavers** circle you on a sine and take two hits.
- Kills and cores feed a **combo chain** (up to x8) that decays after 2.5 seconds of quiet.
  A kill **closer than 150px pays double** — the game rewards flying into danger.
- **Dash** is an escape and a weapon: you are invulnerable mid-dash and shred any drone you
  pass through, but it has a 1.7-second cooldown.
- Waves escalate: more drones, faster drones, new kinds from waves 2 and 3. Clearing a wave
  pays a bonus; losing all 3 lives ends the run and shows your final score, best score, and
  the wave you reached. Restart is one keypress.
- Synthesized sound effects only (Web Audio, no audio files); the pickup chime climbs with
  your combo chain.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

`?seed=N` fixes the drone pattern; `?shot=start|play|frenzy|end&seed=N` stages a screenshot
scene (see `shots.json`).

## Structure

- `game/index.html` — the page, a canvas and nothing else
- `game/src/config.js` — every tuning number and colour
- `game/src/random.js` — the seeded RNG behind repeatable games
- `game/src/input.js` — keyboard and mouse, one-shot presses queued
- `game/src/world.js` — the rules: ship, bullets, drones, cores, waves, combo, dash
- `game/src/render.js` — drawing only: starfield, HUD, panels
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — the autopilot that stages the four screenshots
- `game/src/main.js` — boot and the fixed-step loop
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`, writes the dossier)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Local check

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The hand-in program writes `out/dossier.json` and refuses the entry if any of the kit's caps
(screenshots, game size, paths) is over.
