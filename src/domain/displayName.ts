import { normalizeDisplayName } from './ids'

const DISPLAY_NAME_KEY = 'amfab.displayName'

export function loadDisplayName(): string {
  try {
    return normalizeDisplayName(localStorage.getItem(DISPLAY_NAME_KEY) ?? '')
  } catch {
    return ''
  }
}

export function saveDisplayName(name: string): void {
  const cleaned = normalizeDisplayName(name)
  try {
    if (cleaned) localStorage.setItem(DISPLAY_NAME_KEY, cleaned)
    else localStorage.removeItem(DISPLAY_NAME_KEY)
  } catch {
    /* ignore quota / private mode */
  }
}
