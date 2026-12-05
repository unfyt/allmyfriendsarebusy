/** First-party cookie of recently opened hangs (no secrets). */

export interface RecentHang {
  /** Long event id used in `/e/:id` routes */
  id: string
  /** 6-char join code when known */
  code?: string
  /** Event title / hang name */
  title: string
  /** Last-visited unix ms */
  at: number
}

const COOKIE_NAME = 'amfab.rh'
const MAX_ITEMS = 10
const MAX_TITLE = 60
const MAX_AGE_SEC = 60 * 60 * 24 * 180 // ~6 months

function cookiePath(): string {
  const raw = import.meta.env.BASE_URL || '/'
  if (!raw || raw === '/') return '/'
  return raw.endsWith('/') ? raw.slice(0, -1) || '/' : raw
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${encodeURIComponent(name)}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=${cookiePath()}; Max-Age=${MAX_AGE_SEC}; SameSite=Lax${secure}`
}

function sanitize(entry: unknown): RecentHang | null {
  if (!entry || typeof entry !== 'object') return null
  const raw = entry as Record<string, unknown>
  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (!id || id.length > 48) return null
  const title =
    typeof raw.title === 'string' ? raw.title.trim().slice(0, MAX_TITLE) : ''
  if (!title) return null
  const at = typeof raw.at === 'number' && Number.isFinite(raw.at) ? raw.at : Date.now()
  const codeRaw = typeof raw.code === 'string' ? raw.code.trim().toLowerCase() : ''
  const code = /^[a-z0-9]{4,8}$/.test(codeRaw) ? codeRaw : undefined
  return code ? { id, code, title, at } : { id, title, at }
}

/** Newest-first list from the cookie (empty if missing/corrupt). */
export function loadRecentHangs(): RecentHang[] {
  try {
    const raw = readCookie(COOKIE_NAME)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    const out: RecentHang[] = []
    const seen = new Set<string>()
    for (const item of parsed) {
      const hang = sanitize(item)
      if (!hang || seen.has(hang.id)) continue
      seen.add(hang.id)
      out.push(hang)
      if (out.length >= MAX_ITEMS) break
    }
    return out.sort((a, b) => b.at - a.at)
  } catch {
    return []
  }
}

function persist(list: RecentHang[]): void {
  // Compact payload: drop undefined code keys
  const payload = list.slice(0, MAX_ITEMS).map((h) => {
    const row: Record<string, string | number> = { id: h.id, title: h.title.slice(0, MAX_TITLE), at: h.at }
    if (h.code) row.code = h.code
    return row
  })
  writeCookie(COOKIE_NAME, JSON.stringify(payload))
}

/** Record a visit; upserts by event id and caps to newest MAX_ITEMS. */
export function rememberRecentHang(input: {
  id: string
  title: string
  code?: string | null
}): RecentHang[] {
  const id = input.id.trim()
  const title = input.title.trim().slice(0, MAX_TITLE)
  if (!id || !title) return loadRecentHangs()

  const codeRaw = (input.code ?? '').trim().toLowerCase()
  const code = /^[a-z0-9]{4,8}$/.test(codeRaw) ? codeRaw : undefined
  const next: RecentHang = code
    ? { id, code, title, at: Date.now() }
    : { id, title, at: Date.now() }

  const rest = loadRecentHangs().filter((h) => h.id !== id)
  const list = [next, ...rest].slice(0, MAX_ITEMS)
  try {
    persist(list)
  } catch {
    /* ignore cookie quota / blocked */
  }
  return list
}
