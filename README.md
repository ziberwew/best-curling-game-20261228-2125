# FROSTLINE — Aurora Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/ziberwew/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/ziberwew/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling game in the browser: top-down sheet with the house, eight
stones per team per end, hammer and last-stone advantage, and an Aurora AI
opponent that plans draws, guards, freezes and takeouts.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network, no libraries — vanilla JS canvas.

- **Mouse** aims, **hold + release** charges the weight meter and throws
- **Q / E** (or mouse wheel) sets the handle — in-turn or out-turn curl
- While the stone slides: **hold mouse / SPACE to sweep** — sweeping carries
  the stone farther, straightens the curl, and leaves a polished brush trail;
  **A / D** sweeps one side to bend the line
- **G** ghost-line prediction · **R** replay last shot · **M** sound · **Esc** menu

## What's inside

- Real curling structure: alternating deliveries, hammer passing to the team
  that loses the end, blank ends keeping hammer, per-end scoring, extra end
  on a tie, hog-line violations and the free-guard-zone rule
- Physics with ice friction, curl that grows as the stone slows, and elastic
  stone-on-stone collisions with spin transfer
- Ice that changes every end (keen, heavy, frosty, glass), a shot-call
  advisor, five star-scored Aurora Challenges, and match statistics
- Synthesised WebAudio sound — sliding granite, stone clacks, broom swishes
  and a small crowd; no audio files

## Layout

- `game/index.html` — page, menu and banner overlays
- `game/src/config.js` — sheet geometry, teams, ice, challenges
- `game/src/physics.js` — friction, curl, sweeping, collisions, prediction, scoring
- `game/src/ai.js` — shot planning for the AI and the player's advisor
- `game/src/render.js` — arena, ice, house, stones, brush trail, HUD
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — WebAudio synthesis
- `game/src/main.js` — match/challenge state machine, replay
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
