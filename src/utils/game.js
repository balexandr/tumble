// Pure game rules outside the board itself: daily key, numbering, stars,
// share text, countdown, saved-state handling. No React, so it is unit
// tested directly.

import { findWin } from './engine.js';

export const EPOCH = '2026-12-03'; // puzzle #1
export const STORAGE_KEY = 'tumble-game-state';

// Everyone gets the same puzzle on the same calendar day, US Eastern.
export function getTodayKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
}

export function puzzleNumberFor(dateKey) {
  return Math.floor((new Date(dateKey) - new Date(EPOCH)) / 86400000) + 1;
}

// 3 = par, 2 = par+1 to par+3, 1 = any solve.
export function starsFor(moves, par) {
  return moves <= par ? 3 : moves <= par + 3 ? 2 : 1;
}

export function formatTime(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function buildShareText({ puzzleNumber, moves, par, elapsedSeconds, hintsUsed }) {
  const stars = starsFor(moves, par);
  const starRow = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  const hints = hintsUsed ? ` • 💡${hintsUsed}` : '';
  return `Tumble #${puzzleNumber} ${starRow}\n${moves} moves (par ${par}) • ${formatTime(elapsedSeconds)}${hints}`;
}

// Calendar arithmetic on YYYY-MM-DD keys (noon UTC dodges DST edges).
export function addDays(dateKey, n) {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Offset of New York wall time from UTC at instant `ms`, in ms (e.g. -5h).
function etOffsetMs(ms) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York', hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    }).formatToParts(new Date(ms)).map((p) => [p.type, Number(p.value)]),
  );
  const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return wall - Math.floor(ms / 1000) * 1000;
}

// Time until the next puzzle: the next midnight in New York, wherever the
// viewer is. DST switches happen at 2am, so midnight is never ambiguous.
export function msUntilNextEtMidnight(now = new Date()) {
  const [y, m, d] = addDays(getTodayKey(now), 1).split('-').map(Number);
  const wallMidnight = Date.UTC(y, m - 1, d);
  let t = wallMidnight - etOffsetMs(wallMidnight);
  t = wallMidnight - etOffsetMs(t);
  return t - now.getTime();
}

// A save only carries over if the puzzle content still matches (Mirror's
// stale-save lesson: never trust the date key alone).
export function contentFingerprint(p) {
  return `${p.size}:${p.word}:${JSON.stringify(p.blocks)}:${JSON.stringify(p.tiles)}`;
}

const isCount = (v) => Number.isInteger(v) && v >= 0;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Saved tile positions must fit the board: one [r, c] per tile, in bounds,
// not on a block, no two tiles sharing a cell.
function validRows(rows, puzzle) {
  if (!Array.isArray(rows) || rows.length !== puzzle.tiles.length) return false;
  const taken = new Set(puzzle.blocks.map(([r, c]) => `${r},${c}`));
  for (const cell of rows) {
    if (!Array.isArray(cell) || cell.length !== 2) return false;
    const [r, c] = cell;
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= puzzle.size || c >= puzzle.size) return false;
    if (taken.has(`${r},${c}`)) return false;
    taken.add(`${r},${c}`);
  }
  return true;
}

function validHint(hint, puzzle) {
  if (hint == null) return true;
  return isObject(hint) && Number.isInteger(hint.id) && hint.id >= 0 && hint.id < puzzle.tiles.length
    && Number.isInteger(hint.r) && Number.isInteger(hint.c)
    && hint.r >= 0 && hint.c >= 0 && hint.r < puzzle.size && hint.c < puzzle.size;
}

// Today's save for this exact puzzle, normalized, or null. Anything
// malformed (hand-edited, truncated, older shape) falls back to a fresh game
// instead of crashing. Older saves without hint/winHandled still load.
export function loadState(dateKey, puzzle) {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { return null; }
  if (!isObject(saved) || saved.dateKey !== dateKey || saved.fingerprint !== contentFingerprint(puzzle)) return null;
  const { tiles, history = [], moves = 0, hintsUsed = 0, elapsedSeconds = 0, gameStatus = 'playing', hint = null } = saved;
  if (!validRows(tiles, puzzle)) return null;
  if (!Array.isArray(history) || !history.every((h) => validRows(h, puzzle))) return null;
  if (![moves, hintsUsed, elapsedSeconds].every(isCount)) return null;
  if (gameStatus !== 'playing' && gameStatus !== 'won') return null;
  if (!validHint(hint, puzzle)) return null;
  if (gameStatus === 'won') {
    const placed = puzzle.tiles.map(([ch], i) => ({ ch, r: tiles[i][0], c: tiles[i][1] }));
    if (!findWin(placed, puzzle.word, puzzle.size)) return null;
  }
  return {
    ...saved, tiles, history, moves, hintsUsed, elapsedSeconds, gameStatus,
    hint: gameStatus === 'playing' ? hint : null,
    // Saves from before this flag: a won game already ran its win effects.
    winHandled: typeof saved.winHandled === 'boolean' ? saved.winHandled : gameStatus === 'won',
  };
}

export function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

// Saved tiles are just [[r, c], ...] in tile-id order.
export const packTiles = (tiles) => tiles.map((t) => [t.r, t.c]);
export const unpackTiles = (start, rows) => start.map((t, i) => ({ ...t, r: rows[i][0], c: rows[i][1] }));
