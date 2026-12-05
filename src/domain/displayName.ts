const DISPLAY_NAME_KEY = 'amfab.displayName'

export function loadDisplayName(): string {
  try {
    return localStorage.getItem(DISPLAY_NAME_KEY)?.trim() ?? ''
  } catch {
    return ''
  }
}

export function saveDisplayName(name: string): void {
  const cleaned = name.trim().replace(/\s+/g, ' ').slice(0, 40)
  try {
    if (cleaned) localStorage.setItem(DISPLAY_NAME_KEY, cleaned)
    else localStorage.removeItem(DISPLAY_NAME_KEY)
  } catch {
    /* ignore quota / private mode */
  }
}
