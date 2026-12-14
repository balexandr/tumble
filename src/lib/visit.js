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

// Host of the page that linked here ("google.com"), or null for direct
// visits (typed, bookmarks, and most app links like iMessage) and for
// links from the same site.
export function refHost(referrer, currentHost) {
  if (!referrer) return null
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '')
    if (!host || host === currentHost.replace(/^www\./, '')) return null
    return host.slice(0, 100)
  } catch {
    return null
  }
}

export function logVisit(site, client = supabase) {
  try {
    if (!client) return
    const today = todayNY()
    let stored = null
    try { stored = localStorage.getItem(KEY) } catch { /* blocked storage */ }
    if (!shouldLog(location.hostname, stored, today)) return
    client.rpc('log_visit', { p_site: site, p_ref: refHost(document.referrer, location.hostname) }).then(({ error }) => {
      if (error) return
      try { localStorage.setItem(KEY, today) } catch { /* blocked storage */ }
    }, () => {})
  } catch { /* never break the page over analytics */ }
}
