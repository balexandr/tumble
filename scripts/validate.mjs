// Independent check of src/data/puzzles.json using the game's own engine
// (the generator uses src/utils/fastSolve.js). For every date:
//   - not already solved at the start
//   - the stored solution actually wins, in exactly `par` moves
//   - A* in engine.js (independent of the generator's solver) agrees on par
//   - no tile starts on a block, no two things share a cell
import puzzles from '../src/data/puzzles.json' with { type: 'json' };
import { reachable, moveTo, findWin, solve, fromPuzzle, key } from '../src/utils/engine.js';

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
  // solution is [[tileIndex, row, col], ...]; each drop must be legal
  for (const [id, r, c] of p.solution) {
    if (!reachable(tiles, id, m.size, m.blocks).some(([rr, cc]) => rr === r && cc === c)) fail(`illegal drop ${id}->${r},${c}`);
    tiles = moveTo(tiles, id, r, c);
  }
  if (!findWin(tiles, m.word, m.size)) fail('stored solution does not win');
  if (p.solution.length !== p.par) fail(`solution length ${p.solution.length} != par ${p.par}`);
  const res = solve(m.tiles, m.word, m.size, m.blocks, p.par);
  if (!res || res.par !== p.par) fail(`engine par ${res?.par} != ${p.par}`);
}
console.log(`${Object.keys(puzzles).length} puzzles checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
