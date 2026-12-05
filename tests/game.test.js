import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  EPOCH, STORAGE_KEY, getTodayKey, puzzleNumberFor, starsFor, formatTime, buildShareText,
  contentFingerprint, loadState, saveState, packTiles, unpackTiles, addDays, msUntilNextEtMidnight,
} from '../src/utils/game';
import { toLeaderboardScore } from '../src/utils/leaderboardScore';

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe('getTodayKey', () => {
  it('uses the America/New_York calendar day', () => {
    // 03:00 UTC on Dec 5 is still Dec 4 in New York (UTC-5).
    expect(getTodayKey(new Date('2026-12-05T03:00:00Z'))).toBe('2026-12-04');
    expect(getTodayKey(new Date('2026-12-05T05:00:00Z'))).toBe('2026-12-05');
    // Summer (UTC-4).
    expect(getTodayKey(new Date('2027-07-01T03:59:00Z'))).toBe('2027-06-30');
    expect(getTodayKey(new Date('2027-07-01T04:00:00Z'))).toBe('2027-07-01');
  });
});

describe('puzzleNumberFor', () => {
  it('numbers the epoch as #1 and counts days from there', () => {
    expect(puzzleNumberFor(EPOCH)).toBe(1);
    expect(puzzleNumberFor('2026-12-04')).toBe(2);
    expect(puzzleNumberFor('2027-12-03')).toBe(366);
  });
  it('is not thrown off by the DST change', () => {
    expect(puzzleNumberFor('2027-03-15')).toBe(puzzleNumberFor('2027-03-14') + 1);
  });
});

describe('starsFor', () => {
  it('gives 3 at or under par, 2 up to par+3, else 1', () => {
    expect(starsFor(5, 6)).toBe(3);
    expect(starsFor(6, 6)).toBe(3);
    expect(starsFor(7, 6)).toBe(2);
    expect(starsFor(9, 6)).toBe(2);
    expect(starsFor(10, 6)).toBe(1);
  });
});

describe('formatTime', () => {
  it('formats mm:ss with zero padding', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(65)).toBe('01:05');
    expect(formatTime(3600)).toBe('60:00');
  });
});

describe('buildShareText', () => {
  it('matches the suite share format', () => {
    expect(buildShareText({ puzzleNumber: 2, moves: 8, par: 8, elapsedSeconds: 75, hintsUsed: 0 }))
      .toBe('Tumble #2 ⭐⭐⭐\n8 moves (par 8) • 01:15');
  });
  it('shows hint count and fewer stars over par', () => {
    expect(buildShareText({ puzzleNumber: 10, moves: 11, par: 7, elapsedSeconds: 5, hintsUsed: 2 }))
      .toBe('Tumble #10 ⭐☆☆\n11 moves (par 7) • 00:05 • 💡2');
  });
});

describe('toLeaderboardScore', () => {
  it('scores moves asc with seconds as tiebreak', () => {
    expect(toLeaderboardScore(9, 125)).toEqual({ score: 9, tiebreak: 125, scoreDisplay: '9 moves · 02:05' });
  });
});

describe('addDays', () => {
  it('crosses month, year and DST boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2027-03-14', 1)).toBe('2027-03-15');
  });
});

describe('msUntilNextEtMidnight', () => {
  const H = 3600000;
  const at = (iso) => msUntilNextEtMidnight(new Date(iso));
  it('counts to midnight New York time in winter (UTC-5)', () => {
    expect(at('2026-12-04T22:00:00Z')).toBe(7 * H); // 5pm ET
    expect(at('2026-12-05T04:59:59Z')).toBe(1000); // 11:59:59pm ET
    expect(at('2026-12-05T05:00:00Z')).toBe(24 * H); // just turned midnight
  });
  it('counts to midnight New York time in summer (UTC-4)', () => {
    expect(at('2027-07-01T16:00:00Z')).toBe(12 * H); // noon ET
    expect(at('2027-07-02T00:00:00Z')).toBe(4 * H); // 8pm ET
  });
  it('handles the short and long DST days', () => {
    // 2027-03-14 springs forward at 2am: noon-to-noon spans 23 hours.
    expect(at('2027-03-14T05:00:00Z')).toBe(23 * H);
    expect(at('2027-03-15T04:00:00Z')).toBe(24 * H); // first midnight on EDT
    // 2027-11-07 falls back: that day is 25 hours long.
    expect(at('2027-11-07T04:00:00Z')).toBe(25 * H);
  });
  it('is the same instant no matter where the viewer is', () => {
    // 10pm in Los Angeles on Dec 4 is already Dec 5, 1am in New York.
    expect(at('2026-12-05T06:00:00Z')).toBe(23 * H);
    // Midday in Tokyo on Dec 5 is 10pm Dec 4 in New York.
    expect(at('2026-12-05T03:00:00Z')).toBe(2 * H);
  });
});

