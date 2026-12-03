// Generator-only solver. Same rules as src/utils/engine.js (one tile slides
// per move), over flat typed arrays. A* with an admissible, consistent
// heuristic, so the first win found is the true minimum.
//
// Heuristic: pick the best row/column spot for the word; each word letter
// costs 0 if already on its cell, 1 if it shares that cell's row or column,
// else 2 (a slide changes only one coordinate). Duplicate letters take the
// cheapest assignment. One move changes one tile by at most 1, so this
// never overestimates and drops by at most 1 per move.
const DIRS = [['U', -1, 0], ['D', 1, 0], ['L', 0, -1], ['R', 0, 1]];

function permutations(a) {
  if (a.length <= 1) return [a];
  return a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
}

export function fastSolve({ size, word, blocks, tiles }, maxDepth) {
  const n = tiles.length;
  const L = word.length;
  const letters = tiles.map((t) => t.ch);
  const blocked = new Uint8Array(size * size);
  for (const [r, c] of blocks) blocked[r * size + c] = 1;

  const groups = {};
  letters.forEach((ch, i) => (groups[ch] ||= []).push(i));
  const groupList = Object.keys(groups).sort().map((ch) => groups[ch]);

  // For heuristic: for each distinct word letter, its word indices + tiles.
  const wordGroups = [];
  for (const ch of new Set(word)) {
    const idx = [...word].map((x, i) => (x === ch ? i : -1)).filter((i) => i >= 0);
    wordGroups.push({ idx, tiles: groups[ch], perms: permutations(groups[ch]).map((p) => p.slice(0, idx.length)) });
  }
  const placements = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c + L <= size; c++) {
      let ok = true;
      for (let k = 0; k < L; k++) if (blocked[r * size + c + k]) ok = false;
      if (ok) placements.push([r, c]);
    }
  }

  const h = (pos) => {
    let best = 99;
    for (const [pr, pc] of placements) {
      let total = 0;
      for (const g of wordGroups) {
        let gBest = 99;
        for (const perm of g.perms) {
          let s = 0;
          for (let k = 0; k < g.idx.length; k++) {
            const p = pos[perm[k]];
            const r = Math.floor(p / size), c = p % size;
            const tr = pr, tc = pc + g.idx[k];
            s += r === tr && c === tc ? 0 : r === tr || c === tc ? 1 : 2;
          }
          if (s < gBest) gBest = s;
        }
        total += gBest;
        if (total >= best) break;
      }
      if (total < best) best = total;
    }
    return best;
  };

  const keyOf = (pos) => {
    let s = '';
    for (const g of groupList) {
      const p = g.map((i) => pos[i]).sort((a, b) => a - b);
      for (const v of p) s += String.fromCharCode(48 + v);
      s += '|';
    }
    return s;
  };

  const grid = new Array(size * size);
  const isWin = (pos) => {
    grid.fill('');
    for (let i = 0; i < n; i++) grid[pos[i]] = letters[i];
    for (const [r, c] of placements) {
      let ok = true;
      for (let k = 0; k < L; k++) if (grid[r * size + c + k] !== word[k]) { ok = false; break; }
      if (ok) return true;
    }
    return false;
  };

  const occ = new Uint8Array(size * size);
  const slidePos = (pos, i, dr, dc) => {
    occ.set(blocked);
    for (let j = 0; j < n; j++) if (j !== i) occ[pos[j]] = 1;
    let r = Math.floor(pos[i] / size), c = pos[i] % size;
    for (;;) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= size || nc >= size || occ[nr * size + nc]) break;
      r = nr; c = nc;
    }
    const p = r * size + c;
    if (p === pos[i]) return null;
    const out = Int16Array.from(pos);
    out[i] = p;
    return out;
  };

  const start = Int16Array.from(tiles.map((t) => t.r * size + t.c));
  if (isWin(start)) return { par: 0, path: '' };
  const h0 = h(start);
  if (h0 > maxDepth) return null;

  const buckets = Array.from({ length: maxDepth + 1 }, () => []);
  const bestG = new Map([[keyOf(start), 0]]);
  buckets[h0].push({ pos: start, g: 0, path: '' });
  let expanded = 0;
  for (let f = h0; f <= maxDepth; f++) {
    const bucket = buckets[f];
    while (bucket.length) {
      const node = bucket.pop();
      if (bestG.get(keyOf(node.pos)) < node.g) continue;
      if (isWin(node.pos)) return { par: node.g, path: node.path, expanded };
      if (++expanded > 400000) return null; // too deep to be a fun daily anyway
      for (let i = 0; i < n; i++) for (const [name, dr, dc] of DIRS) {
        const np = slidePos(node.pos, i, dr, dc);
        if (!np) continue;
        const g = node.g + 1;
        const k = keyOf(np);
        const prev = bestG.get(k);
        if (prev !== undefined && prev <= g) continue;
        const nf = g + h(np);
        if (nf > maxDepth) continue;
        bestG.set(k, g);
        buckets[nf].push({ pos: np, g, path: node.path + i + name });
      }
    }
  }
  return null;
}
