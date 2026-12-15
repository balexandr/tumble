import { useState, useEffect, useRef } from 'react';
import { useGameState } from './hooks/useGameState';
import { useStats } from './hooks/useStats';
import { useReplay } from './hooks/useReplay';
import { useTodayKey } from './hooks/useTodayKey';
import Board from './components/Board';
import WinScreen from './components/WinScreen';
import HowToPlay from './components/HowToPlay';
import StatsScreen from './components/StatsScreen';
import LeaderboardPanel from './components/LeaderboardPanel';
import styles from './App.module.css';
import { GameLogo } from './components/GameLogo';
import { NoodleLogoIcon } from './components/NoodleLogo';
import { recordTodayShare, getCompletedTodayCount, buildShareAllText, TOTAL_GAMES } from './utils/shareAll';
import { toLeaderboardScore } from './utils/leaderboardScore';
import { fetchTodayBoard, findMyRow, wouldQualify } from './utils/leaderboard';
import { IconCheckmark, IconShare, IconLeaderboard, IconUndo, IconReset, IconSwipe, IconBulb } from './components/Icons';
import { recordHistory } from './lib/history';
import { formatTime } from './utils/game';
import { shareOrCopy } from './utils/share';
import Presence from './components/Presence';
import { haptic } from './utils/haptics';
import BugReport from './components/BugReport';
import { useShareAllCard } from './utils/useShareAllCard';

const HOW_TO_PLAY_KEY = 'tumble-how-to-play-seen';
const KEY_DIRS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
};

// Keyed by date: at midnight ET (tab left open) the whole game remounts on
// the new day's puzzle instead of carrying over yesterday's board.
export default function App() {
  const dateKey = useTodayKey();
  return <Game key={dateKey} dateKey={dateKey} />;
}

