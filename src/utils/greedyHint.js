// Last-resort hint: try every legal move and keep the one that leaves the
// board closest to solved. "Closest" = the same lower bound the solvers use
// (best word spot; each letter 0 on target, 1 same row/col, 2 otherwise),
// then the most word letters that could reach their target cell next move.
// Never fails while any move exists, and runs in a few milliseconds.
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function perms(a) {
  return a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
}

export function greedyMove({ size, word, blocks, tiles }) {
  const blocked = new Set(blocks.map(([r, c]) => r * size + c));
  const L = word.length;
  const spots = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c + L <= size; c++) {
      if (![...word].some((_, k) => blocked.has(r * size + c + k))) spots.push([r, c]);
    }
  }
  const byCh = {};
  tiles.forEach((t, i) => (byCh[t.ch] ||= []).push(i));

  const drops = (pos, i) => {
    const occ = new Set(blocked);
    pos.forEach((p, j) => { if (j !== i) occ.add(p); });
    const out = [];
    const r0 = Math.floor(pos[i] / size), c0 = pos[i] % size;
    for (const [dr, dc] of DIRS) {
      let r = r0 + dr, c = c0 + dc;
      while (r >= 0 && c >= 0 && r < size && c < size && !occ.has(r * size + c)) {
        out.push(r * size + c);
        r += dr; c += dc;
      }
    }
    return out;
  };

  const score = (pos) => {
    let best = [Infinity, 0];
    for (const [sr, sc] of spots) {
      let h = 0, ready = 0;
      for (const ch of new Set(word)) {
        const idx = [...word].map((x, i) => (x === ch ? i : -1)).filter((i) => i >= 0);
        let g = Infinity, gReady = 0;
        for (const p of perms(byCh[ch] || [])) {
          let s = 0, rd = 0;
          idx.forEach((wi, k) => {
            const tp = p[k];
            if (tp === undefined) { s += 9; return; }
            const r = Math.floor(pos[tp] / size), c = pos[tp] % size;
            const tr = sr, tc = sc + wi;
            if (r === tr && c === tc) return;
            s += r === tr || c === tc ? 1 : 2;
            if (drops(pos, tp).includes(tr * size + tc)) rd++;
          });
          if (s < g || (s === g && rd > gReady)) { g = s; gReady = rd; }
        }
        h += g; ready += gReady;
      }
      if (h < best[0] || (h === best[0] && ready > best[1])) best = [h, ready];
    }
    return best;
  };

  const pos = tiles.map((t) => t.r * size + t.c);
  let pick = null, pickScore = null;
  for (let i = 0; i < tiles.length; i++) {
    for (const p of drops(pos, i)) {
      const np = pos.slice();
      np[i] = p;
      const s = score(np);
      if (!pickScore || s[0] < pickScore[0] || (s[0] === pickScore[0] && s[1] > pickScore[1])) {
        pick = [i, Math.floor(p / size), p % size];
        pickScore = s;
      }
    }
  }
  return pick;
}
