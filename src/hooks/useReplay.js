import { useState, useEffect, useMemo, useCallback } from 'react';
import { moveTo, findWin } from '../utils/engine';

// Timings (ms). Each step: cue (glow tile + ring target), then move.
const LEAD_IN = 600;
const CUE = 550;
const MOVE = 650;

// Plays the stored par solution on the board after a win: start position,
// then each move in order. Pure view state; never touches the saved game.
export function useReplay(model, solution) {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0); // moves applied so far
  const [cueing, setCueing] = useState(false);
  const [runId, setRunId] = useState(0);

  const total = solution?.length || 0;
  const done = active && step >= total;

  useEffect(() => {
    if (!active || step >= total) return;
    const t = setTimeout(() => {
      if (!cueing) setCueing(true);
      else { setCueing(false); setStep((s) => s + 1); }
    }, !cueing ? (step === 0 ? LEAD_IN : MOVE) : CUE);
    return () => clearTimeout(t);
  }, [active, step, cueing, total, runId]);

  const tiles = useMemo(() => {
    if (!active || !model) return null;
    let t = model.tiles;
    for (const [id, r, c] of solution.slice(0, step)) t = moveTo(t, id, r, c);
    return t;
  }, [active, model, solution, step]);

  const win = useMemo(() => (done && tiles ? findWin(tiles, model.word, model.size) : null), [done, tiles, model]);
  const next = active && cueing && step < total ? solution[step] : null;
  const cue = next ? { id: next[0], r: next[1], c: next[2] } : null;
  // Drives Board's settle animation on the tile that just landed.
  const prev = active && step > 0 ? solution[step - 1] : null;
  const lastMove = prev ? { kind: 'drop', id: prev[0], n: -step } : null;

  const start = useCallback(() => {
    setStep(0);
    setCueing(false);
    setActive(true);
    setRunId((n) => n + 1);
  }, []);
  const stop = useCallback(() => setActive(false), []);

  return { active, step, total, done, tiles, win, cue, lastMove, start, stop };
}
