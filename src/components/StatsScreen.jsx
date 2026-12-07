import { IconClose, IconStar } from './Icons';
import styles from './StatsScreen.module.css';

export default function StatsScreen({ stats, parPct, onClose }) {
  const max = Math.max(1, ...Object.values(stats.stars));
  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2 className={styles.title}>Statistics</h2>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close"><IconClose /></button>
        </div>

        <div className={styles.statsGrid}>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{stats.gamesPlayed}</span>
            <span className={styles.statLabel}>Played</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{parPct}%</span>
            <span className={styles.statLabel}>At par</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{stats.currentStreak}</span>
            <span className={styles.statLabel}>Streak</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{stats.maxStreak}</span>
            <span className={styles.statLabel}>Best streak</span>
          </div>
        </div>

        <div className={styles.dist}>
          <p className={styles.distTitle}>Stars</p>
          {[3, 2, 1].map((n) => (
            <div key={n} className={styles.distRow}>
              <span className={styles.distStars} role="img" aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}>
                {[0, 1, 2].map((i) => <IconStar key={i} size={12} filled={i < n} />)}
              </span>
              <div className={styles.distTrack}>
                <div className={styles.distBar} style={{ width: `${Math.max(8, (stats.stars[n] / max) * 100)}%` }}>
                  {stats.stars[n]}
                </div>
              </div>
            </div>
          ))}
        </div>

        <button className={styles.doneButton} onClick={onClose}>Done</button>
      </div>
    </div>
  );
}
