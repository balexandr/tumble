import { useEffect, useRef, useState } from 'react';
import styles from './Tutorial.module.css';

// Swipeable onboarding cards. Shared across NoodleGames, see
// noodle_games/TUTORIAL_DESIGN.md. Each card: { demo, title, text }.
// A card's demo remounts when you land on it, so its animation starts over.
export default function Tutorial({ cards, onClose, cta = "Let's play" }) {
  const track = useRef(null);
  const [index, setIndex] = useState(0);
  const last = index === cards.length - 1;

  const go = (n) => {
    const el = track.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
  };

  const onScroll = () => {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') go(Math.min(index + 1, cards.length - 1));
      else if (e.key === 'ArrowLeft') go(Math.max(index - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, cards.length]);

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} role="dialog" aria-label="How to play" onClick={(e) => e.stopPropagation()}>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>

        <div
          className={styles.track}
          ref={track}
          onScroll={onScroll}
          tabIndex={0}
          role="group"
          aria-label={`How to play, card ${index + 1} of ${cards.length}. Swipe or use the arrow keys.`}
        >
          {cards.map((card, n) => (
            <section key={n} className={styles.card} aria-hidden={n !== index}>
              <div className={styles.stage} key={n === index ? 'on' : 'off'}>{card.demo}</div>
              <h2 className={styles.title}>{card.title}</h2>
              <p className={styles.text}>{card.text}</p>
            </section>
          ))}
        </div>

        <div className={styles.dots}>
          {cards.map((_, n) => (
            <button
              key={n}
              type="button"
              className={`${styles.dot} ${n === index ? styles.dotOn : ''}`}
              onClick={() => go(n)}
              aria-label={`Card ${n + 1} of ${cards.length}`}
            />
          ))}
        </div>

        <button type="button" className={styles.cta} onClick={() => (last ? onClose() : go(index + 1))}>
          {last ? cta : 'Next'}
        </button>
      </div>
    </div>
  );
}
