import { describe, it, expect, vi } from 'vitest';
import { applyGame, getDefaultStats, isConsecutiveDay, loadStats, expireStreak } from '../src/hooks/useStats';

describe('isConsecutiveDay', () => {
  it('is true only for adjacent dates', () => {
    expect(isConsecutiveDay('2026-12-03', '2026-12-04')).toBe(true);
    expect(isConsecutiveDay('2026-12-31', '2027-01-01')).toBe(true);
    expect(isConsecutiveDay('2026-12-03', '2026-12-05')).toBe(false);
    expect(isConsecutiveDay('2026-12-03', '2026-12-03')).toBe(false);
    expect(isConsecutiveDay(null, '2026-12-03')).toBe(false);
  });
});

describe('applyGame', () => {
  it('records a first win', () => {
    const s = applyGame(getDefaultStats(), '2026-12-03', { moves: 7, par: 7, seconds: 90 });
    expect(s).toMatchObject({
      gamesPlayed: 1, currentStreak: 1, maxStreak: 1, atPar: 1,
      stars: { 1: 0, 2: 0, 3: 1 }, bestTime: 90, lastCompletedDate: '2026-12-03',
    });
  });

  it('extends the streak on consecutive days and keeps the best time', () => {
    let s = applyGame(getDefaultStats(), '2026-12-03', { moves: 7, par: 7, seconds: 90 });
    s = applyGame(s, '2026-12-04', { moves: 10, par: 8, seconds: 120 });
    expect(s).toMatchObject({ gamesPlayed: 2, currentStreak: 2, maxStreak: 2, atPar: 1, bestTime: 90 });
    expect(s.stars).toEqual({ 1: 0, 2: 1, 3: 1 });
  });

  it('resets the streak after a missed day but keeps the max', () => {
    let s = applyGame(getDefaultStats(), '2026-12-03', { moves: 7, par: 7, seconds: 90 });
    s = applyGame(s, '2026-12-04', { moves: 7, par: 7, seconds: 90 });
    s = applyGame(s, '2026-12-06', { moves: 20, par: 7, seconds: 30 });
    expect(s).toMatchObject({ currentStreak: 1, maxStreak: 2, bestTime: 30 });
    expect(s.stars[1]).toBe(1);
  });

  it('ignores a second win on the same day and does not mutate input', () => {
    const first = applyGame(getDefaultStats(), '2026-12-03', { moves: 7, par: 7, seconds: 90 });
    const snapshot = JSON.stringify(first);
    expect(applyGame(first, '2026-12-03', { moves: 1, par: 7, seconds: 1 })).toBe(first);
    applyGame(first, '2026-12-04', { moves: 7, par: 7, seconds: 1 });
    expect(JSON.stringify(first)).toBe(snapshot);
  });
});

describe('expireStreak', () => {
  const stats = { ...getDefaultStats(), currentStreak: 4, maxStreak: 9, lastCompletedDate: '2026-12-03' };
  it('keeps the streak when the last win was today or yesterday', () => {
    expect(expireStreak(stats, '2026-12-03')).toBe(stats);
    expect(expireStreak(stats, '2026-12-04')).toBe(stats);
  });
  it('shows 0 once a day has been missed, leaving maxStreak alone', () => {
    const out = expireStreak(stats, '2026-12-05');
    expect(out).toMatchObject({ currentStreak: 0, maxStreak: 9, lastCompletedDate: '2026-12-03' });
    expect(stats.currentStreak).toBe(4);
  });
  it('handles month boundaries and fresh stats', () => {
    expect(expireStreak({ ...stats, lastCompletedDate: '2026-12-31' }, '2027-01-01').currentStreak).toBe(4);
    expect(expireStreak(getDefaultStats(), '2027-01-01')).toEqual(getDefaultStats());
  });
  it('the next win after an expired streak starts again at 1', () => {
    const s2 = applyGame(expireStreak(stats, '2026-12-08'), '2026-12-08', { moves: 5, par: 5, seconds: 10 });
    expect(s2).toMatchObject({ currentStreak: 1, maxStreak: 9 });
  });
});

describe('loadStats', () => {
  const withStore = (value) => vi.stubGlobal('localStorage', { getItem: () => value });

  it('fills missing fields from defaults and survives corrupt data', () => {
    withStore(JSON.stringify({ gamesPlayed: 4, stars: { 3: 2 } }));
    expect(loadStats()).toMatchObject({ gamesPlayed: 4, currentStreak: 0, stars: { 1: 0, 2: 0, 3: 2 } });
    withStore('{bad');
    expect(loadStats()).toEqual(getDefaultStats());
    withStore('null');
    expect(loadStats()).toEqual(getDefaultStats());
    vi.unstubAllGlobals();
  });

  it('drops fields with the wrong shape', () => {
    withStore(JSON.stringify({ gamesPlayed: '7', currentStreak: -2, maxStreak: 3, stars: null, bestTime: 'x', lastCompletedDate: 12 }));
    expect(loadStats()).toEqual({ ...getDefaultStats(), maxStreak: 3 });
    vi.unstubAllGlobals();
  });
});
