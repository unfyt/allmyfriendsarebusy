/** Build a path under the Vite/GitHub Pages base (e.g. `/allmyfriendsarebusy/`). */
export function appPath(...segments: string[]): string {
  const rawBase = import.meta.env.BASE_URL || '/'
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
  const tail = segments
    .map((s) => String(s).replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/')
  if (!tail) return base
  return `${base}${tail}`
}

/** Absolute shareable URL for an in-app path, using origin + BASE_URL. */
export function absoluteAppUrl(...segments: string[]): string {
  return new URL(appPath(...segments), window.location.origin).href
}

/** Canonical share URL for an event (long id). */
export function eventShareUrl(eventId: string): string {
  return absoluteAppUrl('e', eventId)
}

/** Deep link for an invite token (phone never in the URL). */
export function inviteShareUrl(token: string): string {
  return absoluteAppUrl('i', token)
}
