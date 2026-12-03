import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import puzzles from '../data/puzzles.json';
import { slide, findWin, fromPuzzle } from '../utils/engine';

const STORAGE_KEY = 'tumble-game-state';
const EPOCH = '2026-12-03';

function getTodayKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
}

// A save only carries over if the puzzle content still matches (Mirror's
// stale-save lesson: never trust the date key alone).
function contentFingerprint(p) {
  return `${p.size}:${p.word}:${JSON.stringify(p.blocks)}:${JSON.stringify(p.tiles)}`;
}

function loadState(dateKey, fingerprint) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || saved.dateKey !== dateKey || saved.fingerprint !== fingerprint) return null;
    return saved;
  } catch { return null; }
}

function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

const pack = (tiles) => tiles.map((t) => [t.r, t.c]);
const unpack = (start, rows) => start.map((t, i) => ({ ...t, r: rows[i][0], c: rows[i][1], dist: 0 }));

export function useGameState() {
  const dateKey = getTodayKey();
  const puzzle = puzzles[dateKey] || null;
  const puzzleNumber = Math.floor((new Date(dateKey) - new Date(EPOCH)) / 86400000) + 1;
  const fingerprint = puzzle ? contentFingerprint(puzzle) : null;
  const model = useMemo(() => (puzzle ? fromPuzzle(puzzle) : null), [puzzle]);

  const [tiles, setTiles] = useState(() => model?.tiles || []);
  const [history, setHistory] = useState([]);
  const [moves, setMoves] = useState(0);
  const [lastMove, setLastMove] = useState(null); // { id, dir, n, moved } drives the slide/land animation
  const [selected, setSelected] = useState(null); // tile id the arrow keys move
  const [gameStatus, setGameStatus] = useState('playing');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const elapsedRef = useRef(0);
  const nRef = useRef(0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!model) { setInitialized(true); return; }
    const saved = loadState(dateKey, fingerprint);
    if (saved) {
      setTiles(unpack(model.tiles, saved.tiles));
      setHistory(saved.history || []);
      setMoves(saved.moves || 0);
      setGameStatus(saved.gameStatus || 'playing');
      elapsedRef.current = saved.elapsedSeconds || 0;
      setElapsedSeconds(elapsedRef.current);
      if (saved.gameStatus !== 'won' && saved.moves > 0) setTimerRunning(true);
    } else {
      setTiles(model.tiles);
    }
    setInitialized(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey]);

  useEffect(() => {
    if (!initialized || !model) return;
    saveState({ dateKey, fingerprint, tiles: pack(tiles), history, moves, gameStatus, elapsedSeconds });
  }, [tiles, history, moves, gameStatus, elapsedSeconds, initialized, dateKey, fingerprint, model]);

  const win = useMemo(
    () => (model && tiles.length ? findWin(tiles, model.word, model.size) : null),
    [model, tiles],
  );

  useEffect(() => {
    if (win && gameStatus === 'playing') {
      setGameStatus('won');
      setTimerRunning(false);
    }
  }, [win, gameStatus]);

  // Slide one tile. Returns true if it moved; a blocked slide costs nothing.
  const move = useCallback((dir, id = selected) => {
    if (!model || gameStatus !== 'playing' || id == null) return false;
    setSelected(id);
    const { tiles: next, moved } = slide(tiles, id, dir, model.size, model.blocks);
    nRef.current += 1;
    setLastMove({ id, dir, n: nRef.current, moved });
    if (!moved) return false;
    setHistory((h) => [...h, pack(tiles)]);
    setTiles(next);
    setMoves((m) => m + 1);
    setTimerRunning(true);
    return true;
  }, [model, tiles, gameStatus, selected]);

  // Undo and reset never refund moves: the counter is every slide you made,
  // otherwise undo-spam would make par free.
  const undo = useCallback(() => {
    if (gameStatus !== 'playing' || !history.length) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setTiles(unpack(model.tiles, prev));
    nRef.current += 1;
    setLastMove({ dir: 'undo', n: nRef.current, moved: true });
  }, [gameStatus, history, model]);

  const reset = useCallback(() => {
    if (gameStatus !== 'playing' || !history.length) return;
    setHistory([]);
    setTiles(model.tiles);
    nRef.current += 1;
    setLastMove({ dir: 'reset', n: nRef.current, moved: true });
  }, [gameStatus, history, model]);

  const stars = !puzzle ? 0 : moves <= puzzle.par ? 3 : moves <= puzzle.par + 3 ? 2 : 1;

  const generateShareText = useCallback(() => {
    if (!puzzle || gameStatus !== 'won') return '';
    const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
    const ss = String(elapsedSeconds % 60).padStart(2, '0');
    const starRow = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    return `Tumble #${puzzleNumber} ${starRow}\n${moves} moves (par ${puzzle.par}) • ${mm}:${ss}`;
  }, [puzzle, gameStatus, elapsedSeconds, puzzleNumber, moves, stars]);

  return {
    puzzle,
    model,
    dateKey,
    puzzleNumber,
    initialized,
    tiles,
    move,
    selected: gameStatus === 'playing' ? selected : null,
    setSelected,
    undo,
    reset,
    canUndo: history.length > 0,
    moves,
    stars,
    lastMove,
    win,
    gameStatus,
    elapsedSeconds,
    timerRunning,
    generateShareText,
  };
}
