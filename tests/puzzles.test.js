// Data integrity for src/data/puzzles.json. Fast checks for every date;
// exact par is confirmed for every date with fastSolve and, independently,
// with engine.solve on the first two weeks. `npm run validate` re-solves
// every date with engine.solve (slow, about a minute).
import { describe, it, expect } from 'vitest';
import puzzles from '../src/data/puzzles.json';
import { reachable, moveTo, findWin, fromPuzzle, solve, key } from '../src/utils/engine';
import { fastSolve } from '../src/utils/fastSolve';
import { EPOCH } from '../src/utils/game';

const entries = Object.entries(puzzles);
const dayMs = 86400000;

describe('puzzles.json', () => {
  it('has consecutive, well-formed dates starting at the epoch', () => {
    expect(entries[0][0]).toBe(EPOCH);
    entries.forEach(([date], i) => {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(date).getTime()).toBe(new Date(EPOCH).getTime() + i * dayMs);
    });
  });

  it('every board is well-formed and its stored solution wins in exactly par moves', () => {
    for (const [date, p] of entries) {
      const ctx = `${date} ${p.word}`;
      const m = fromPuzzle(p);
      expect([5, 6], ctx).toContain(p.size);
      expect(p.word, ctx).toMatch(/^[A-Z]+$/);
      expect(p.word.length, ctx).toBeLessThanOrEqual(p.size);

      const cells = new Set(m.blocks);
      for (const t of [...m.tiles, ...p.blocks.map(([r, c]) => ({ r, c }))]) {
        expect(t.r >= 0 && t.c >= 0 && t.r < p.size && t.c < p.size, ctx).toBe(true);
      }
      for (const t of m.tiles) {
        expect(cells.has(key(t.r, t.c)), `${ctx} overlap`).toBe(false);
        cells.add(key(t.r, t.c));
      }
      // Every word letter has a tile.
      const counts = {};
      for (const t of m.tiles) counts[t.ch] = (counts[t.ch] || 0) + 1;
      for (const ch of p.word) counts[ch] = (counts[ch] || 0) - 1;
      expect(Object.values(counts).every((n) => n >= 0), ctx).toBe(true);

      expect(findWin(m.tiles, m.word, m.size), `${ctx} solved at start`).toBeNull();
      expect(p.solution.length, ctx).toBe(p.par);
      let tiles = m.tiles;
      for (const [id, r, c] of p.solution) {
        expect(reachable(tiles, id, m.size, m.blocks), `${ctx} illegal drop`).toContainEqual([r, c]);
        tiles = moveTo(tiles, id, r, c);
      }
      expect(findWin(tiles, m.word, m.size), `${ctx} solution does not win`).not.toBeNull();
    }
  });

  it('par is the true minimum for every date (fastSolve)', () => {
    for (const [date, p] of entries) {
      const tiles = p.tiles.map(([ch, r, c]) => ({ ch, r, c }));
      const res = fastSolve({ size: p.size, word: p.word, blocks: p.blocks, tiles }, p.par);
      expect(res?.par, date).toBe(p.par);
    }
  }, 120000);

  it('par is confirmed by the independent engine solver for the first two weeks', () => {
    for (const [date, p] of entries.slice(0, 14)) {
      const m = fromPuzzle(p);
      expect(solve(m.tiles, m.word, m.size, m.blocks, p.par)?.par, date).toBe(p.par);
    }
  }, 60000);
});
