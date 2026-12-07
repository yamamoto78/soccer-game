# Sunset Strikers — Harbor Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/yamamoto78/soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/yamamoto78/soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original five-a-side arcade soccer game for the make.fun "Make the best
soccer game" bounty. Harbor Lights vs Ember Foxes under the lights: a
two-minute match, a pitch with marked areas, two goals, a scoreboard and a
clock, and a final whistle with a winner.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network requests,
no build step — `game/` is plain static files.

## Controls

- **Move:** WASD or arrow keys (the ringed Harbor Lights player is yours;
  control switches to the teammate nearest the ball)
- **Pass:** X, or click anywhere on the pitch to pass toward it
- **Shoot:** Space (the longer you have held the ball, the harder the shot)
- **Sprint:** Shift (drains the stamina bar under your player)
- **Tackle:** X or Space while the other team has the ball
- **Pause:** P or Esc · **Start / play again:** Enter

## What is in the game

- **A real match:** kickoff, a two-minute clock that counts down, goal
  celebrations, and a full-time screen naming the winner with the scorers
  and match stats (shots, passes, tackles).
- **Team play:** teammates hold a formation, support the carrier and make
  runs; opponents press, tackle, pass and shoot; the keeper shuffles along
  his line and smothers close balls.
- **Feel:** a ball that rolls, bounces off the woodwork, rises on a hard
  shot and trails at speed; stamina that rewards picking your sprints;
  a crowd that bounces and swells when the ball crosses the line.
- **Sound:** everything is synthesized with WebAudio — boot, whistle,
  goal cheer and crowd murmur — so the game ships no audio files.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — pitch, teams, physics and match numbers
- `game/src/random.js` — seeded random numbers
- `game/src/audio.js` — WebAudio sounds
- `game/src/physics.js` — ball movement, posts, goal lines, the net
- `game/src/world.js` — the match: players, AI, possession, goals, clock
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — the pitch, players, ball, scoreboard and screens
- `game/src/shots.js` — the staged scenes behind `?shot=title|play|goal|end`
- `game/src/main.js` — boot and the one loop
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own
code, staged with `?shot=title|play|goal|end&seed=1` and taken in headless
Chromium: title screen, live play, a goal celebration, and full time.

## License

MIT — see `LICENSE`. An original game: no real club, no borrowed kit,
art, music or names.
