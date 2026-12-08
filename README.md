# Floodlight Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/perterza139-ui/makefun-soccer-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/perterza139-ui/makefun-soccer-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Floodlight Cup** — an 11-a-side night football match under the floodlights. Orange vs Teal, 90 seconds on the clock, one winner. Built for make.fun's "best soccer game" bounty, $100 in USDC. See the bounty: https://make.fun/bounty/best-soccer-game-20261207-1600

## Play it

Open `game/index.html` in a desktop browser (or serve the repo root and open `game/`). No build step, no libraries, no network requests — plain static files under `game/`.

## How to play

- **Move** — WASD or arrow keys. You control the ringed player nearest the ball; control switches automatically, including to the ball carrier.
- **Pass** — X. An arcing pass to the best-placed teammate, with a guide line.
- **Shoot** — hold SPACE to charge the power bar, release to shoot at the far goal; or click anywhere to shoot at the cursor. Shots rise and grow as they fly.
- **Sprint** — hold SHIFT. It drains the stamina bar under your player and refills when you ease off; an exhausted player is visibly slower.
- **Restart** — R, any time. ENTER kicks off from the title screen.
- A match lasts 90 seconds. Goals trigger a crowd wave, confetti rain, a GOAL banner and a flashing scoreboard, then play restarts from the centre spot. At full time the final score is shown.

## Art direction

A night match under warm floodlights — deliberately not the cold grey-blue flat look and not the watercolour storybook look of earlier games. Striped mowing-pattern grass, warm light beams from four corner towers, chalk lines, corner flags, seated spectator crowds in the stands — rows of little people with heads, shirts and raised arms on goals, hand-drawn grain over the grass. Sunset-orange home kit vs deep-teal away kit so the teams read instantly even on a small screenshot. Round cartoon players with shadows, swinging arms and diving goalkeepers; the ball has a shadow, spin, a speed trail and a flight arc.

## Files

- `game/index.html` — the page, canvas + controls.
- `game/src/main.js` — boot, main loop, state machine, HUD, steals/saves/pickups.
- `game/src/pitch.js` — stadium: sky, stands, striped grass, chalk lines, goals, floodlights, vignette, grain.
- `game/src/players.js` — players, stamina, teammate/opponent/goalkeeper AI.
- `game/src/ball.js` — ball physics: flight arcs, spin, trail, shadow, goal detection.
- `game/src/match.js` — score, 90-second clock, kickoffs, goals, full time.
- `game/src/crowd.js` — seated spectator crowd, Mexican wave, confetti.
- `game/src/input.js` — keyboard + mouse.
- `game/src/palette.js` — the night-match palette.
- `game/src/config.js` — pitch geometry and match constants.
- `main.ts` — Node 22, standard library only: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

<sub>Entered on [make.fun](https://make.fun/?ref=3fjg5v9n&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards.</sub>
