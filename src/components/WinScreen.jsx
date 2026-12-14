import { useState, useEffect } from 'react';
import { IconClose, IconCheckmark, IconShare, IconStar, IconLeaderboard, IconBulb } from './Icons';
import styles from './WinScreen.module.css';
import { formatTime, msUntilNextEtMidnight } from '../utils/game';
import { shareOrCopy } from '../utils/share';
import PlayNext from './PlayNext';

// Next puzzle drops at midnight New York time, wherever the player is.
function getTimeToMidnight() {
  const diff = msUntilNextEtMidnight();
  return {
    hours: Math.floor(diff / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
  };
}

function pad(n) { return String(n).padStart(2, '0'); }

const TITLES = { 3: 'Perfect', 2: 'Nicely done', 1: 'Solved' };

export default function WinScreen({ puzzle, puzzleNumber, moves, stars, hintsUsed, elapsedSeconds, generateShareText, stats, parPct, onDismiss, onViewLeaderboard, onWatchPar }) {
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState(getTimeToMidnight());
  const [showContent, setShowContent] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowContent(true), 120);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setCountdown(getTimeToMidnight()), 1000);
    return () => clearInterval(interval);
  }, []);

  const shareText = generateShareText();

  const handleShare = async () => {
    if (!(await shareOrCopy(shareText))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className={`${styles.overlay} ${showContent ? styles.visible : ''}`}>
      <div className={styles.modal}>
        <div className={styles.resultHeader}>
          <button className={styles.dismissBtn} onClick={onDismiss} aria-label="Close"><IconClose /></button>
          <span className={styles.starRow} aria-label={`${stars} of 3 stars`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={`${styles.star} ${i < stars ? styles.starOn : ''}`} style={{ animationDelay: `${150 + i * 120}ms` }}>
                <IconStar size={30} filled={i < stars} />
              </span>
            ))}
          </span>
          <h2 className={styles.title}>{TITLES[stars]}</h2>
          <p className={styles.subtitle}>
            Tumble #{puzzleNumber}: {puzzle.word}{hintsUsed ? ` · ${hintsUsed} hint${hintsUsed > 1 ? 's' : ''}` : ''}
          </p>
        </div>

        <div className={styles.metricsRow}>
          <div className={styles.metric}>
            <span className={styles.metricValue}>{moves}</span>
            <span className={styles.metricLabel}>Moves</span>
          </div>
          <div className={styles.metricDivider} />
          <div className={styles.metric}>
            <span className={styles.metricValue}>{puzzle.par}</span>
            <span className={styles.metricLabel}>Par</span>
          </div>
          <div className={styles.metricDivider} />
          <div className={styles.metric}>
            <span className={styles.metricValue}>{formatTime(elapsedSeconds)}</span>
            <span className={styles.metricLabel}>Time</span>
          </div>
        </div>

        <div className={styles.statsRow}>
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

        <div className={styles.sharePreview}>
          <p className={styles.sharePreviewLabel}>Share text</p>
          <div className={styles.sharePreviewBox}>
            {shareText.split('\n').map((line, i) => (
              <span key={i} className={styles.sharePreviewLine}>{line}</span>
            ))}
          </div>
        </div>

        <button
          className={`${styles.shareButton} ${copied ? styles.copied : ''}`}
          onClick={handleShare}
        >
          {copied ? <><IconCheckmark /> Copied to clipboard</> : <><IconShare /> Share your result</>}
        </button>

        {onWatchPar && (
          <button className={styles.leaderboardButton} onClick={onWatchPar}>
            <IconBulb size={16} /> Watch the {puzzle.par}-move par solution
          </button>
        )}

        <button className={styles.leaderboardButton} onClick={onViewLeaderboard}>
          <IconLeaderboard size={16} /> View today's leaderboard
        </button>

        <PlayNext current="tumble" />
        <div className={styles.countdown}>
          <span className={styles.countdownLabel}>Next puzzle in</span>
          <span className={styles.countdownTime}>
            {pad(countdown.hours)}:{pad(countdown.minutes)}:{pad(countdown.seconds)}
          </span>
        </div>
      </div>
    </div>
  );
}
