import { supabase } from './supabase'

// Once-a-day visit ping for the owner's admin page (see ADMIN_DESIGN.md in
// the hub repo). The database reads the IP from the request itself.
// Shared verbatim by the hub and all 12 games.
const KEY = 'noodle-visit'

export function todayNY(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(date)
}

export function shouldLog(host, stored, today) {
  return /(^|\.)noodlegames\.co$/.test(host) && stored !== today
}

export function logVisit(site, client = supabase) {
  try {
    if (!client) return
    const today = todayNY()
    let stored = null
    try { stored = localStorage.getItem(KEY) } catch { /* blocked storage */ }
    if (!shouldLog(location.hostname, stored, today)) return
    client.rpc('log_visit', { p_site: site }).then(({ error }) => {
      if (error) return
      try { localStorage.setItem(KEY, today) } catch { /* blocked storage */ }
    }, () => {})
  } catch { /* never break the page over analytics */ }
}
