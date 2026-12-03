import { useState, useCallback } from 'react';

const STATS_KEY = 'tumble-stats';

function getDefaultStats() {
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

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return getDefaultStats();
    const saved = JSON.parse(raw);
    return { ...getDefaultStats(), ...saved, stars: { ...getDefaultStats().stars, ...saved.stars } };
  } catch { return getDefaultStats(); }
}

function saveStats(stats) {
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch {}
}

function isConsecutiveDay(dateA, dateB) {
  if (!dateA || !dateB) return false;
  const diff = Math.abs(new Date(dateB) - new Date(dateA));
  return diff >= 86400000 && diff < 172800000;
}

export function starsFor(moves, par) {
  return moves <= par ? 3 : moves <= par + 3 ? 2 : 1;
}

export function useStats() {
  const [stats, setStats] = useState(loadStats);

  const recordGame = useCallback((dateKey, { moves, par, seconds }) => {
    setStats((prev) => {
      if (prev.lastCompletedDate === dateKey) return prev;
      const s = starsFor(moves, par);
      const next = { ...prev, stars: { ...prev.stars } };
      next.gamesPlayed += 1;
      next.stars[s] += 1;
      if (moves <= par) next.atPar += 1;
      if (next.bestTime === null || seconds < next.bestTime) next.bestTime = seconds;
      next.currentStreak = isConsecutiveDay(prev.lastCompletedDate, dateKey) ? prev.currentStreak + 1 : 1;
      next.maxStreak = Math.max(next.maxStreak, next.currentStreak);
      next.lastCompletedDate = dateKey;
      saveStats(next);
      return next;
    });
  }, []);

  // No fail state, so "par rate" is the meaningful percentage here.
  const parPct = stats.gamesPlayed > 0 ? Math.round((stats.atPar / stats.gamesPlayed) * 100) : 0;

  return { stats, parPct, recordGame };
}
