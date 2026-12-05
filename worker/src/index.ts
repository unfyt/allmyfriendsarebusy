/**
 * Cloudflare Worker + D1 API for allmyfriendsarebusy.
 * Local SPA demo does NOT need this — it uses the mock store.
 */

export interface Env {
  DB: D1Database
  CORS_ORIGIN?: string
}

type SlotMinutes = 15 | 30
type AvailabilityMode = 'hours' | 'days'

interface CreateBody {
  title: string
  dates: string[]
  startHour: number
  endHour: number
  slotMinutes?: SlotMinutes
  availabilityMode?: AvailabilityMode
  timezone: string
  preferredWindowSlots?: number
  passphrase?: string
}

interface AvailabilityBody {
  displayName: string
  passphrase?: string
  freeBits: string
}

interface LockBody {
  slotIndex: number
}

const ALPHABET = '23456789abcdefghijkmnopqrstuvwxyz'
const SHORT_CODE_LEN = 6

function json(data: unknown, status = 200, cors = '*'): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json',
      'access-control-allow-origin': cors,
      'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
      'access-control-allow-headers': 'content-type',
    },
  })
}

function corsOrigin(env: Env, req: Request): string {
  const allow = env.CORS_ORIGIN?.trim()
  if (!allow) return '*'
  const origin = req.headers.get('Origin') || ''
  return allow.split(',').map((s) => s.trim()).includes(origin) ? origin : allow.split(',')[0]!.trim()
}

function makeId(bytes = 12): string {
  const buf = new Uint8Array(bytes)
  crypto.getRandomValues(buf)
  let out = ''
  for (const b of buf) out += ALPHABET[b % ALPHABET.length]
  return out
}

function makeShortCode(length = SHORT_CODE_LEN): string {
  const buf = new Uint8Array(length)
  crypto.getRandomValues(buf)
  let out = ''
  for (const b of buf) out += ALPHABET[b % ALPHABET.length]
  return out
}

function normalizeShortCode(code: string): string {
  return code.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, SHORT_CODE_LEN)
}

async function hashPassphrase(passphrase: string): Promise<string> {
  if (!passphrase) return ''
  const data = new TextEncoder().encode(passphrase)
  const digest = await crypto.subtle.digest('SHA-256', data)
  const bytes = new Uint8Array(digest)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 40)
}

async function allocateShortCode(db: D1Database): Promise<string> {
  for (let i = 0; i < 32; i++) {
    const code = makeShortCode()
    const hit = await db.prepare('SELECT id FROM events WHERE short_code = ?').bind(code).first()
    if (!hit) return code
  }
  throw new Error('Could not allocate join code')
}

