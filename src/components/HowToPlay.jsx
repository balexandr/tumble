import { IconSwipe, IconTarget, IconBlock, IconStar } from './Icons';
import styles from './HowToPlay.module.css';

// Looping demo on a 4x4: only N moves. Swiped left, it slides until it
// hits U, finishing SUN.
const DEMO_BLOCK = [2, 1];
const DEMO_TILES = [
  { ch: 'S', r: 0, from: 0, to: 0 },
  { ch: 'U', r: 0, from: 1, to: 1 },
  { ch: 'N', r: 0, from: 3, to: 2 },
];

export default function HowToPlay({ onClose }) {
  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <h2 className={styles.title}>How to Play</h2>
        <p className={styles.intro}>
          Slide the letters, one at a time, until today&apos;s word reads left to right in any row.
        </p>

        <div className={styles.steps}>
          <div className={styles.step}>
            <span className={styles.stepIcon}><IconSwipe /></span>
            <div>
              <p className={styles.stepTitle}>Swipe a tile</p>
              <p className={styles.stepDesc}>It slides that way until it hits a wall, a block, or another tile. It can&apos;t stop halfway. On a keyboard, tap a tile and use the arrow keys.</p>
            </div>
          </div>
          <div className={styles.step}>
            <span className={styles.stepIcon}><IconBlock /></span>
            <div>
              <p className={styles.stepTitle}>Blocks never move</p>
              <p className={styles.stepDesc}>Blocks and other letters are your stoppers. Use them to park a letter exactly where you need it.</p>
            </div>
          </div>
          <div className={styles.step}>
            <span className={styles.stepIcon}><IconTarget /></span>
            <div>
              <p className={styles.stepTitle}>Spell it in a row</p>
              <p className={styles.stepDesc}>The word must sit in one row, left to right, letters touching. Columns don&apos;t count.</p>
            </div>
          </div>
          <div className={styles.step}>
            <span className={styles.stepIcon}><IconStar /></span>
            <div>
              <p className={styles.stepTitle}>Beat par</p>
              <p className={styles.stepDesc}>Par is the fewest moves possible. Undo is there, but every slide still counts.</p>
            </div>
          </div>
        </div>

        <div className={styles.example}>
          <p className={styles.exampleLabel}>Swipe N left to spell SUN</p>
          <div className={styles.demo}>
            {Array.from({ length: 16 }, (_, i) => {
              const r = Math.floor(i / 4), c = i % 4;
              const isBlock = r === DEMO_BLOCK[0] && c === DEMO_BLOCK[1];
              return <span key={i} className={isBlock ? styles.demoBlock : styles.demoWell} />;
            })}
            {DEMO_TILES.map((t) => (
              <span
                key={t.ch}
                className={styles.demoTile}
                style={{ '--r': t.r, '--from': t.from, '--to': t.to }}
              >
                {t.ch}
              </span>
            ))}
          </div>
        </div>

        <button className={styles.playButton} onClick={onClose}>
          Start playing
        </button>
      </div>
    </div>
  );
}
