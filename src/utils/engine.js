// Tumble's rules, in one place. Pure functions, no React, so the puzzle
// generator (scripts/generate-puzzles.mjs) and the game run the exact same
// slide logic. If these ever diverged, par could be unreachable in-game.
//
// Board model:
//   size   - board is size x size
//   blocks - Set of "r,c" cells that never move
//   tiles  - array of { id, ch, r, c }; ids are stable so the UI can animate

export const DIRS = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

export const key = (r, c) => `${r},${c}`;

// Slide every tile as far as it goes in `dir`. Tiles closest to the leading
// wall move first, so a tile stops against the one in front of it.
// Returns { tiles, moved } where each tile also carries `dist` (cells moved).
export function tilt(tiles, dir, size, blocks) {
  const [dr, dc] = DIRS[dir];
  const order = [...tiles].sort((a, b) => {
    if (dr === 1) return b.r - a.r;
    if (dr === -1) return a.r - b.r;
    if (dc === 1) return b.c - a.c;
    return a.c - b.c;
  });
  const taken = new Set();
  const out = new Map();
  let moved = false;
  for (const t of order) {
    let r = t.r, c = t.c;
    for (;;) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= size || nc >= size) break;
      const k = key(nr, nc);
      if (blocks.has(k) || taken.has(k)) break;
      r = nr; c = nc;
    }
    taken.add(key(r, c));
    const dist = Math.abs(r - t.r) + Math.abs(c - t.c);
    if (dist) moved = true;
    out.set(t.id, { ...t, r, c, dist });
  }
  return { tiles: tiles.map((t) => out.get(t.id)), moved };
}

// Cells a tile can be dropped on: any open cell along its row or column,
// without passing through a block or another tile. Returns [[r, c], ...].
export function reachable(tiles, id, size, blocks) {
  const taken = new Set(tiles.filter((t) => t.id !== id).map((t) => key(t.r, t.c)));
  const t = tiles.find((x) => x.id === id);
  const out = [];
  for (const [dr, dc] of Object.values(DIRS)) {
    let r = t.r + dr, c = t.c + dc;
    while (r >= 0 && c >= 0 && r < size && c < size && !blocks.has(key(r, c)) && !taken.has(key(r, c))) {
      out.push([r, c]);
      r += dr; c += dc;
    }
  }
  return out;
}

// Move one tile to (r, c). Caller must pass a cell from reachable().
export function moveTo(tiles, id, r, c) {
  return tiles.map((x) => (x.id === id ? { ...x, r, c } : x));
}

// The word must read left to right in consecutive cells of one row.
// Returns { row, col } of the first letter, or null.
export function findWin(tiles, word, size) {
  const grid = Array.from({ length: size }, () => Array(size).fill(''));
  for (const t of tiles) grid[t.r][t.c] = t.ch;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c + word.length <= size; c++) {
      let ok = true;
      for (let i = 0; i < word.length; i++) {
        if (grid[r][c + i] !== word[i]) { ok = false; break; }
      }
      if (ok) return { row: r, col: c };
    }
  }
  return null;
}

// Canonical state string. Same letters are interchangeable, so tiles are
// grouped by letter and their positions sorted.
export function stateKey(tiles) {
  const byCh = {};
  for (const t of tiles) (byCh[t.ch] ||= []).push(t.r * 16 + t.c);
  return Object.keys(byCh).sort().map((ch) => ch + byCh[ch].sort((a, b) => a - b).join('.')).join('|');
}

// Plain breadth-first search for the fewest moves (one move = one tile
// dropped anywhere along its row or column). Exact but
// only practical for short solutions; used by scripts/validate.mjs to
// cross-check the A* solvers on small cases.
export function solveBFS(tiles, word, size, blocks, maxDepth = 6) {
  if (findWin(tiles, word, size)) return { par: 0, path: [] };
  const seen = new Set([stateKey(tiles)]);
  let frontier = [{ tiles, path: [] }];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next = [];
    for (const node of frontier) {
      for (const t of node.tiles) for (const [r, c] of reachable(node.tiles, t.id, size, blocks)) {
        const nt = moveTo(node.tiles, t.id, r, c);
        const k = stateKey(nt);
        if (seen.has(k)) continue;
        seen.add(k);
        const path = [...node.path, [t.id, r, c]];
        if (findWin(nt, word, size)) return { par: depth, path };
        next.push({ tiles: nt, path });
      }
    }
    if (!next.length) return null;
    frontier = next;
  }
  return null;
}

// Lower bound on moves left (see src/utils/fastSolve.js for why it is
// admissible): best word spot, each letter 0 on target / 1 same row or
// column / 2 otherwise, duplicates assigned greedily-optimal by brute force.
function lowerBound(tiles, word, size, blocks) {
  const byCh = {};
  for (const t of tiles) (byCh[t.ch] ||= []).push(t);
  const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  let best = Infinity;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c + word.length <= size; c++) {
      if ([...word].some((_, k) => blocks.has(key(r, c + k)))) continue;
      let total = 0;
      for (const ch of new Set(word)) {
        const idx = [...word].map((x, i) => (x === ch ? i : -1)).filter((i) => i >= 0);
        let g = Infinity;
        for (const p of perms(byCh[ch])) {
          let s = 0;
          idx.forEach((wi, k) => {
            const t = p[k];
            s += t.r === r && t.c === c + wi ? 0 : t.r === r || t.c === c + wi ? 1 : 2;
          });
          g = Math.min(g, s);
        }
        total += g;
      }
      best = Math.min(best, total);
    }
  }
  return best;
}

// A* (consistent heuristic, so the first win popped is optimal). This is
// the in-game / validator solver, written independently of the generator's
// typed-array version.
export function solve(tiles, word, size, blocks, maxDepth = 16, maxExpand = Infinity) {
  if (findWin(tiles, word, size)) return { par: 0, path: [] };
  let expanded = 0;
  const h0 = lowerBound(tiles, word, size, blocks);
  if (h0 > maxDepth) return null;
  const buckets = Array.from({ length: maxDepth + 1 }, () => []);
  const bestG = new Map([[stateKey(tiles), 0]]);
  buckets[h0].push({ tiles, g: 0, path: [] });
  for (let f = h0; f <= maxDepth; f++) {
    while (buckets[f].length) {
      const node = buckets[f].pop();
      if (bestG.get(stateKey(node.tiles)) < node.g) continue;
      if (findWin(node.tiles, word, size)) return { par: node.g, path: node.path };
      if (++expanded > maxExpand) return null;
      for (const t of node.tiles) for (const [r, c] of reachable(node.tiles, t.id, size, blocks)) {
        const nt = moveTo(node.tiles, t.id, r, c);
        const g = node.g + 1;
        const k = stateKey(nt);
        if (bestG.has(k) && bestG.get(k) <= g) continue;
        const nf = g + lowerBound(nt, word, size, blocks);
        if (nf > maxDepth) continue;
        bestG.set(k, g);
        buckets[nf].push({ tiles: nt, g, path: [...node.path, [t.id, r, c]] });
      }
    }
  }
  return null;
}

// Puzzle JSON -> engine inputs.
export function fromPuzzle(puzzle) {
  return {
    size: puzzle.size,
    word: puzzle.word,
    blocks: new Set(puzzle.blocks.map(([r, c]) => key(r, c))),
    tiles: puzzle.tiles.map(([ch, r, c], i) => ({ id: i, ch, r, c })),
  };
}
