# Tumble: Design Doc

**Status**: concept locked and built 2026-12-03. Replaces Odd One Out
(removed from the hub 2026-12-03 for low ratings); reuses this repo.

## Why this game

Pathways is the suite's best-loved game: deterministic, one clean answer,
no trivia, no "did I guess what the author meant" anxiety. Odd One Out and
Weave were cut for exactly that anxiety. The suite already has four
compound-word games (Chain Link, Knot, Tandem, Dial). Tumble is pure
spatial logic with a word as the goal, so it fills a gap rather than
repeating one.

Name: "Tilt" was the working name, dropped because ThinkFun sells a
slide-the-board puzzle called TILT (same reasoning as Realm avoiding
"Queens").

## Core mechanic

- 5x5 board Monday-Thursday, 6x6 Friday-Sunday (a 6-letter word needs a
  6-wide row). A handful of letter tiles plus a few fixed blocks.
- Swipe ONE tile (or tap it and use the arrow keys): it slides until it
  hits a wall, a block, or another tile. Other tiles and blocks are the
  stoppers you plan around.
- Changed 2026-12-03, same day as the build: the first version tilted the
  whole board so every tile moved at once (2048-style). User played it and
  found it "way too chaotic". One-tile moves keep the same sliding feel but
  make every move a deliberate choice.
- Goal: get today's word to read left to right in any single row,
  consecutive cells. Columns do not count.
- Duplicate letters (e.g. the two O's in NOODLE) are interchangeable.
- Unlimited moves, unlimited undo, reset button.

## Scoring

- Moves vs par. Par = the true minimum move count, computed by BFS in the
  generator (never hand-asserted, same lesson as Mirror).
- Stars: 3 = par, 2 = par+1 to par+3, 1 = any solve.
- Undo does not refund a move (counter counts every tilt made), otherwise
  undo-spam trivially hits par.
- Daily leaderboard: fewest moves asc, tiebreak solve time asc.
- Timer starts on first move, not page load (same as Realm).
- No fail state.

## Puzzle generation (scripts/generate-puzzles.mjs)

- Word bank: common 4-6 letter words, no proper nouns, read by hand.
- Place word tiles + 0-2 decoy letter tiles + blocks randomly, BFS over
  board states (tile positions only; small state space on 5x5) to find
  the minimum solve. Reject: unsolvable, par below the weekday floor, or
  already solved at start.
- Difficulty by weekday (suite convention), see WEEKLY in the script:
  Mon 5x5 4-letter par 4-5; Tue +1 decoy par 5-6; Wed 5-letter par 6-7;
  Thu +1 decoy par 7-8; Fri 6x6 5-letter par 7-9; Sat 6-letter par 8-10;
  Sun 6-letter, 2 decoys, par 10-12. Random one-tile boards run long
  (6-letter words typically 11-14), so the generator keeps the short ones.
- If a word can't make a board in range, the generator tries up to 6 words.
- Append-only generation (--to=), never rewrite a date that may have been
  played. Saved state carries a puzzle fingerprint (Mirror lesson).
- Solvers: plain BFS ran out of memory on one-tile moves (branching ~20+),
  so both solvers are A* with an admissible, consistent lower bound: best
  word spot, each letter 0 if on its cell, 1 if it shares the row or column,
  2 otherwise (a slide changes one coordinate). Duplicate letters take the
  cheapest assignment. The generator's scripts/fast-solver.mjs (typed
  arrays) and engine.js's solve() are written separately; both were
  cross-checked against plain BFS on 300 small boards with 0 mismatches.
  scripts/validate.mjs replays every stored solution and re-solves every
  puzzle with engine.js. Full 485-day generation takes under a minute.

## Suite conventions (same as siblings)

- React 19 + Vite, CSS Modules, America/New_York daily key, EPOCH
  numbering, how-to-play on first visit, stats + streak modal, shared
  footer, shareAll.js roster, text-message share, unique SVG icon in the
  hub's style, saved-initials daily leaderboard.
- Accent: red #ef4444 (unused by any live game).
- Share text: `Tumble #N 🔻 7 moves (par 6) ⭐⭐` plus noodlegames.co.

## Repo plan

- Reuse this repo; old Odd One Out game logic is disposable. Keep the
  scaffold (footer, share, leaderboard, stats, supabase client).
- Rename folder + GitHub repo odd_one_out -> tumble, subdomain
  tumble.noodlegames.co (wildcard DNS already covers it; needs
  public/CNAME + GitHub Pages custom domain).
- New leaderboard_games row 'tumble' (moves asc, tiebreak asc).
- Clean up the hub's odd-one-out special case in
  noodle_games/src/utils/leaderboardLeaders.js.

## Open questions

- All-time board too (like Quill/Tandem)? Moves vs par differs by day, so
  a raw all-time "fewest moves" is meaningless. Would need a per-day
  normalized score (e.g. moves over par). Decide after launch.

## As built (2026-12-03)

- Feel: tiles move by CSS transform only (GPU), duration scales with
  distance (110ms + 45ms/cell, max 320ms), ease-out curve. On landing the
  tile squashes into whatever stopped it. A blocked slide leans the tile
  into the obstacle and springs back, costing no move. Selected tile lifts
  with a red ring. Winning row lights up letter by letter,
  then the result card appears ~1.3s later. Respects reduced motion.
- Input: swipe on a tile (fires past 18px, no need to lift); tap selects;
  swipe on empty board moves the selected tile; arrow keys / WASD move the
  selected tile; Tab cycles tiles; Esc deselects; Z/Backspace undo.
- Stats: played, at-par %, streak, star breakdown.
- Leaderboard row: 'tumble', score = moves asc, tiebreak = seconds asc.
