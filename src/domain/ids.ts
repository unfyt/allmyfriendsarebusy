const ALPHABET = '23456789abcdefghijkmnopqrstuvwxyz'
/** Short join codes — same alphabet, fixed length for verbal / typed entry. */
const SHORT_CODE_LEN = 6

/** Unguessable-ish URL id (no accounts; secrecy is the ACL). */
export function makeEventId(bytes = 12): string {
  const buf = new Uint8Array(bytes)
  crypto.getRandomValues(buf)
  let out = ''
  for (const b of buf) out += ALPHABET[b % ALPHABET.length]
  return out
}

/** 6-char alphanumeric join code (excludes ambiguous 0/O/1/l). */
export function makeShortCode(length = SHORT_CODE_LEN): string {
  const buf = new Uint8Array(length)
  crypto.getRandomValues(buf)
  let out = ''
  for (const b of buf) out += ALPHABET[b % ALPHABET.length]
  return out
}

export function normalizeShortCode(code: string): string {
  return code.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, SHORT_CODE_LEN)
}

export function isShortCode(code: string): boolean {
  const n = normalizeShortCode(code)
  return n.length === SHORT_CODE_LEN
}

export async function hashPassphrase(passphrase: string): Promise<string> {
  if (!passphrase) return ''
  const data = new TextEncoder().encode(passphrase)
  const digest = await crypto.subtle.digest('SHA-256', data)
  const bytes = new Uint8Array(digest)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Trim, collapse spaces, lowercase, max 40 — used before match/storage. */
export function normalizeDisplayName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 40)
}
