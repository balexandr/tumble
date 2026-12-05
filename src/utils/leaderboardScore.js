import { formatTime } from './game'

// Tumble's own definition of winning: fewest moves, then fastest time
// (matches 'asc' / 'asc' for 'tumble' in leaderboard_games).
export function toLeaderboardScore(moves, elapsedSeconds) {
  return { score: moves, tiebreak: elapsedSeconds, scoreDisplay: `${moves} moves · ${formatTime(elapsedSeconds)}` }
}
