import { IconBulb, IconStar } from './Icons';
import Tutorial from './Tutorial';
import styles from './HowToPlay.module.css';

// 4x4 demo boards. Tiles are absolutely placed by --r/--from/--to.
function Board({ blocks, tiles, tileClass }) {
  return (
    <div className={styles.demo}>
      {Array.from({ length: 16 }, (_, i) => {
        const isBlock = blocks.some(([r, c]) => r === Math.floor(i / 4) && c === i % 4);
        return <span key={i} className={isBlock ? styles.demoBlock : styles.demoWell} />;
      })}
      {tiles.map((t) => (
        <span
          key={t.ch + t.r}
          className={`${styles.demoTile} ${t.moves ? tileClass : styles.still}`}
          style={{ '--r': t.r, '--from': t.from, '--to': t.to ?? t.from }}
        >
          {t.ch}
        </span>
      ))}
    </div>
  );
}

// N slides left one square, finishing SUN in the top row.
function SpellIt() {
  return (
    <Board
      blocks={[[2, 1]]}
      tileClass={styles.slide}
      tiles={[
        { ch: 'S', r: 0, from: 0, moves: true, to: 0 },
        { ch: 'U', r: 0, from: 1, moves: true, to: 1 },
        { ch: 'N', r: 0, from: 3, to: 2, moves: true },
      ]}
    />
  );
}

// A slides left, hits the block, and stops short.
function Blocked() {
  return (
    <Board
      blocks={[[1, 1], [3, 2]]}
      tileClass={styles.bump}
      tiles={[
        { ch: 'A', r: 1, from: 3, to: 2, moves: true },
        { ch: 'T', r: 3, from: 0 },
      ]}
    />
  );
}

function Par() {
  return (
    <div className={styles.parDemo}>
      <div className={styles.stat}>
        <span className={styles.statLabel}>Moves</span>
        <span className={styles.digits}><span className={styles.digitReel}>0 1 2 3</span></span>
      </div>
      <div className={styles.stat}>
        <span className={styles.statLabel}>Par</span>
        <span className={styles.digits}>3</span>
      </div>
      <span className={styles.parStar}><IconStar size={30} /></span>
      <span className={styles.bulb}><IconBulb size={18} /> +1</span>
    </div>
  );
}

export default function HowToPlay({ onClose }) {
  const cards = [
    { demo: <SpellIt />, title: 'Spell it in a row', text: 'Slide letters along rows or columns. Left to right wins.' },
    { demo: <Blocked />, title: 'Blocks stop you', text: "Letters can't pass blocks or each other." },
    { demo: <Par />, title: 'Beat par', text: 'Par is the fewest moves. Hints cost one move.' },
  ];
  return <Tutorial cards={cards} onClose={onClose} />;
}
