import { useState, useCallback, useEffect } from 'react';
import { starsFor, addDays } from '../utils/game';
import { syncStats, mergeStats } from '../lib/statsSync';

const STATS_KEY = 'tumble-stats';

export function getDefaultStats() {
  return {
    gamesPlayed: 0,
    currentStreak: 0,
    maxStreak: 0,
    atPar: 0,
    stars: { 1: 0, 2: 0, 3: 0 },
    bestTime: null,
    lastCompletedDate: null,
  };
}

const COUNT_FIELDS = ['gamesPlayed', 'currentStreak', 'maxStreak', 'atPar'];
const isCount = (v) => Number.isInteger(v) && v >= 0;

// Merges a save over the defaults; any field with the wrong shape falls
// back to its default instead of breaking the stats screen.
export function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    const stats = getDefaultStats();
    if (!saved || typeof saved !== 'object') return stats;
    for (const f of COUNT_FIELDS) if (isCount(saved[f])) stats[f] = saved[f];
    for (const n of [1, 2, 3]) if (isCount(saved.stars?.[n])) stats.stars[n] = saved.stars[n];
    if (isCount(saved.bestTime)) stats.bestTime = saved.bestTime;
    if (typeof saved.lastCompletedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved.lastCompletedDate)) {
      stats.lastCompletedDate = saved.lastCompletedDate;
    }
    return stats;
  } catch { return getDefaultStats(); }
}

// A streak survives only if the last win was today or yesterday (ET).
// maxStreak is never touched.
export function expireStreak(stats, todayKey) {
  const last = stats.lastCompletedDate;
  if (!stats.currentStreak || last === todayKey || last === addDays(todayKey, -1)) return stats;
  return { ...stats, currentStreak: 0 };
}

function saveStats(stats) {
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch {}
}

export function isConsecutiveDay(dateA, dateB) {
  if (!dateA || !dateB) return false;
  const diff = Math.abs(new Date(dateB) - new Date(dateA));
  return diff >= 86400000 && diff < 172800000;
}

// Pure: stats after a win on `dateKey`. A second win on the same day is a no-op.
export function applyGame(prev, dateKey, { moves, par, seconds }) {
  if (prev.lastCompletedDate === dateKey) return prev;
  const next = { ...prev, stars: { ...prev.stars } };
  next.gamesPlayed += 1;
  next.stars[starsFor(moves, par)] += 1;
  if (moves <= par) next.atPar += 1;
  if (next.bestTime === null || seconds < next.bestTime) next.bestTime = seconds;
  next.currentStreak = isConsecutiveDay(prev.lastCompletedDate, dateKey) ? prev.currentStreak + 1 : 1;
  next.maxStreak = Math.max(next.maxStreak, next.currentStreak);
  next.lastCompletedDate = dateKey;
  return next;
}

export function useStats(todayKey) {
  const [stats, setStats] = useState(() => {
    const loaded = loadStats();
    const current = expireStreak(loaded, todayKey);
    if (current !== loaded) saveStats(current);
    return current;
  });

  // Signed in: fold in this game's account history so streaks follow the
  // player across devices (hub STATS_SYNC_DESIGN.md).
  useEffect(() => {
    let live = true;
    syncStats('tumble').then((server) => {
      if (!live || !server) return;
      setStats((prev) => {
        const next = mergeStats(prev, server);
        if (next !== prev) saveStats(next);
        return next;
      });
    });
    return () => { live = false; };
  }, []);

  const recordGame = useCallback((dateKey, result) => {
    setStats((prev) => {
      const next = applyGame(prev, dateKey, result);
      if (next !== prev) saveStats(next);
      return next;
    });
  }, []);

  // No fail state, so "par rate" is the meaningful percentage here.
  const parPct = stats.gamesPlayed > 0 ? Math.round((stats.atPar / stats.gamesPlayed) * 100) : 0;

  return { stats, parPct, recordGame };
}
