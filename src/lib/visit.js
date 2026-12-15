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

// Anonymous device id shared by every *.noodlegames.co site, so one phone
// counts once no matter how often its IP changes (iCloud Private Relay,
// cellular). Random, not tied to anything else.
const VID_COOKIE = 'noodle-vid'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function readVid(cookieString) {
  const m = cookieString.match(/(?:^|;\s*)noodle-vid=([^;]*)/)
  const v = m ? decodeURIComponent(m[1]) : null
  return v && UUID_RE.test(v) ? v : null
}

export function visitorId() {
  try {
    let id = readVid(document.cookie)
    if (!id) id = crypto.randomUUID()
    const domain = location.hostname.endsWith('noodlegames.co') ? '; domain=.noodlegames.co' : ''
    const secure = location.protocol === 'https:' ? '; secure' : ''
    // Re-set every visit so the expiry keeps rolling forward.
    document.cookie = `${VID_COOKIE}=${id}; max-age=34560000; path=/; samesite=lax${domain}${secure}`
    return id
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
    client.rpc('log_visit', { p_site: site, p_ref: refHost(document.referrer, location.hostname), p_vid: visitorId() }).then(({ error }) => {
      if (error) return
      try { localStorage.setItem(KEY, today) } catch { /* blocked storage */ }
    }, () => {})
  } catch { /* never break the page over analytics */ }
}
