import { useRef } from 'react';
import { key } from '../utils/engine';
import styles from './Board.module.css';

const SWIPE_PX = 18;

// Long slides take a little longer, but never feel sluggish.
const slideMs = (dist) => Math.min(110 + dist * 45, 320);

// Swipe a tile to slide it. A tap just selects it (arrow keys then move
// it), and a swipe on empty board space moves whichever tile is selected.
export default function Board({ model, tiles, lastMove, win, selected, gameStatus, onMove, onSelect }) {
  const swipe = useRef(null);
  const { size, blocks, word } = model;
  const playing = gameStatus === 'playing';

  const begin = (e, id) => {
    if (!playing) return;
    if (id != null) onSelect(id);
    swipe.current = { x: e.clientX, y: e.clientY, id: id ?? selected, fired: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const track = (e) => {
    const s = swipe.current;
    if (!s || s.fired || s.id == null) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    s.fired = true;
    onMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), s.id);
  };
  const end = () => { swipe.current = null; };

  const winCells = new Set();
  if (win) for (let i = 0; i < word.length; i++) winCells.add(key(win.row, win.col + i));
  const isUndo = lastMove && (lastMove.dir === 'undo' || lastMove.dir === 'reset');

  return (
    <div className={styles.wrap}>
      <div
        className={`${styles.board} ${!playing ? styles.boardWon : ''}`}
        style={{ '--n': size }}
        onPointerDown={(e) => begin(e, null)}
        onPointerMove={track}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className={styles.field}>
          {Array.from({ length: size * size }, (_, i) => {
            const r = Math.floor(i / size), c = i % size;
            return <div key={i} className={blocks.has(key(r, c)) ? styles.block : styles.well} />;
          })}

          {tiles.map((t) => {
            const mine = lastMove && lastMove.id === t.id;
            const ms = isUndo ? 220 : slideMs(t.dist || 0);
            const landed = mine && lastMove.moved && t.dist > 0;
            const bumped = mine && !lastMove.moved;
            const winIdx = winCells.has(key(t.r, t.c)) ? t.c - win.col : -1;
            const anim = landed ? styles[`land_${lastMove.dir}`] : bumped ? styles[`bump_${lastMove.dir}`] : '';
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={playing ? 0 : -1}
                aria-label={`Tile ${t.ch}, row ${t.r + 1}, column ${t.c + 1}${selected === t.id ? ', selected' : ''}`}
                className={`${styles.tile} ${selected === t.id ? styles.selected : ''}`}
                style={{ '--r': t.r, '--c': t.c, transitionDuration: `${ms}ms` }}
                onPointerDown={(e) => { e.stopPropagation(); begin(e, t.id); }}
                onPointerMove={track}
                onPointerUp={end}
                onPointerCancel={end}
                onFocus={() => playing && onSelect(t.id)}
              >
                <div
                  key={anim ? `${t.id}-${lastMove.n}` : t.id}
                  className={`${styles.face} ${anim} ${winIdx >= 0 ? styles.win : ''}`}
                  style={{ animationDelay: winIdx >= 0 ? `${200 + winIdx * 90}ms` : landed ? `${Math.round(ms * 0.8)}ms` : '0ms' }}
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
