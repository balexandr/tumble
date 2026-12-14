// Streak sync across devices for signed-in players (hub STATS_SYNC_DESIGN.md).
// Shared verbatim by all 12 games. Rebuilds played / won / streaks from the
// account's game_history rows and merges them into local stats without ever
// lowering a number. Times, scores and distributions stay local.
import { supabase } from './supabase'

const DAY = 86400000

function toDay(key) {
  return Math.floor(Date.parse(`${key}T12:00:00Z`) / DAY)
}

function fromDay(n) {
  return new Date(n * DAY).toISOString().slice(0, 10)
}

export function todayKeyNY(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(date)
}

const isDateKey = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)

// Same rules the games use: a win the day after a win extends the streak,
// a loss resets it, and a streak whose last day is before yesterday is 0.
export function historyStats(rows, todayKey = todayKeyNY()) {
  const sorted = (rows || [])
    .filter((r) => r && isDateKey(r.date) && (r.outcome === 'won' || r.outcome === 'lost'))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  let gamesPlayed = 0
  let gamesWon = 0
  let current = 0
  let maxStreak = 0
  let prevDay = null
  for (const r of sorted) {
    const day = toDay(r.date)
    if (day === prevDay) continue
    gamesPlayed += 1
    if (r.outcome === 'won') {
      gamesWon += 1
      current = prevDay !== null && day === prevDay + 1 && current > 0 ? current + 1 : 1
      maxStreak = Math.max(maxStreak, current)
    } else {
      current = 0
    }
    prevDay = day
  }
  const lastCompletedDate = prevDay === null ? null : fromDay(prevDay)
  if (prevDay !== null && prevDay < toDay(todayKey) - 1) current = 0
  return { gamesPlayed, gamesWon, currentStreak: current, maxStreak, lastCompletedDate }
}

// A win run as [startDay, endDay], or null when there is no live run.
function run(stats) {
  if (!isDateKey(stats.lastCompletedDate) || !(stats.currentStreak > 0)) return null
  const end = toDay(stats.lastCompletedDate)
  return [end - stats.currentStreak + 1, end]
}

// Merges server stats into local stats. Never lowers a count. Returns the
// same object when nothing changes.
export function mergeStats(local, server, todayKey = todayKeyNY()) {
  if (!local || !server) return local
  const next = { ...local }

  if (Number.isInteger(local.gamesPlayed)) next.gamesPlayed = Math.max(local.gamesPlayed, server.gamesPlayed)
  if (Number.isInteger(local.gamesWon)) next.gamesWon = Math.max(local.gamesWon, server.gamesWon)

  const localLast = isDateKey(local.lastCompletedDate) ? local.lastCompletedDate : null
  const serverLast = server.lastCompletedDate
  if (serverLast && (!localLast || serverLast > localLast)) next.lastCompletedDate = serverLast

  // The side with the most recent day decides whether a streak is alive.
  const latest = !localLast || (serverLast && serverLast > localLast) ? server : local
  const other = latest === server ? local : server
  let streak = 0
  const a = run(latest)
  if (a) {
    streak = a[1] - a[0] + 1
    const b = run(other)
    if (b && b[0] <= a[1] + 1 && a[0] <= b[1] + 1) {
      streak = Math.max(a[1], b[1]) - Math.min(a[0], b[0]) + 1
    }
    if (a[1] < toDay(todayKey) - 1) streak = 0
  }
  next.currentStreak = streak
  next.maxStreak = Math.max(local.maxStreak || 0, server.maxStreak || 0, streak)

  const changed = Object.keys(next).some((k) => next[k] !== local[k])
  return changed ? next : local
}

// Signed-in players only: this game's history as stats, or null.
export async function syncStats(gameId, todayKey = todayKeyNY()) {
  try {
    if (!supabase) return null
    const { data: session } = await supabase.auth.getSession()
    if (!session?.session) return null
    const { data, error } = await supabase
      .from('game_history')
      .select('date, outcome')
      .eq('game_id', gameId)
      .limit(5000)
    if (error || !data || data.length === 0) return null
    return historyStats(data, todayKey)
  } catch {
    return null
  }
}
