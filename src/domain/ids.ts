const ALPHABET = '23456789abcdefghijkmnopqrstuvwxyz'

/** Unguessable-ish URL id (no accounts; secrecy is the ACL). */
export function makeEventId(bytes = 12): string {
  const buf = new Uint8Array(bytes)
  crypto.getRandomValues(buf)
  let out = ''
  for (const b of buf) out += ALPHABET[b % ALPHABET.length]
  return out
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

export function normalizeDisplayName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, 40)
}
