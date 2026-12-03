// Runs the hint search off the main thread so the board never freezes.
// 1) exact best move if found quickly, 2) a fast good line (weighted A*),
// 3) one-move lookahead that always answers. Budgets are small on purpose:
// a big search on a scrambled 6x6 board can eat gigabytes.
import { fastSolve } from './fastSolve';
import { greedyMove } from './greedyHint';

self.onmessage = (e) => {
  const board = e.data;
  const res =
    fastSolve(board, 20, { maxExpand: 20000 }) ||
    fastSolve(board, 40, { maxExpand: 30000, weight: 3 });
  self.postMessage(res && res.path.length ? res.path[0] : greedyMove(board));
};