async function loadSnapshot(db: D1Database, eventId: string) {
  const eventRow = await db
    .prepare('SELECT * FROM events WHERE id = ?')
    .bind(eventId)
    .first<Record<string, unknown>>()
  if (!eventRow) return null

  const respondents = await db
    .prepare(
      'SELECT id, event_id as eventId, display_name as displayName, passphrase_hash as passphraseHash, free_bits as freeBits, updated_at as updatedAt FROM respondents WHERE event_id = ? ORDER BY updated_at ASC',
    )
    .bind(eventId)
    .all()

  const mode = eventRow.availability_mode === 'days' ? 'days' : 'hours'
  const shortCode = String(eventRow.short_code ?? '')

  return {
    event: {
      id: eventRow.id,
      shortCode,
      title: eventRow.title,
      dates: JSON.parse(String(eventRow.dates_json)),
      startHour: eventRow.start_hour,
      endHour: eventRow.end_hour,
      slotMinutes: eventRow.slot_minutes,
      availabilityMode: mode,
      timezone: eventRow.timezone,
      preferredWindowSlots: eventRow.preferred_window_slots ?? undefined,
      createdAt: eventRow.created_at,
      expiresAt: eventRow.expires_at,
      lockedSlotIndex: eventRow.locked_slot_index ?? null,
      lockedAt: eventRow.locked_at ?? null,
      requiresPassphrase: Boolean(eventRow.requires_passphrase),
    },
    respondents: respondents.results ?? [],
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const cors = corsOrigin(env, req)
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': cors,
          'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
          'access-control-allow-headers': 'content-type',
        },
      })
    }

    const url = new URL(req.url)
    const path = url.pathname

    try {
      if (req.method === 'POST' && path === '/api/events') {
        const body = (await req.json()) as CreateBody
        if (!body.title?.trim() || !body.dates?.length || !body.timezone) {
          return json({ error: 'Invalid create payload' }, 400, cors)
        }
        if (body.dates.length > 28) return json({ error: 'Too many dates' }, 400, cors)
        const id = makeId()
        const shortCode = await allocateShortCode(env.DB)
        const now = new Date()
        const expires = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000)
        const requires = Boolean(body.passphrase?.trim())
        const availabilityMode = body.availabilityMode === 'days' ? 'days' : 'hours'
        await env.DB.prepare(
          `INSERT INTO events (
            id, short_code, title, dates_json, start_hour, end_hour, slot_minutes, availability_mode, timezone,
            preferred_window_slots, created_at, expires_at, requires_passphrase
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            id,
            shortCode,
            body.title.trim().slice(0, 80),
            JSON.stringify([...body.dates].sort()),
            body.startHour,
            body.endHour,
            body.slotMinutes ?? 30,
            availabilityMode,
            body.timezone,
            body.preferredWindowSlots ?? null,
            now.toISOString(),
            expires.toISOString(),
            requires ? 1 : 0,
          )
          .run()
        const snap = await loadSnapshot(env.DB, id)
        return json(snap, 201, cors)
      }

      const codeMatch = path.match(/^\/api\/events\/code\/([^/]+)$/)
      if (req.method === 'GET' && codeMatch) {
        const code = normalizeShortCode(decodeURIComponent(codeMatch[1]!))
        if (code.length !== SHORT_CODE_LEN) return json({ error: 'Not found' }, 404, cors)
        const row = await env.DB.prepare('SELECT id FROM events WHERE short_code = ?').bind(code).first<{ id: string }>()
        if (!row) return json({ error: 'Not found' }, 404, cors)
        const snap = await loadSnapshot(env.DB, row.id)
        if (!snap) return json({ error: 'Not found' }, 404, cors)
        return json(snap, 200, cors)
      }

      const getMatch = path.match(/^\/api\/events\/([^/]+)$/)
      if (req.method === 'GET' && getMatch) {
        const snap = await loadSnapshot(env.DB, decodeURIComponent(getMatch[1]!))
        if (!snap) return json({ error: 'Not found' }, 404, cors)
        return json(snap, 200, cors)
      }

      const availMatch = path.match(/^\/api\/events\/([^/]+)\/availability$/)
      if (req.method === 'PUT' && availMatch) {
        const eventId = decodeURIComponent(availMatch[1]!)
        const body = (await req.json()) as AvailabilityBody
        const snap = await loadSnapshot(env.DB, eventId)
        if (!snap) return json({ error: 'Not found' }, 404, cors)
        if (snap.event.lockedSlotIndex != null) return json({ error: 'Event is locked' }, 409, cors)

        const name = normalizeName(body.displayName)
        if (!name) return json({ error: 'Name required' }, 400, cors)
        const passphraseHash = await hashPassphrase(body.passphrase?.trim() ?? '')
        if (snap.event.requiresPassphrase && !passphraseHash) {
          return json({ error: 'Passphrase required' }, 400, cors)
        }

        const existing = await env.DB.prepare(
          'SELECT id, passphrase_hash FROM respondents WHERE event_id = ? AND lower(display_name) = lower(?)',
        )
          .bind(eventId, name)
          .first<{ id: string; passphrase_hash: string }>()

        if (existing) {
          if (existing.passphrase_hash !== passphraseHash) {
            return json({ error: 'Wrong passphrase for that name' }, 403, cors)
          }
          await env.DB.prepare(
            'UPDATE respondents SET free_bits = ?, updated_at = ? WHERE id = ?',
          )
            .bind(body.freeBits, new Date().toISOString(), existing.id)
            .run()
        } else {
          await env.DB.prepare(
            `INSERT INTO respondents (id, event_id, display_name, passphrase_hash, free_bits, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
            .bind(makeId(8), eventId, name, passphraseHash, body.freeBits, new Date().toISOString())
            .run()
        }
        return json(await loadSnapshot(env.DB, eventId), 200, cors)
      }

      const lockMatch = path.match(/^\/api\/events\/([^/]+)\/lock$/)
      if (req.method === 'POST' && lockMatch) {
        const eventId = decodeURIComponent(lockMatch[1]!)
        const body = (await req.json()) as LockBody
        const existing = await env.DB.prepare('SELECT id FROM events WHERE id = ?').bind(eventId).first()
        if (!existing) return json({ error: 'Not found' }, 404, cors)
        await env.DB.prepare(
          'UPDATE events SET locked_slot_index = ?, locked_at = ? WHERE id = ?',
        )
          .bind(body.slotIndex, new Date().toISOString(), eventId)
          .run()
        return json(await loadSnapshot(env.DB, eventId), 200, cors)
      }

      return json({ error: 'Not found' }, 404, cors)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Server error'
      return json({ error: message }, 500, cors)
    }
  },
}
