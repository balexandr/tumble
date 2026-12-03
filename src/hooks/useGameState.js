import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import puzzles from '../data/puzzles.json';
import { reachable, moveTo, findWin, fromPuzzle, stateKey, DIRS } from '../utils/engine';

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
  const [lastMove, setLastMove] = useState(null); // { kind, id, dir, n } drives animations
  const [hint, setHint] = useState(null); // { id, r, c } suggested next drop
  const [hintsUsed, setHintsUsed] = useState(0);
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
      setHintsUsed(saved.hintsUsed || 0);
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
    saveState({ dateKey, fingerprint, tiles: pack(tiles), history, moves, hintsUsed, gameStatus, elapsedSeconds });
  }, [tiles, history, moves, hintsUsed, gameStatus, elapsedSeconds, initialized, dateKey, fingerprint, model]);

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

  const reachOf = useCallback(
    (id) => (model && id != null ? reachable(tiles, id, model.size, model.blocks) : []),
    [model, tiles],
  );

  // Drop tile `id` on (r, c), any open cell along its row or column.
  // `merge` folds consecutive arrow-key steps of the same tile in the same
  // direction into one move, so the keyboard costs the same as one drag.
  const drop = useCallback((id, r, c, { merge = false, dir = null } = {}) => {
    if (!model || gameStatus !== 'playing' || id == null) return false;
    if (!reachOf(id).some(([rr, cc]) => rr === r && cc === c)) return false;
    setSelected(id);
    setHint(null);
    const continuing = merge && lastMove && lastMove.kind === 'step' && lastMove.id === id && lastMove.dir === dir;
    if (!continuing) {
      setHistory((h) => [...h, pack(tiles)]);
      setMoves((m) => m + 1);
    }
    setTiles(moveTo(tiles, id, r, c));
    nRef.current += 1;
    setLastMove({ kind: merge ? 'step' : 'drop', id, dir, n: nRef.current });
    setTimerRunning(true);
    return true;
  }, [model, gameStatus, reachOf, lastMove, tiles]);

  // Arrow keys: move the selected tile one cell.
  const step = useCallback((dir) => {
    if (!model || gameStatus !== 'playing') return;
    const id = selected ?? tiles[0]?.id;
    const t = tiles.find((x) => x.id === id);
    const [dr, dc] = DIRS[dir];
    if (!drop(id, t.r + dr, t.c + dc, { merge: true, dir })) {
      setSelected(id);
      nRef.current += 1;
      setLastMove({ kind: 'blocked', id, dir, n: nRef.current });
    }
  }, [model, gameStatus, selected, tiles, drop]);

  // Best next move from the current board. Costs one move, so hints can't
  // carry anyone to the top of the leaderboard.
  const [hintLoading, setHintLoading] = useState(false);
  const workerRef = useRef(null);
  useEffect(() => () => workerRef.current?.terminate(), []);

  const applyHint = useCallback((id, r, c) => {
    setHint({ id, r, c });
    setSelected(id);
    setHintsUsed((h) => h + 1);
    setMoves((m) => m + 1);
    setTimerRunning(true);
  }, []);

  const requestHint = useCallback(() => {
    if (!model || gameStatus !== 'playing' || hintLoading) return;
    if (hint) return; // one hint at a time; it clears when you move
    // Fast path: still on the stored optimal line? Next step is the hint.
    const here = stateKey(tiles);
    let line = model.tiles;
    for (const [id, r, c] of puzzle.solution) {
      if (stateKey(line) === here) { applyHint(id, r, c); return; }
      line = moveTo(line, id, r, c);
    }
    // Otherwise search in a worker.
    const order = [...tiles].sort((x, y) => x.id - y.id);
    workerRef.current ||= new Worker(new URL('../utils/hintWorker.js', import.meta.url), { type: 'module' });
    setHintLoading(true);
    workerRef.current.onmessage = (e) => {
      setHintLoading(false);
      if (e.data) applyHint(order[e.data[0]].id, e.data[1], e.data[2]);
    };
    workerRef.current.postMessage({
      size: model.size,
      word: model.word,
      blocks: [...model.blocks].map((k) => k.split(',').map(Number)),
      tiles: order.map(({ ch, r, c }) => ({ ch, r, c })),
    });
  }, [model, gameStatus, hintLoading, hint, tiles, puzzle, applyHint]);

  // Undo and reset never refund moves: the counter is every slide you made,
  // otherwise undo-spam would make par free.
  const undo = useCallback(() => {
    if (gameStatus !== 'playing' || !history.length) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setTiles(unpack(model.tiles, prev));
    setHint(null);
    nRef.current += 1;
    setLastMove({ kind: 'undo', n: nRef.current });
  }, [gameStatus, history, model]);

  const reset = useCallback(() => {
    if (gameStatus !== 'playing' || !history.length) return;
    setHistory([]);
    setTiles(model.tiles);
    setHint(null);
    nRef.current += 1;
    setLastMove({ kind: 'reset', n: nRef.current });
  }, [gameStatus, history, model]);

  const stars = !puzzle ? 0 : moves <= puzzle.par ? 3 : moves <= puzzle.par + 3 ? 2 : 1;

  const generateShareText = useCallback(() => {
    if (!puzzle || gameStatus !== 'won') return '';
    const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
    const ss = String(elapsedSeconds % 60).padStart(2, '0');
    const starRow = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    const hints = hintsUsed ? ` • 💡${hintsUsed}` : '';
    return `Tumble #${puzzleNumber} ${starRow}\n${moves} moves (par ${puzzle.par}) • ${mm}:${ss}${hints}`;
  }, [puzzle, gameStatus, elapsedSeconds, puzzleNumber, moves, stars, hintsUsed]);

  return {
    puzzle,
    model,
    dateKey,
    puzzleNumber,
    initialized,
    tiles,
    drop,
    step,
    reachOf,
    hint: gameStatus === 'playing' ? hint : null,
    requestHint,
    hintLoading,
    hintsUsed,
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