function Game({ dateKey }) {
  const {
    puzzle,
    puzzleNumber,
    model,
    tiles,
    drop,
    step,
    reachOf,
    hint,
    requestHint,
    hintLoading,
    hintsUsed,
    selected,
    setSelected,
    undo,
    reset,
    canUndo,
    moves,
    stars,
    lastMove,
    win,
    gameStatus,
    winHandled,
    markWinHandled,
    elapsedSeconds,
    generateShareText,
  } = useGameState(dateKey);

  const { stats, parPct, recordGame } = useStats(dateKey);
  const replay = useReplay(model, puzzle?.solution);
  const missedPar = gameStatus === 'won' && puzzle && moves > puzzle.par;

  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [winDismissed, setWinDismissed] = useState(false);
  // Let the solved row light up before the result card covers it. A game
  // that was already won on load (no lastMove) shows the card right away.
  const [winReady, setWinReady] = useState(false);
  useEffect(() => {
    if (gameStatus !== 'won') return;
    const t = setTimeout(() => setWinReady(true), lastMove ? 1300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameStatus]);
  const [shareAllCount, setShareAllCount] = useState(0);
  const [shareAllCopied, setShareAllCopied] = useState(false);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    try {
      if (!localStorage.getItem(HOW_TO_PLAY_KEY)) setShowHowToPlay(true);
    } catch {}
  }, []);

  const dismissHowToPlay = () => {
    setShowHowToPlay(false);
    try { localStorage.setItem(HOW_TO_PLAY_KEY, '1'); } catch {}
  };

  // Win side effects run once per day: winHandled is persisted with the
  // game, so reloading a finished game doesn't re-record history, re-set
  // the share cookie or re-open the leaderboard. The ref covers StrictMode's
  // double effect run.
  const [autoOpenLeaderboard, setAutoOpenLeaderboard] = useState(false);
  const winFired = useRef(false);
  useEffect(() => {
    if (gameStatus !== 'won' || winHandled || winFired.current) return;
    winFired.current = true;
    markWinHandled();
    recordGame(dateKey, { moves, par: puzzle.par, seconds: elapsedSeconds });
    recordTodayShare('tumble', dateKey, generateShareText());
    recordHistory('tumble', 'won', toLeaderboardScore(moves, elapsedSeconds).scoreDisplay);
    haptic('success');
    setAutoOpenLeaderboard(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameStatus, winHandled]);

  // Auto-opens the leaderboard (initials prompt included) a beat after
  // a qualifying win, instead of making the player click "today's
  // leaderboard" to find out they made the cut.
  useEffect(() => {
    if (!autoOpenLeaderboard) return;
    const t = setTimeout(() => {
      const pending = toLeaderboardScore(moves, elapsedSeconds);
      fetchTodayBoard('tumble', dateKey).then((board) => {
        if (!board.config) return;
        if (findMyRow('tumble', board.rows)) return;
        if (wouldQualify(pending.score, board.rows, board.config)) {
          setLeaderboardDue(true);
        }
      });
    }, 3200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenLeaderboard]);

  // Held back while the par replay is playing, then opens when it ends.
  const [leaderboardDue, setLeaderboardDue] = useState(false);
  useEffect(() => {
    if (!leaderboardDue || replay.active) return;
    setLeaderboardDue(false);
    setShowLeaderboard(true);
  }, [leaderboardDue, replay.active]);

  // Arrow keys / WASD. Ignored while a modal is open or when typing.
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (showHowToPlay || showStats || showLeaderboard) return;
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'Escape') { setSelected(null); return; }
      const dir = KEY_DIRS[e.key] || KEY_DIRS[e.key.toLowerCase?.()];
      if (dir) { e.preventDefault(); step(dir); return; }
      if (e.key === 'h') { requestHint(); return; }
      if (e.key === 'z' || e.key === 'Backspace') { e.preventDefault(); undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, undo, requestHint, setSelected, showHowToPlay, showStats, showLeaderboard]);

  useEffect(() => {
    setShareAllCount(getCompletedTodayCount(dateKey));
  }, [gameStatus, dateKey]);

  const shareAllCard = useShareAllCard(dateKey, shareAllCount);
  const handleShareAll = async () => {
    if (await shareAllCard.share()) return;
    const text = buildShareAllText(dateKey);
    if (!text || !(await shareOrCopy(text))) return;
    setShareAllCopied(true);
    setTimeout(() => setShareAllCopied(false), 2500);
  };

  const footer = (
    <footer className={styles.footer}>
      <a href="https://noodlegames.co" target="_blank" rel="noopener noreferrer" className={styles.footerLogo}>
        <NoodleLogoIcon size={18} /> NoodleGames
      </a>
      {shareAllCount > 0 && (
        <button
          className={`${styles.footerShareAll} ${shareAllCopied ? styles.copied : ''}`}
          onClick={handleShareAll}
        >
          {shareAllCopied
            ? <><IconCheckmark size={13} /> Copied</>
            : <><IconShare size={13} /> Share all completed ({shareAllCount}/{TOTAL_GAMES})</>}
        </button>
      )}
      <BugReport game="Tumble" />
      <a href="https://noodlegames.co/privacy" target="_blank" rel="noopener noreferrer" className={styles.footerPrivacy}>Privacy Policy</a>
      <span className={styles.footerCopy}>© {currentYear} NoodleGames.co</span>
    </footer>
  );

  if (!puzzle) {
    return (
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.headerLeft}><Logo /></div>
        </header>
        <div className={styles.noPuzzle}>
          <span className={styles.noPuzzleEmoji}><IconSwipe size={44} /></span>
          <p>No puzzle for today yet.</p>
          <p className={styles.muted}>Check back tomorrow!</p>
        </div>
        {footer}
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Logo />
          {puzzleNumber > 0 && <span className={styles.puzzleNumber}>#{puzzleNumber}</span>}
        </div>
        <div className={styles.headerRight}>
          <button className={styles.iconButton} onClick={() => setShowLeaderboard(true)} aria-label="Leaderboard">
            <IconLeaderboard size={20} />
          </button>
          <button className={styles.iconButton} onClick={() => setShowStats(true)} aria-label="Statistics">
            <svg className={styles.statsIcon} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M4 20H20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="6" y="11" width="2.8" height="7" rx="1" fill="currentColor" />
              <rect x="10.6" y="7" width="2.8" height="11" rx="1" fill="currentColor" opacity="0.9" />
              <rect x="15.2" y="4" width="2.8" height="14" rx="1" fill="currentColor" opacity="0.8" />
            </svg>
          </button>
          <button className={styles.iconButton} onClick={() => setShowHowToPlay(true)} aria-label="How to play">?</button>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.target} aria-label={`Spell ${puzzle.word} in any row`}>
          <span className={styles.targetLabel}>Spell in a row</span>
          <div className={styles.targetWord}>
            {[...puzzle.word].map((ch, i) => (
              <span key={i} className={`${styles.targetChip} ${win ? styles.targetChipDone : ''}`} style={{ transitionDelay: `${i * 60}ms` }}>{ch}</span>
            ))}
          </div>
        </div>

        <div className={styles.statusBar}>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Moves</span>
            <span className={`${styles.statValue} ${styles.movesValue} ${moves > puzzle.par ? styles.overPar : ''}`} key={moves}>{moves}</span>
          </div>
          <div className={`${styles.stat} ${styles.statDivided}`}>
            <span className={styles.statLabel}>Par</span>
            <span className={styles.statValue}>{puzzle.par}</span>
          </div>
          <div className={`${styles.stat} ${styles.statDivided}`}>
            <span className={styles.statLabel}>Time</span>
            <span className={`${styles.statValue} ${styles.timeValue}`}>
              {formatTime(elapsedSeconds)}
            </span>
          </div>
          <div className={styles.actions}>
            <button type="button" className={`${styles.actionButton} ${styles.hintButton} ${hintLoading ? styles.hintLoading : ''}`} onClick={requestHint} disabled={gameStatus !== 'playing' || !!hint} aria-label="Hint (adds one move)" title="Hint (+1 move)">
              <IconBulb size={16} />
            </button>
            <button type="button" className={styles.actionButton} onClick={undo} disabled={gameStatus !== 'playing' || !canUndo} aria-label="Undo">
              <IconUndo size={15} />
            </button>
            <button type="button" className={styles.actionButton} onClick={reset} disabled={gameStatus !== 'playing' || !canUndo} aria-label="Reset board">
              <IconReset size={15} />
            </button>
          </div>
        </div>

        <Board
          model={model}
          tiles={replay.active ? replay.tiles : tiles}
          lastMove={replay.active ? replay.lastMove : lastMove}
          win={replay.active ? replay.win : win}
          selected={selected}
          hint={replay.active ? replay.cue : hint}
          reachOf={reachOf}
          gameStatus={gameStatus}
          onDrop={drop}
          onSelect={setSelected}
          slow={replay.active}
        />

        {replay.active && (
          <div className={styles.replayBar} role="status">
            <span className={styles.replayLabel}>
              {replay.done ? `Par solution: ${replay.total} moves` : `Par solution · move ${replay.step} of ${replay.total}`}
            </span>
            <div className={styles.replayActions}>
              <button type="button" className={styles.replayButton} onClick={replay.start}>
                <IconReset size={13} /> Replay
              </button>
              <button type="button" className={`${styles.replayButton} ${styles.replayDone}`} onClick={replay.stop}>
                Done
              </button>
            </div>
          </div>
        )}

        {missedPar && !replay.active && winDismissed && (
          <button type="button" className={styles.watchParButton} onClick={replay.start}>
            <IconBulb size={15} /> Watch the {puzzle.par}-move par solution
          </button>
        )}

        {gameStatus === 'playing' && (
          <p className={styles.hint}>
            {hint
              ? 'Hint: move the glowing letter to the ringed square (+1 move).'
              : 'Drag a letter along its row or column, or tap it and tap a dot.'}
          </p>
        )}
      </main>

      <Presence show={gameStatus === 'won' && winReady && !winDismissed && !replay.active}>{() => (
        <WinScreen
          puzzle={puzzle}
          puzzleNumber={puzzleNumber}
          moves={moves}
          stars={stars}
          hintsUsed={hintsUsed}
          elapsedSeconds={elapsedSeconds}
          generateShareText={generateShareText}
          stats={stats}
          parPct={parPct}
          onDismiss={() => setWinDismissed(true)}
          onViewLeaderboard={() => setShowLeaderboard(true)}
          onWatchPar={missedPar ? () => { setWinDismissed(true); replay.start(); } : null}
        />
      )}</Presence>

      <Presence show={showHowToPlay}>{() => <HowToPlay onClose={dismissHowToPlay} />}</Presence>
      <Presence show={showStats}>{() => <StatsScreen stats={stats} parPct={parPct} onClose={() => setShowStats(false)} />}</Presence>
      <Presence show={showLeaderboard}>{() => (
        <LeaderboardPanel
          dateKey={dateKey}
          pendingScore={gameStatus === 'won' ? toLeaderboardScore(moves, elapsedSeconds) : null}
          onClose={() => setShowLeaderboard(false)}
        />
      )}</Presence>

      {footer}
    </div>
  );
}

function Logo() {
  return (
    <h1 className={styles.logo}>
      <GameLogo />
      <span className={styles.logoText}>Tumble</span>
    </h1>
  );
}
