[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/lixiong8703/curling-dec29/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/lixiong8703/curling-dec29/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

# Hammer House — Curling

A complete curling match in the browser: eight ends, eight stones a side,
the hammer to the team that did not score, and a GOLD skip who draws,
guards, freezes and takes out. You play EMBER.

![Cover](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in a desktop browser — static files only, no network,
no build step. Or serve it locally:

```sh
node serve.ts        # then open http://localhost:8080
```

- **Aim** with the mouse (or ↑/↓); the dotted line predicts the stone's path
- **Curl** with A/D — rotation bends the stone as it slows
- **Throw** by holding mouse or SPACE to charge power, releasing to deliver;
  the meter marks DRAW and TAKEOUT weight
- **Sweep** by holding mouse or SPACE while your stone slides: brooms cut
  the friction, straighten the curl, and leave a glossy brush trail
- **Score**: after 16 stones the closest to the button scores, counting only
  stones nearer than the opponent's best; counting stones are ringed in gold
- Stones that miss the far hog line or leave the sheet are removed; a tie
  after eight ends goes to an extra end
- Keys: T two players · P pause · M sound · H help · R restart

## Structure

`game/src/` is split by responsibility: `config` (sheet geometry and tuning),
`physics` (friction, curl, sweeping, collisions, hog-line rule), `scoring`
(house counting), `ai` (the GOLD skip's shot selection), `sheet` (arena and
ice), `render` (stones, players, scoreboard, overlays), `input`, `audio`
(synthesised rink sounds, no audio files), `rng` (seeded mulberry32 random
numbers plus a Gaussian helper, so AI shot errors and screenshot scenes are
reproducible from a seed), `shots` (deterministic screenshot scenes) and
`main` (state machine and loop).

`main.ts` (Node 22) hands the entry in for
[make.fun](https://make.fun/c/best-curling-game-20261228-2125): it copies
`game/` and `screenshots/` to `/output` and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`.
