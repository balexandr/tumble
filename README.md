# Tumble

**[tumble.noodlegames.co](https://tumble.noodlegames.co)** · part of [NoodleGames](https://noodlegames.co)

A daily sliding word puzzle. React 19 + Vite, CSS Modules, no backend beyond
the shared Supabase leaderboard.

## How to play

- Drag a letter along its row or column and drop it on any open square. It
  can't pass blocks or other letters. Each drop is one move. (Or tap a
  letter, then tap a dot. Keyboard: arrows/WASD step, Tab cycles letters,
  H hint, Z/Backspace undo, Esc deselects.)
- Get the day's word to read left to right in one row, letters touching.
- Par is the true minimum, found by search. 3 stars at par, 2 within par+3,
  1 for any solve. Undo never refunds a move; a hint costs one move.
- New puzzle at midnight US Eastern. 5x5 Mon-Thu, 6x6 Fri-Sun, harder as
  the week goes on.

## Commands

```
npm install
npm run dev        # local dev server
npm test           # unit, app and puzzle data tests (Vitest, ~20s)
npm run validate   # full re-solve of every puzzle with the engine (~1 min)
npm run build      # production build to dist/
npm run deploy     # build + publish dist/ to gh-pages
```

Leaderboard needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`
(see `.env.example`). Without them the game runs and the leaderboard is empty.

## Puzzles

`src/data/puzzles.json` maps each date (`YYYY-MM-DD`) to a board, its par and
an optimal solution. Generation is append-only: existing dates are never
rewritten, since someone may have played them.

```
node scripts/generate-puzzles.mjs --to=2028-06-30   # append new dates only
npm run validate                                     # re-check every puzzle
```

## Structure

```
src/
  App.jsx                 layout, header, footer, keyboard, modals
  hooks/useGameState.js   board state, moves, undo/reset, hints, save/restore
  hooks/useStats.js       stats + streaks (localStorage)
  hooks/useTodayKey.js    today's ET date, re-checked so midnight rolls over
  utils/engine.js         rules: reachable cells, moves, win check, A* solver
  utils/fastSolve.js      typed-array A* used by the generator and hints
  utils/greedyHint.js     last-resort one-move hint
  utils/hintWorker.js     hint search off the main thread
  utils/game.js           date key, countdown, stars, share text, saved state
  utils/share.js          share sheet / clipboard
  utils/shareAll.js       suite-wide "share all completed" (shared file)
  utils/leaderboard.js    suite leaderboard client (shared file)
  lib/                    Supabase client, auth, play history (shared files)
  components/             Board, WinScreen, HowToPlay, StatsScreen, LeaderboardPanel
scripts/                  generate-puzzles, validate, word bank
tests/                    Vitest suites
```

Design notes and rationale: [GAME_DESIGN.md](GAME_DESIGN.md).
