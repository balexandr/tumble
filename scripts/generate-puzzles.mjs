// Generates src/data/puzzles.json. Append-only: dates already in the file
// are never touched (someone may have played them).
//
//   node scripts/generate-puzzles.mjs --from=2026-12-03 --to=2028-03-31
//
// Every board is solved exactly (A*, src/utils/fastSolve.js) and later
// re-solved by scripts/validate.mjs with the game's own engine, so `par` is
// the true minimum, never a guess. One move = drag one tile anywhere
// along its row or column.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findWin } from '../src/utils/engine.js';
import { fastSolve } from '../src/utils/fastSolve.js';
import { WORDS_4, WORDS_5, WORDS_6 } from './words.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, '../src/data/puzzles.json');

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v = '1'] = a.replace(/^--/, '').split('='); return [k, v]; }));
const FROM = args.from || '2026-12-03';
const TO = args.to || '2028-03-31';

// Day-of-week ramp, suite convention (Monday easy, Sunday boss).
// 0 = Sunday.
const WEEKLY = {
  1: { size: 5, len: 4, decoys: 0, blocks: [2, 3], par: [4, 5] },
  2: { size: 5, len: 4, decoys: 1, blocks: [2, 3], par: [5, 6] },
  3: { size: 5, len: 5, decoys: 0, blocks: [2, 3], par: [6, 7] },
  4: { size: 5, len: 5, decoys: 1, blocks: [2, 4], par: [7, 8] },
  5: { size: 6, len: 5, decoys: 1, blocks: [3, 4], par: [7, 9] },
  6: { size: 6, len: 6, decoys: 1, blocks: [3, 5], par: [8, 10] },
  0: { size: 6, len: 6, decoys: 2, blocks: [3, 5], par: [9, 11] },
};
const BANK = { 4: WORDS_4, 5: WORDS_5, 6: WORDS_6 };
const WORD_COOLDOWN_DAYS = 120;
const ALPHABET = 'ABCDEFGHIKLMNOPRSTUVWY'; // decoys: skip J Q X Z (too loud)

function rngFor(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dayMs = 86400000;
const toDate = (k) => new Date(`${k}T12:00:00Z`);
const fmt = (d) => d.toISOString().slice(0, 10);

function pickWord(rng, len, dateKey, lastUsed) {
  const bank = BANK[len];
  const now = toDate(dateKey).getTime();
  const fresh = bank.filter((w) => !lastUsed[w] || now - toDate(lastUsed[w]).getTime() > WORD_COOLDOWN_DAYS * dayMs);
  // Fall back to least recently used if the bank runs dry.
  const pool = fresh.length
    ? fresh
    : [...bank].sort((a, b) => (lastUsed[a] || '').localeCompare(lastUsed[b] || '')).slice(0, 10);
  return pool[Math.floor(rng() * pool.length)];
}

function attempt(rng, cfg, word) {
  const { size } = cfg;
  const cells = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) cells.push([r, c]);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const nBlocks = cfg.blocks[0] + Math.floor(rng() * (cfg.blocks[1] - cfg.blocks[0] + 1));
  const blocks = cells.slice(0, nBlocks);
  const decoyPool = [...ALPHABET].filter((ch) => !word.includes(ch));
  const letters = [...word];
  for (let i = 0; i < cfg.decoys; i++) letters.push(decoyPool[Math.floor(rng() * decoyPool.length)]);
  const tilePos = cells.slice(nBlocks, nBlocks + letters.length);
  const tiles = letters.map((ch, i) => ({ id: i, ch, r: tilePos[i][0], c: tilePos[i][1] }));
  if (findWin(tiles, word, size)) return null;
  const res = fastSolve({ size, word, blocks, tiles }, cfg.par[1]);
  if (!res) return null;
  return { blocks, tiles, par: res.par, path: res.path };
}

function generateDay(dateKey, lastUsed, salt = 0) {
  const cfg = WEEKLY[toDate(dateKey).getUTCDay()];
  // salt 0 keeps the original seed, so a retry never changes a day that
  // already generated fine.
  const rng = rngFor(salt ? `tumble:${dateKey}:${salt}` : `tumble:${dateKey}`);
  // Some words just don't make good boards (letters that can't be lined up
  // within par). Try a few words before giving up on the day.
  let best = null, word = null;
  const tried = new Set();
  for (let w = 0; w < 6 && !(best && best.par >= cfg.par[0]); w++) {
    let cand = pickWord(rng, cfg.len, dateKey, lastUsed);
    if (tried.has(cand)) continue;
    tried.add(cand);
    let candBest = null;
    for (let i = 0; i < 1500; i++) {
      const a = attempt(rng, cfg, cand);
      if (!a) continue;
      if (a.par >= cfg.par[0]) { candBest = a; break; }
      if (!candBest || a.par > candBest.par) candBest = a;
    }
    if (candBest && (!best || candBest.par > best.par)) { best = candBest; word = cand; }
  }
  if (!best || best.par < 2) throw new Error(`no usable board for ${dateKey}`);
  return {
    size: cfg.size,
    word,
    blocks: best.blocks.sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    tiles: best.tiles.map((t) => [t.ch, t.r, t.c]),
    par: best.par,
    solution: best.path,
  };
}

const existing = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const lastUsed = {};
for (const [k, p] of Object.entries(existing).sort()) lastUsed[p.word] = k;

let added = 0;
const t0 = Date.now();
for (let d = toDate(FROM); fmt(d) <= TO; d = new Date(d.getTime() + dayMs)) {
  const k = fmt(d);
  if (existing[k]) continue;
  let p = null;
  for (let salt = 0; !p; salt++) {
    try { p = generateDay(k, lastUsed, salt); }
    catch (e) { if (salt >= 8) throw e; console.log(`${k} retry with salt ${salt + 1}`); }
  }
  existing[k] = p;
  lastUsed[p.word] = k;
  added++;
  const cfg = WEEKLY[d.getUTCDay()];
  const off = p.par < cfg.par[0] ? ` (below target ${cfg.par[0]})` : '';
  if (args.progress || off) console.log(`${k} ${p.word.padEnd(6)} ${p.size}x${p.size} par ${p.par}${off}`);
  if (added % 10 === 0) write();
}

function write() {
  const sorted = Object.fromEntries(Object.entries(existing).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(OUT, JSON.stringify(sorted) + '\n');
  return sorted;
}
const sorted = write();
console.log(`added ${added} puzzles in ${((Date.now() - t0) / 1000).toFixed(1)}s, total ${Object.keys(sorted).length}`);
