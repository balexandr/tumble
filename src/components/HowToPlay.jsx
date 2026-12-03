import { IconSwipe, IconTarget, IconBlock, IconStar, IconBulb } from './Icons';
import styles from './HowToPlay.module.css';

// Looping demo on a 4x4: N is dragged left one square, finishing SUN.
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
          Move the letters, one at a time, until today&apos;s word reads left to right in any row.
        </p>

        <div className={styles.steps}>
          <div className={styles.step}>
            <span className={styles.stepIcon}><IconSwipe /></span>
            <div>
              <p className={styles.stepTitle}>Drag a letter</p>
              <p className={styles.stepDesc}>Slide it along its row or column and drop it on any open square. Or tap a letter, then tap one of the dots. Each drop is one move.</p>
            </div>
          </div>
          <div className={styles.step}>
            <span className={styles.stepIcon}><IconBlock /></span>
            <div>
              <p className={styles.stepTitle}>Blocks get in the way</p>
              <p className={styles.stepDesc}>Letters can&apos;t pass through blocks or other letters, so plan the order you move them.</p>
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
              <p className={styles.stepDesc}>Par is the fewest moves possible. Undo is there, but every move still counts.</p>
            </div>
          </div>
        </div>

        <div className={styles.step} style={{ marginTop: -6, marginBottom: 14 }}>
          <span className={styles.stepIcon}><IconBulb size={20} /></span>
          <div>
            <p className={styles.stepTitle}>Stuck?</p>
            <p className={styles.stepDesc}>Tap the bulb for the best next move. Each hint adds one move.</p>
          </div>
        </div>

        <div className={styles.example}>
          <p className={styles.exampleLabel}>Drag N left to spell SUN</p>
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
