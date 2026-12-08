import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import puzzles from '../data/puzzles.json';
import { reachable, moveTo, findWin, fromPuzzle, stateKey, DIRS } from '../utils/engine';
import {
  puzzleNumberFor, starsFor, buildShareText, contentFingerprint,
  loadState, saveState, packTiles, unpackTiles,
} from '../utils/game';

// One day's game. App remounts this per dateKey (see useTodayKey), so all
// state below starts fresh for a new day: today's save if there is one,
// otherwise the untouched puzzle.
export function useGameState(dateKey) {
  const puzzle = puzzles[dateKey] || null;
  const puzzleNumber = puzzleNumberFor(dateKey);
  const fingerprint = puzzle ? contentFingerprint(puzzle) : null;
  const model = useMemo(() => (puzzle ? fromPuzzle(puzzle) : null), [puzzle]);
  const [saved] = useState(() => (puzzle ? loadState(dateKey, puzzle) : null));

  const [tiles, setTiles] = useState(() => (saved ? unpackTiles(model.tiles, saved.tiles) : model?.tiles || []));
  const [history, setHistory] = useState(() => saved?.history || []);
  const [moves, setMoves] = useState(() => saved?.moves || 0);
  const [lastMove, setLastMove] = useState(null); // { kind, id, dir, n } drives animations
  const [hint, setHint] = useState(() => saved?.hint || null); // { id, r, c } suggested next drop
  const [hintsUsed, setHintsUsed] = useState(() => saved?.hintsUsed || 0);
  const [selected, setSelected] = useState(() => saved?.hint?.id ?? null); // tile id the arrow keys move
  const [gameStatus, setGameStatus] = useState(() => saved?.gameStatus || 'playing');
  const [winHandled, setWinHandled] = useState(() => saved?.winHandled || false); // win side effects already ran
  const [elapsedSeconds, setElapsedSeconds] = useState(() => saved?.elapsedSeconds || 0);
  const [timerRunning, setTimerRunning] = useState(() => !!puzzle && saved?.gameStatus !== 'won'); // runs from page open

  const elapsedRef = useRef(elapsedSeconds);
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
    if (!model) return;
    saveState({
      dateKey, fingerprint, tiles: packTiles(tiles), history, moves, hintsUsed,
      hint: gameStatus === 'playing' ? hint : null, gameStatus, winHandled, elapsedSeconds,
    });
  }, [tiles, history, moves, hintsUsed, hint, gameStatus, winHandled, elapsedSeconds, dateKey, fingerprint, model]);

  const markWinHandled = useCallback(() => setWinHandled(true), []);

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
      setHistory((h) => [...h, packTiles(tiles)]);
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
    setTiles(unpackTiles(model.tiles, prev));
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

  const stars = puzzle ? starsFor(moves, puzzle.par) : 0;

  const generateShareText = useCallback(() => {
    if (!puzzle || gameStatus !== 'won') return '';
    return buildShareText({ puzzleNumber, moves, par: puzzle.par, elapsedSeconds, hintsUsed });
  }, [puzzle, gameStatus, elapsedSeconds, puzzleNumber, moves, hintsUsed]);

  return {
    puzzle,
    model,
    dateKey,
    puzzleNumber,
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
    winHandled,
    markWinHandled,
    elapsedSeconds,
    timerRunning,
    generateShareText,
  };
}
