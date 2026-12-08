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
- Drag ONE letter along its row or column and drop it on any open square.
  It can't pass through blocks or other letters. One drop = one move. Tap a
  letter to see dots on every square it can reach; tap a dot to move there.
- Movement history, all 2026-12-03 (launch day), driven by user playtests:
  1. Whole-board tilt (every tile slides at once): "way too chaotic".
  2. One tile slides until it hits something: "weird", and user failed
     70+ tries on the day's puzzle. Too hard and unintuitive.
  3. Current: drag-to-any-square. Intuitive, much easier; the puzzle is now
     move order and routing around blocks/letters, plus a hint button.
- Goal: get today's word to read left to right in any single row,
  consecutive cells. Columns do not count.
- Duplicate letters (e.g. the two O's in NOODLE) are interchangeable.
- Unlimited moves, unlimited undo, reset button.

## Scoring

- Moves vs par. Par = the true minimum move count, computed by BFS in the
  generator (never hand-asserted, same lesson as Mirror).
- Stars: 3 = par, 2 = par+1 to par+3, 1 = any solve.
- Undo does not refund a move (counter counts every move made), otherwise
  undo-spam trivially hits par.
- Daily leaderboard: fewest moves asc, tiebreak solve time asc.
- Timer starts on page load (changed 2026-12-08; was first move).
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
  Sun 6-letter, 2 decoys, par 9-11. (Raised by one move per day on
  2026-12-03 at user request, "a bit harder"; launch-day puzzle left as is.)
- If a word can't make a board in range, the generator tries up to 6 words.
- Append-only generation (--to=), never rewrite a date that may have been
  played. Saved state carries a puzzle fingerprint (Mirror lesson).
- Hints: bulb button, costs one move (so hints can't game the leaderboard),
  one active hint at a time. Fast path: if the board is still on the stored
  optimal line, the hint is the next stored step (instant). Otherwise a Web
  Worker runs exact A* (20k expansions), then weighted A* (w=3, 30k), then
  a one-move greedy lookahead that always answers (src/utils/greedyHint.js).
  Stress test: 30 scrambled weekend boards solved by following hints only;
  worst hint 2s (off main thread). Unbounded search OOMs on scrambled 6x6.
- Solvers: plain BFS ran out of memory (branching ~20+),
  so both solvers are A* with an admissible, consistent lower bound: best
  word spot, each letter 0 if on its cell, 1 if it shares the row or column,
  2 otherwise (a slide changes one coordinate). Duplicate letters take the
  cheapest assignment. The generator's src/utils/fastSolve.js (typed
  arrays) and engine.js's solve() are written separately; both were
  cross-checked against plain BFS on 300 small boards with 0 mismatches.
  scripts/validate.mjs replays every stored solution and re-solves every
  puzzle with engine.js. Full 485-day generation takes under a minute.
  `npm test` also cross-checks engine.solve, fastSolve and plain BFS
  (engine.js solveBFS) on small random boards.

## Suite conventions (same as siblings)

- React 19 + Vite, CSS Modules, America/New_York daily key, EPOCH
  numbering, how-to-play on first visit, stats + streak modal, shared
  footer, shareAll.js roster, text-message share, unique SVG icon in the
  hub's style, saved-initials daily leaderboard.
- Accent: red #ef4444 (unused by any live game).
- Share text: `Tumble #N ⭐⭐☆` then `7 moves (par 6) • 01:23 • 💡1`
  (hint count only if hints were used). See buildShareText in
  src/utils/game.js.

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

- Feel: the dragged letter tracks the finger 1:1 (axis-locked after 6px,
  clamped to reachable squares), lifts with a red ring and shadow, and
  snaps to the nearest square on release with a small settle. Blocked
  arrow-key steps lean into the obstacle and cost nothing. Winning row lights up letter by letter,
  then the result card appears ~1.3s later. Respects reduced motion.
- Input: drag a letter; tap a letter then tap a dot; arrow keys / WASD step
  the selected letter one square (consecutive same-direction steps merge
  into one move, so keyboard costs the same as a drag); Tab cycles letters;
  H hint; Esc deselects; Z/Backspace undo.
- Stats: played, at-par %, streak, star breakdown.
- Leaderboard row: 'tumble', score = moves asc, tiebreak = seconds asc.
- Saved state (2026-12-04 fixes): also stores the active hint (survives
  reload) and `winHandled`, so win side effects (history, share-all cookie,
  leaderboard auto-open) run once per day. Corrupt saves fall back to a
  fresh game. The app remounts on the new puzzle at midnight ET if left
  open; the countdown targets midnight ET; a missed day shows streak 0.

## Par solution replay (2026-12-05)

- User ask: after an over-par win, show the animated least-moves solution.
- Win card gets "Watch the N-move par solution" (only when moves > par).
  Also shown under the board after the card is dismissed.
- Plays the stored `solution` from the opening position (src/hooks/useReplay.js):
  each step glows the tile + rings its target (hint styling), then slides
  it (420ms). Bar under the board: "move X of N", Replay, Done. Ends with
  the winning row lit up. Done returns to the player's own final board.
- View-only: never touches saved state, moves, stats or leaderboard.
- The leaderboard auto-open is held back while a replay plays and opens
  when it ends.
