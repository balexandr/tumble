import { describe, it, expect } from 'vitest';
import { reachable, moveTo, findWin, stateKey, solve, solveBFS, fromPuzzle, key } from '../src/utils/engine';
import { fastSolve } from '../src/utils/fastSolve';
import { greedyMove } from '../src/utils/greedyHint';

const blocksOf = (cells) => new Set(cells.map(([r, c]) => key(r, c)));
const tile = (id, ch, r, c) => ({ id, ch, r, c });
const sortCells = (cells) => cells.map(([r, c]) => key(r, c)).sort();

describe('reachable', () => {
  it('reaches every open cell along row and column on an empty board', () => {
    const tiles = [tile(0, 'A', 1, 1)];
    expect(sortCells(reachable(tiles, 0, 3, new Set()))).toEqual(['0,1', '1,0', '1,2', '2,1']);
  });

  it('stops before blocks and other tiles, never jumps over them', () => {
    // Row 0: A . X . ; B sits below A at (2,0)
    const tiles = [tile(0, 'A', 0, 0), tile(1, 'B', 2, 0)];
    const blocks = blocksOf([[0, 2]]);
    expect(sortCells(reachable(tiles, 0, 4, blocks))).toEqual(['0,1', '1,0']);
  });

  it('returns nothing when boxed in', () => {
    const tiles = [tile(0, 'A', 0, 0), tile(1, 'B', 0, 1)];
    expect(reachable(tiles, 0, 3, blocksOf([[1, 0]]))).toEqual([]);
  });
});

describe('moveTo', () => {
  it('moves only the given tile and does not mutate the input', () => {
    const tiles = [tile(0, 'A', 0, 0), tile(1, 'B', 1, 1)];
    const out = moveTo(tiles, 0, 0, 2);
    expect(out).toEqual([tile(0, 'A', 0, 2), tile(1, 'B', 1, 1)]);
    expect(tiles[0]).toEqual(tile(0, 'A', 0, 0));
  });
});

describe('findWin', () => {
  const word = 'CAT';
  it('finds the word left to right in consecutive cells of one row', () => {
    const tiles = [tile(0, 'C', 2, 1), tile(1, 'A', 2, 2), tile(2, 'T', 2, 3)];
    expect(findWin(tiles, word, 4)).toEqual({ row: 2, col: 1 });
  });
  it('ignores columns', () => {
    const tiles = [tile(0, 'C', 0, 0), tile(1, 'A', 1, 0), tile(2, 'T', 2, 0)];
    expect(findWin(tiles, word, 4)).toBeNull();
  });
  it('ignores right to left and gaps', () => {
    expect(findWin([tile(0, 'T', 0, 0), tile(1, 'A', 0, 1), tile(2, 'C', 0, 2)], word, 4)).toBeNull();
    expect(findWin([tile(0, 'C', 0, 0), tile(1, 'A', 0, 1), tile(2, 'T', 0, 3)], word, 4)).toBeNull();
  });
});

describe('stateKey', () => {
  it('treats duplicate letters as interchangeable', () => {
    const a = [tile(0, 'O', 0, 0), tile(1, 'O', 1, 1), tile(2, 'N', 2, 2)];
    const b = [tile(0, 'O', 1, 1), tile(1, 'O', 0, 0), tile(2, 'N', 2, 2)];
    expect(stateKey(a)).toBe(stateKey(b));
    expect(stateKey(a)).not.toBe(stateKey(moveTo(a, 2, 2, 1)));
  });
});

describe('fromPuzzle', () => {
  it('turns puzzle JSON into engine inputs with ids in tile order', () => {
    const m = fromPuzzle({ size: 5, word: 'CAT', blocks: [[1, 2]], tiles: [['C', 0, 0], ['A', 4, 4]] });
    expect(m.size).toBe(5);
    expect(m.word).toBe('CAT');
    expect([...m.blocks]).toEqual(['1,2']);
    expect(m.tiles).toEqual([tile(0, 'C', 0, 0), tile(1, 'A', 4, 4)]);
  });
});

// Deterministic small random boards so the solvers can be compared to BFS.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function randomBoard(seed) {
  const r = rng(seed);
  const size = 4;
  const word = ['CAT', 'SUN', 'TOO'][seed % 3];
  const cells = [];
  for (let i = 0; i < size * size; i++) cells.push([Math.floor(i / size), i % size]);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const nBlocks = 1 + Math.floor(r() * 3);
  const blockCells = cells.slice(0, nBlocks);
  const tiles = [...word].map((ch, i) => tile(i, ch, ...cells[nBlocks + i]));
  return { size, word, blockCells, blocks: blocksOf(blockCells), tiles };
}

describe('solvers agree with plain BFS', () => {
  it('engine.solve, fastSolve and solveBFS give the same par on 60 small boards', () => {
    let compared = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const b = randomBoard(seed);
      const bfs = solveBFS(b.tiles, b.word, b.size, b.blocks, 6);
      const astar = solve(b.tiles, b.word, b.size, b.blocks, 6);
      const fast = fastSolve({ size: b.size, word: b.word, blocks: b.blockCells, tiles: b.tiles }, 6);
      expect(astar?.par).toBe(bfs?.par);
      expect(fast?.par).toBe(bfs?.par);
      if (bfs) {
        compared++;
        // The returned path must be legal and actually win.
        let tiles = b.tiles;
        for (const [id, r, c] of astar.path) {
          expect(reachable(tiles, id, b.size, b.blocks)).toContainEqual([r, c]);
          tiles = moveTo(tiles, id, r, c);
        }
        expect(findWin(tiles, b.word, b.size)).not.toBeNull();
      }
    }
    expect(compared).toBeGreaterThan(30);
  });

  it('returns par 0 for a board that is already solved', () => {
    const tiles = [tile(0, 'C', 0, 0), tile(1, 'A', 0, 1), tile(2, 'T', 0, 2)];
    expect(solve(tiles, 'CAT', 4, new Set())).toEqual({ par: 0, path: [] });
    expect(fastSolve({ size: 4, word: 'CAT', blocks: [], tiles }, 4)).toEqual({ par: 0, path: [] });
  });
});

describe('greedyMove (last-resort hint)', () => {
  it('always returns a legal move', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const b = randomBoard(seed);
      if (findWin(b.tiles, b.word, b.size)) continue;
      const mv = greedyMove({ size: b.size, word: b.word, blocks: b.blockCells, tiles: b.tiles });
      expect(mv).not.toBeNull();
      const [i, r, c] = mv;
      expect(reachable(b.tiles, b.tiles[i].id, b.size, b.blocks)).toContainEqual([r, c]);
    }
  });
});
