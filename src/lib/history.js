// Profile play history (see the hub's PROFILE_DESIGN.md). Fire-and-forget:
// skipped when signed out, never throws, never blocks the result screen.
// record_game_history upserts one row per player per game per day.
import { supabase } from './supabase'

export function recordHistory(gameId, outcome, scoreDisplay) {
  if (!supabase) return
  supabase.auth.getSession()
    .then(({ data }) => {
      if (!data?.session) return
      return supabase.rpc('record_game_history', {
        p_game_id: gameId,
        p_outcome: outcome,
        p_score_display: String(scoreDisplay).slice(0, 40),
      })
    })
    .catch(() => {})
}
