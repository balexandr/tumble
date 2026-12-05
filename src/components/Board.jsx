import { useRef, useState } from 'react';
import { key } from '../utils/engine';
import styles from './Board.module.css';

const AXIS_LOCK_PX = 6;
const GAP_PX = 6; // keep in sync with --gap in Board.module.css

// Drag a letter along its row or column and drop it on any open cell.
// Tap a letter to select it: dots show where it can go, tap a dot to move.
export default function Board({ model, tiles, lastMove, win, selected, hint, reachOf, gameStatus, onDrop, onSelect, slow = false }) {
  const { size, blocks, word } = model;
  const playing = gameStatus === 'playing';
  const drag = useRef(null);
  const [dragView, setDragView] = useState(null); // { id, dx, dy, target: [r, c] | null }

  const active = dragView?.id ?? selected;
  const reach = playing && active != null ? reachOf(active) : [];
  const reachSet = new Set(reach.map(([r, c]) => key(r, c)));

  const startDrag = (e, t) => {
    if (!playing) return;
    e.stopPropagation();
    onSelect(t.id);
    const cell = e.currentTarget.getBoundingClientRect().width + GAP_PX;
    const cells = reachOf(t.id);
    const ext = { left: 0, right: 0, up: 0, down: 0 };
    for (const [r, c] of cells) {
      if (r === t.r && c < t.c) ext.left = Math.max(ext.left, t.c - c);
      if (r === t.r && c > t.c) ext.right = Math.max(ext.right, c - t.c);
      if (c === t.c && r < t.r) ext.up = Math.max(ext.up, t.r - r);
      if (c === t.c && r > t.r) ext.down = Math.max(ext.down, r - t.r);
    }
    drag.current = { t, x: e.clientX, y: e.clientY, cell, ext, axis: null };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const moveDrag = (e) => {
    const d = drag.current;
    if (!d) return;
    let dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_LOCK_PX) return;
      d.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (d.axis === 'x') {
      dx = Math.max(-d.ext.left * d.cell, Math.min(d.ext.right * d.cell, dx));
      dy = 0;
    } else {
      dy = Math.max(-d.ext.up * d.cell, Math.min(d.ext.down * d.cell, dy));
      dx = 0;
    }
    const sc = Math.round(dx / d.cell), sr = Math.round(dy / d.cell);
    const target = sc || sr ? [d.t.r + sr, d.t.c + sc] : null;
    d.target = target;
    setDragView({ id: d.t.id, dx, dy, target });
  };

  const endDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.target) onDrop(d.t.id, d.target[0], d.target[1]);
    setDragView(null);
  };

  const winCells = new Set();
  if (win) for (let i = 0; i < word.length; i++) winCells.add(key(win.row, win.col + i));
  const quick = lastMove && (lastMove.kind === 'undo' || lastMove.kind === 'reset');
  const dropTarget = dragView?.target ? key(...dragView.target) : null;
  const hintTarget = hint ? key(hint.r, hint.c) : null;

  return (
    <div className={styles.wrap}>
      <div
        className={`${styles.board} ${!playing ? styles.boardWon : ''}`}
        style={{ '--n': size }}
        onPointerDown={() => playing && onSelect(null)}
      >
        <div className={styles.field}>
          {Array.from({ length: size * size }, (_, i) => {
            const r = Math.floor(i / size), c = i % size;
            const k = key(r, c);
            if (blocks.has(k)) return <div key={i} className={styles.block} />;
            const canGo = reachSet.has(k);
            return (
              <div
                key={i}
                className={[
                  styles.well,
                  canGo ? styles.reach : '',
                  k === dropTarget ? styles.dropTarget : '',
                  k === hintTarget ? styles.hintTarget : '',
                ].join(' ')}
                onPointerDown={(e) => {
                  if (!canGo || dragView) return;
                  e.stopPropagation();
                  onDrop(active, r, c);
                }}
              />
            );
          })}

          {tiles.map((t) => {
            const dragging = dragView?.id === t.id;
            const mine = lastMove && lastMove.id === t.id;
            const landed = mine && lastMove.kind === 'drop' && !dragging;
            const bumped = mine && lastMove.kind === 'blocked';
            const winIdx = winCells.has(key(t.r, t.c)) ? t.c - win.col : -1;
            const anim = landed ? styles.settle : bumped ? styles[`bump_${lastMove.dir}`] : '';
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={playing ? 0 : -1}
                aria-label={`Tile ${t.ch}, row ${t.r + 1}, column ${t.c + 1}${selected === t.id ? ', selected' : ''}`}
                className={[
                  styles.tile,
                  selected === t.id ? styles.selected : '',
                  dragging ? styles.dragging : '',
                  hint?.id === t.id ? styles.hintTile : '',
                ].join(' ')}
                style={{
                  '--r': t.r,
                  '--c': t.c,
                  '--dx': dragging ? `${dragView.dx}px` : '0px',
                  '--dy': dragging ? `${dragView.dy}px` : '0px',
                  transitionDuration: slow ? '420ms' : quick ? '220ms' : '200ms',
                }}
                onPointerDown={(e) => startDrag(e, t)}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onFocus={() => playing && onSelect(t.id)}
              >
                <div
                  key={anim ? `${t.id}-${lastMove.n}` : t.id}
                  className={`${styles.face} ${anim} ${winIdx >= 0 ? styles.win : ''}`}
                  style={{ animationDelay: winIdx >= 0 ? `${200 + winIdx * 90}ms` : '0ms' }}
                >
                  {t.ch}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
