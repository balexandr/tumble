// Independent check of src/data/puzzles.json using the game's own engine
// (the generator uses scripts/fast-solver.mjs). For every date:
//   - not already solved at the start
//   - the stored solution actually wins, in exactly `par` moves
//   - A* in engine.js (independent of the generator's solver) agrees on par
//   - no tile starts on a block, no two things share a cell
import puzzles from '../src/data/puzzles.json' with { type: 'json' };
import { slide, findWin, solve, fromPuzzle, key } from '../src/utils/engine.js';

const NAMES = { U: 'up', D: 'down', L: 'left', R: 'right' };
let bad = 0;
for (const [date, p] of Object.entries(puzzles)) {
  const fail = (msg) => { bad++; console.log(`${date} ${p.word}: ${msg}`); };
  const m = fromPuzzle(p);
  const cells = new Set();
  for (const k of m.blocks) cells.add(k);
  for (const t of m.tiles) {
    const k = key(t.r, t.c);
    if (cells.has(k)) fail(`overlap at ${k}`);
    cells.add(k);
  }
  if (findWin(m.tiles, m.word, m.size)) fail('solved at start');
  let tiles = m.tiles;
  // solution is "<tileIndex><U|D|L|R>" pairs, e.g. "0R3U"
  const steps = p.solution.match(/\d+[UDLR]/g) || [];
  for (const st of steps) {
    const res = slide(tiles, Number(st.slice(0, -1)), NAMES[st.slice(-1)], m.size, m.blocks);
    if (!res.moved) fail(`solution step ${st} moves nothing`);
    tiles = res.tiles;
  }
  if (!findWin(tiles, m.word, m.size)) fail('stored solution does not win');
  if (steps.length !== p.par) fail(`solution length ${steps.length} != par ${p.par}`);
  const res = solve(m.tiles, m.word, m.size, m.blocks, p.par);
  if (!res || res.par !== p.par) fail(`engine par ${res?.par} != ${p.par}`);
}
console.log(`${Object.keys(puzzles).length} puzzles checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
