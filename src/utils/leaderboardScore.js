// Tumble's own definition of winning: fewest moves, then fastest time
// (matches 'asc' / 'asc' for 'tumble' in leaderboard_games).
export function toLeaderboardScore(moves, elapsedSeconds) {
  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')
  const ss = String(elapsedSeconds % 60).padStart(2, '0')
  return { score: moves, tiebreak: elapsedSeconds, scoreDisplay: `${moves} moves · ${mm}:${ss}` }
}
