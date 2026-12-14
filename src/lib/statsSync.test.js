import { describe, it, expect } from 'vitest'
import { historyStats, mergeStats } from './statsSync'

const T = '2026-12-14'
const won = (date) => ({ date, outcome: 'won' })
const lost = (date) => ({ date, outcome: 'lost' })
const base = { gamesPlayed: 0, currentStreak: 0, maxStreak: 0, lastCompletedDate: null }

describe('historyStats', () => {
  it('counts consecutive wins as a streak', () => {
    const s = historyStats([won('2026-12-12'), won('2026-12-13'), won('2026-12-14')], T)
    expect(s).toEqual({ gamesPlayed: 3, gamesWon: 3, currentStreak: 3, maxStreak: 3, lastCompletedDate: T })
  })

  it('breaks on a missed day or a loss, keeps the best', () => {
    const rows = [won('2026-12-01'), won('2026-12-02'), won('2026-12-03'), lost('2026-12-04'), won('2026-12-05'), won('2026-12-13')]
    const s = historyStats(rows, T)
    expect(s.currentStreak).toBe(1)
    expect(s.maxStreak).toBe(3)
    expect(s.gamesPlayed).toBe(6)
    expect(s.gamesWon).toBe(5)
  })

  it('expires a streak whose last day is before yesterday', () => {
    expect(historyStats([won('2026-12-11'), won('2026-12-12')], T).currentStreak).toBe(0)
    expect(historyStats([won('2026-12-12'), won('2026-12-13')], T).currentStreak).toBe(2)
  })

  it('sorts rows and ignores junk', () => {
    const s = historyStats([won('2026-12-14'), { date: 'x', outcome: 'won' }, won('2026-12-13'), null], T)
    expect(s.currentStreak).toBe(2)
    expect(s.gamesPlayed).toBe(2)
  })
})

describe('mergeStats', () => {
  it('fills a fresh device from the account', () => {
    const server = historyStats([won('2026-12-12'), won('2026-12-13')], T)
    const m = mergeStats(base, server, T)
    expect(m).toMatchObject({ gamesPlayed: 2, currentStreak: 2, maxStreak: 2, lastCompletedDate: '2026-12-13' })
    expect('gamesWon' in m).toBe(false)
  })

  it('joins yesterday on the laptop with today on the phone', () => {
    const local = { ...base, gamesPlayed: 1, currentStreak: 1, maxStreak: 1, lastCompletedDate: T }
    const server = historyStats([won('2026-12-11'), won('2026-12-12'), won('2026-12-13')], T)
    expect(mergeStats(local, server, T)).toMatchObject({ currentStreak: 4, maxStreak: 4, lastCompletedDate: T, gamesPlayed: 3 })
  })

  it('never lowers local numbers', () => {
    const local = { ...base, gamesPlayed: 40, gamesWon: 35, currentStreak: 9, maxStreak: 20, lastCompletedDate: T }
    const server = historyStats([won('2026-12-14')], T)
    const m = mergeStats(local, server, T)
    expect(m).toBe(local)
  })

  it('a more recent loss on either side means no streak', () => {
    const local = { ...base, gamesPlayed: 3, currentStreak: 3, maxStreak: 3, lastCompletedDate: '2026-12-13' }
    const server = historyStats([lost('2026-12-14')], T)
    expect(mergeStats(local, server, T)).toMatchObject({ currentStreak: 0, maxStreak: 3, lastCompletedDate: T })
  })

  it('keeps gamesWon only where the game tracks it', () => {
    const local = { ...base, gamesWon: 0 }
    const server = historyStats([won('2026-12-13'), lost('2026-12-14')], T)
    expect(mergeStats(local, server, T)).toMatchObject({ gamesPlayed: 2, gamesWon: 1, currentStreak: 0 })
  })

  it('does not join runs with a gap', () => {
    const local = { ...base, gamesPlayed: 1, currentStreak: 1, maxStreak: 1, lastCompletedDate: T }
    const server = historyStats([won('2026-12-10'), won('2026-12-11'), won('2026-12-12')], T)
    expect(mergeStats(local, server, T)).toMatchObject({ currentStreak: 1, maxStreak: 3 })
  })

  it('handles no server data', () => {
    expect(mergeStats(base, null, T)).toBe(base)
  })
})