describe('saved game state', () => {
  const puzzle = { size: 5, word: 'CAT', blocks: [[1, 1]], tiles: [['C', 0, 0], ['A', 2, 2], ['T', 4, 4]] };
  const fp = contentFingerprint(puzzle);
  const DAY = '2026-12-04';
  const base = { dateKey: DAY, fingerprint: fp, tiles: [[0, 1], [2, 2], [4, 4]], history: [[[0, 0], [2, 2], [4, 4]]], moves: 1, hintsUsed: 0, elapsedSeconds: 12, gameStatus: 'playing' };
  const raw = (obj) => localStorage.setItem(STORAGE_KEY, typeof obj === 'string' ? obj : JSON.stringify(obj));

  beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));

  it('fingerprint changes when the puzzle content changes', () => {
    expect(contentFingerprint({ ...puzzle, blocks: [[1, 2]] })).not.toBe(fp);
    expect(contentFingerprint({ ...puzzle })).toBe(fp);
  });

  it('round-trips a save for the same day and puzzle, hint included', () => {
    const state = { ...base, hint: { id: 2, r: 4, c: 3 }, winHandled: false };
    saveState(state);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(state));
    expect(loadState(DAY, puzzle)).toEqual(state);
  });

  it('loads older saves without hint or winHandled', () => {
    raw(base);
    expect(loadState(DAY, puzzle)).toMatchObject({ ...base, hint: null, winHandled: false });
    const won = { ...base, tiles: [[3, 0], [3, 1], [3, 2]], gameStatus: 'won' };
    raw(won);
    // A won save from before the flag already ran its win effects.
    expect(loadState(DAY, puzzle)).toMatchObject({ gameStatus: 'won', winHandled: true, hint: null });
  });

  it('ignores a save from another day or for different puzzle content', () => {
    raw({ ...base, dateKey: '2026-12-03' });
    expect(loadState(DAY, puzzle)).toBeNull();
    raw({ ...base, fingerprint: 'old' });
    expect(loadState(DAY, puzzle)).toBeNull();
  });

  it('returns null on missing or unparseable storage', () => {
    expect(loadState(DAY, puzzle)).toBeNull();
    raw('{not json');
    expect(loadState(DAY, puzzle)).toBeNull();
    raw('42');
    expect(loadState(DAY, puzzle)).toBeNull();
  });

  it.each([
    ['tiles missing', { tiles: undefined }],
    ['too few tiles', { tiles: [[0, 1], [2, 2]] }],
    ['tile off the board', { tiles: [[0, 1], [2, 2], [5, 0]] }],
    ['tile on a block', { tiles: [[1, 1], [2, 2], [4, 4]] }],
    ['two tiles on one cell', { tiles: [[2, 2], [2, 2], [4, 4]] }],
    ['non-integer cell', { tiles: [[0, 'x'], [2, 2], [4, 4]] }],
    ['history not an array', { history: 'oops' }],
    ['bad history entry', { history: [[[0, 0]]] }],
    ['negative moves', { moves: -1 }],
    ['fractional seconds', { elapsedSeconds: 1.5 }],
    ['unknown status', { gameStatus: 'lost' }],
    ['won but board not solved', { gameStatus: 'won' }],
    ['hint for a missing tile', { hint: { id: 9, r: 0, c: 0 } }],
    ['hint off the board', { hint: { id: 0, r: 0, c: 7 } }],
  ])('rejects a corrupt save: %s', (_, patch) => {
    raw({ ...base, ...patch });
    expect(loadState(DAY, puzzle)).toBeNull();
  });

  it('packs tiles to positions and unpacks onto the start tiles', () => {
    const start = [{ id: 0, ch: 'C', r: 0, c: 0 }, { id: 1, ch: 'A', r: 2, c: 2 }];
    const moved = [{ id: 0, ch: 'C', r: 0, c: 3 }, { id: 1, ch: 'A', r: 2, c: 2 }];
    expect(packTiles(moved)).toEqual([[0, 3], [2, 2]]);
    expect(unpackTiles(start, packTiles(moved))).toEqual(moved);
  });
});
