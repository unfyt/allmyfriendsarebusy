/**
 * Cloudflare Worker + D1 API for allmyfriendsarebusy.
 * Local SPA demo does NOT need this — it uses the mock store.
 */

export interface Env {
  DB: D1Database
  CORS_ORIGIN?: string
  /** Optional kill switch — when "1" / "true", SMS stub refuses sends. */
  SMS_KILL_SWITCH?: string
}

type SlotMinutes = 15 | 30
type AvailabilityMode = 'hours' | 'days'
type SmsKind = 'invite' | 'nudge' | 'locked'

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

interface CreateInviteBody {
  displayName: string
  phone: string
  consent: boolean
}

interface ClaimInviteBody {
  displayName: string
}

const ALPHABET = '23456789abcdefghijkmnopqrstuvwxyz'
const SHORT_CODE_LEN = 6
/** Max SMS per phone+event across invite / nudge / locked. */
const SMS_PER_PHONE_EVENT_CAP = 3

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

/**
 * Normalize to E.164 for North America-first hangs.
 * Accepts +1…, 1…, or 10-digit local; otherwise requires a leading +.
 */
function normalizePhoneE164(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const hasPlus = trimmed.startsWith('+')
  const digits = trimmed.replace(/\D/g, '')
  if (!digits) return null
  if (hasPlus) {
    if (digits.length < 8 || digits.length > 15) return null
    return `+${digits}`
  }
  if (digits.length === 10) return `+1${digits}`
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`
  return null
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

  const inviteRows = await db
    .prepare(
      `SELECT display_name as displayName, status
       FROM invites WHERE event_id = ? ORDER BY created_at ASC`,
    )
    .bind(eventId)
    .all<{ displayName: string; status: string }>()

  const mode = eventRow.availability_mode === 'days' ? 'days' : 'hours'
  const shortCode = String(eventRow.short_code ?? '')

  const invitees = (inviteRows.results ?? []).map((row) => ({
    displayName: row.displayName,
    status: row.status === 'claimed' ? 'claimed' : 'created',
  }))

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
    invitees,
  }
}

async function countSmsForPhoneEvent(db: D1Database, phoneE164: string, eventId: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) as n FROM sms_send_log WHERE phone_e164 = ? AND event_id = ?')
    .bind(phoneE164, eventId)
    .first<{ n: number }>()
  return Number(row?.n ?? 0)
}

/**
 * SMS send hook point — Twilio is NOT wired yet.
 *
 * Future call sites:
 * 1. After invite create (kind: "invite")
 * 2. Cron nudge when hang start approaches and invitee has no availability (kind: "nudge")
 * 3. After lock finalize (kind: "locked")
 *
 * Hard caps before any real send: ≤3 per phone+event, STOP/opt-out, kill switch, ≤100/day.
 */
async function stubSendSms(
  env: Env,
  args: {
    eventId: string
    phoneE164: string
    kind: SmsKind
    inviteId?: string
    bodyPreview?: string
  },
): Promise<{ queued: false; reason: string; smsCount: number }> {
  if (env.SMS_KILL_SWITCH === '1' || env.SMS_KILL_SWITCH === 'true') {
    const smsCount = await countSmsForPhoneEvent(env.DB, args.phoneE164, args.eventId)
    return { queued: false, reason: 'kill_switch', smsCount }
  }

  const smsCount = await countSmsForPhoneEvent(env.DB, args.phoneE164, args.eventId)
  if (smsCount >= SMS_PER_PHONE_EVENT_CAP) {
    return { queued: false, reason: 'phone_event_cap', smsCount }
  }

  // Intentionally do not insert into sms_send_log until a real provider send succeeds.
  // Hook: replace this return with Twilio REST + log row on success.
  void args.bodyPreview
  void args.inviteId
  void args.kind
  return { queued: false, reason: 'stubbed_no_twilio', smsCount }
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

      const inviteCreateMatch = path.match(/^\/api\/events\/([^/]+)\/invites$/)
      if (req.method === 'POST' && inviteCreateMatch) {
        const eventId = decodeURIComponent(inviteCreateMatch[1]!)
        const body = (await req.json()) as CreateInviteBody
        const eventExists = await env.DB.prepare('SELECT id, title FROM events WHERE id = ?')
          .bind(eventId)
          .first<{ id: string; title: string }>()
        if (!eventExists) return json({ error: 'Not found' }, 404, cors)

        const displayName = normalizeName(body.displayName ?? '')
        if (!displayName) return json({ error: 'Name required' }, 400, cors)
        if (!body.consent) return json({ error: 'Consent required to text about this hang' }, 400, cors)

        const phoneE164 = normalizePhoneE164(body.phone ?? '')
        if (!phoneE164) return json({ error: 'Valid phone required (E.164 / +1…)' }, 400, cors)

        const id = makeId(10)
        const token = makeId(16)
        const createdAt = new Date().toISOString()
        await env.DB.prepare(
          `INSERT INTO invites (id, event_id, token, display_name, phone_e164, consent, status, created_at)
           VALUES (?, ?, ?, ?, ?, 1, 'created', ?)`,
        )
          .bind(id, eventId, token, displayName, phoneE164, createdAt)
          .run()

        // Hook point: real Twilio send goes here later. Phone stays off the wire response.
        const sms = await stubSendSms(env, {
          eventId,
          phoneE164,
          kind: 'invite',
          inviteId: id,
          bodyPreview: `hey ${displayName} — invited you to let us know when ur available for ${eventExists.title}!`,
        })

        return json(
          {
            token,
            displayName,
            eventId,
            status: 'created',
            sms,
          },
          201,
          cors,
        )
      }

      const inviteGetMatch = path.match(/^\/api\/invites\/([^/]+)$/)
      if (req.method === 'GET' && inviteGetMatch) {
        const token = decodeURIComponent(inviteGetMatch[1]!).trim()
        if (!token) return json({ error: 'Not found' }, 404, cors)
        const row = await env.DB.prepare(
          `SELECT token, display_name as displayName, event_id as eventId, status, created_at as createdAt
           FROM invites WHERE token = ?`,
        )
          .bind(token)
          .first<{
            token: string
            displayName: string
            eventId: string
            status: string
            createdAt: string
          }>()
        if (!row) return json({ error: 'Not found' }, 404, cors)

        const snap = await loadSnapshot(env.DB, row.eventId)
        if (!snap) return json({ error: 'Not found' }, 404, cors)

        // Never return phone_e164 on resolve — token URL must stay number-free.
        return json(
          {
            token: row.token,
            displayName: row.displayName,
            status: row.status,
            createdAt: row.createdAt,
            event: snap.event,
          },
          200,
          cors,
        )
      }

      const inviteClaimMatch = path.match(/^\/api\/invites\/([^/]+)\/claim$/)
      if (req.method === 'POST' && inviteClaimMatch) {
        const token = decodeURIComponent(inviteClaimMatch[1]!).trim()
        if (!token) return json({ error: 'Not found' }, 404, cors)
        const body = (await req.json()) as ClaimInviteBody
        const displayName = normalizeName(body.displayName ?? '')
        if (!displayName) return json({ error: 'Name required' }, 400, cors)

        const row = await env.DB.prepare(
          `SELECT id, token, display_name as displayName, event_id as eventId, status, created_at as createdAt
           FROM invites WHERE token = ?`,
        )
          .bind(token)
          .first<{
            id: string
            token: string
            displayName: string
            eventId: string
            status: string
            createdAt: string
          }>()
        if (!row) return json({ error: 'Not found' }, 404, cors)

        if (row.status === 'claimed') {
          if (normalizeName(row.displayName) !== displayName) {
            return json(
              { error: 'Invite already claimed', confirmedName: row.displayName },
              409,
              cors,
            )
          }
        } else {
          // First claim binds confirmed normalized name (rename overwrites pending name).
          await env.DB.prepare(
            `UPDATE invites SET display_name = ?, status = 'claimed' WHERE id = ?`,
          )
            .bind(displayName, row.id)
            .run()
          row.displayName = displayName
          row.status = 'claimed'
        }

        const snap = await loadSnapshot(env.DB, row.eventId)
        if (!snap) return json({ error: 'Not found' }, 404, cors)

        return json(
          {
            token: row.token,
            displayName: row.displayName,
            status: row.status,
            createdAt: row.createdAt,
            event: snap.event,
          },
          200,
          cors,
        )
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
