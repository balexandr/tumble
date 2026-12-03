# Tumble

**[tumble.noodlegames.co](https://tumble.noodlegames.co)** · part of [NoodleGames](https://noodlegames.co)

A daily word puzzle. Drag a letter along its row or column and drop it on any
open square (it can't pass blocks or other letters). Get the day's word to read
left to right in one row in as few moves as you can. Hints cost one move.
Par is the true minimum, found by search.

## Dev

```
npm install
npm run dev
```

## Puzzles

```
node scripts/generate-puzzles.mjs --to=2028-06-30   # append new dates only
node scripts/validate.mjs                           # re-solve every puzzle
```

Design notes and rationale: [GAME_DESIGN.md](GAME_DESIGN.md).
