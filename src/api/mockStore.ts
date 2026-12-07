import { hashPassphrase, makeEventId, makeShortCode, normalizeDisplayName, normalizeShortCode } from '../domain/ids'
import { normalizePhoneE164 } from '../domain/phone'
import { emptyBitset, bitsToBase64url, totalSlots } from '../domain/slots'
import type {
  ClaimInviteInput,
  CreateEventInput,
  CreateInviteInput,
  CreateInviteResult,
  EventConfig,
  EventSnapshot,
  InviteeSummary,
  InviteResolve,
  LockEventInput,
  Respondent,
  UnlockEventInput,
  UpsertAvailabilityInput,
} from '../domain/types'
import type { EventStore } from './store'

const KEY = 'amfab.mock.v1'

interface MockInvite {
  id: string
  eventId: string
  token: string
  displayName: string
  phoneE164: string
  consent: boolean
  status: string
  createdAt: string
}

interface Db {
  events: Record<string, EventConfig>
  respondents: Record<string, Respondent[]>
  invites?: Record<string, MockInvite>
}

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Db
  } catch {
    /* ignore */
  }
  return { events: {}, respondents: {} }
}

function save(db: Db): void {
  localStorage.setItem(KEY, JSON.stringify(db))
}

function ensureShortCode(event: EventConfig, db: Db): EventConfig {
  if (event.shortCode) return event
  let code = makeShortCode()
  const used = new Set(
    Object.values(db.events)
      .map((e) => e.shortCode)
      .filter(Boolean),
  )
  let tries = 0
  while (used.has(code) && tries < 20) {
    code = makeShortCode()
    tries += 1
  }
  const next = { ...event, shortCode: code }
  db.events[event.id] = next
  return next
}

function normalizeEvent(event: EventConfig, db: Db): EventConfig {
  const withCode = ensureShortCode(event, db)
  return {
    ...withCode,
    availabilityMode: withCode.availabilityMode === 'days' ? 'days' : 'hours',
  }
}

function inviteesForEvent(db: Db, eventId: string): InviteeSummary[] {
  return Object.values(db.invites ?? {})
    .filter((invite) => invite.eventId === eventId)
    .map((invite) => ({
      displayName: invite.displayName,
      status: invite.status === 'claimed' ? 'claimed' : 'created',
    }))
}

function snapshot(db: Db, eventId: string): EventSnapshot | null {
  const event = db.events[eventId]
  if (!event) return null
  const normalized = normalizeEvent(event, db)
  save(db)
  return {
    event: normalized,
    respondents: db.respondents[eventId] ?? [],
    invitees: inviteesForEvent(db, eventId),
  }
}

function sameName(a: string, b: string): boolean {
  return a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0
}

function allocateShortCode(db: Db): string {
  const used = new Set(Object.values(db.events).map((e) => e.shortCode).filter(Boolean))
  for (let i = 0; i < 32; i++) {
    const code = makeShortCode()
    if (!used.has(code)) return code
  }
  return makeShortCode() + makeShortCode().slice(0, 2)
}

export class MockEventStore implements EventStore {
  async createEvent(input: CreateEventInput): Promise<EventSnapshot> {
    const db = load()
    const id = makeEventId()
    const now = new Date()
    const expires = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000)
    const event: EventConfig = {
      id,
      shortCode: allocateShortCode(db),
      title: input.title.trim().slice(0, 80) || 'hang',
      dates: [...input.dates].sort(),
      startHour: input.startHour,
      endHour: input.endHour,
      slotMinutes: input.slotMinutes,
      availabilityMode: input.availabilityMode ?? 'hours',
      timezone: input.timezone,
      preferredWindowSlots: input.preferredWindowSlots,
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      lockedSlotIndex: null,
      lockedAt: null,
      requiresPassphrase: Boolean(input.passphrase?.trim()),
    }
    db.events[id] = event
    db.respondents[id] = []
    save(db)
    return snapshot(db, id)!
  }

  async getEvent(eventId: string): Promise<EventSnapshot | null> {
    return snapshot(load(), eventId)
  }

  async getEventByCode(shortCode: string): Promise<EventSnapshot | null> {
    const code = normalizeShortCode(shortCode)
    if (!code) return null
    const db = load()
    const event = Object.values(db.events).find((e) => normalizeShortCode(e.shortCode || '') === code)
    if (!event) return null
    return snapshot(db, event.id)
  }

  async upsertAvailability(input: UpsertAvailabilityInput): Promise<EventSnapshot> {
    const db = load()
    const event = db.events[input.eventId]
    if (!event) throw new Error('Event not found')
    if (event.lockedSlotIndex != null) throw new Error('Event is locked')

    const name = normalizeDisplayName(input.displayName)
    if (!name) throw new Error('Name required')
    const passphraseHash = await hashPassphrase(input.passphrase?.trim() ?? '')
    if (event.requiresPassphrase && !passphraseHash) {
      throw new Error('Passphrase required')
    }

    const list = db.respondents[input.eventId] ?? []
    const existing = list.find((r) => sameName(r.displayName, name))
    if (existing) {
      if (existing.passphraseHash !== passphraseHash) {
        throw new Error('Wrong passphrase for that name')
      }
      existing.freeBits = input.freeBits
      existing.updatedAt = new Date().toISOString()
    } else {
      const n = totalSlots(event)
      const bits = input.freeBits || bitsToBase64url(emptyBitset(n))
      list.push({
        id: makeEventId(8),
        eventId: input.eventId,
        displayName: name,
        passphraseHash,
        freeBits: bits,
        updatedAt: new Date().toISOString(),
      })
      db.respondents[input.eventId] = list
    }
    save(db)
    return snapshot(db, input.eventId)!
  }

  async lockEvent(input: LockEventInput): Promise<EventSnapshot> {
    const db = load()
    const event = db.events[input.eventId]
    if (!event) throw new Error('Event not found')
    event.lockedSlotIndex = input.slotIndex
    event.lockedAt = new Date().toISOString()
    save(db)
    return snapshot(db, input.eventId)!
  }

  async unlockEvent(input: UnlockEventInput): Promise<EventSnapshot> {
    const db = load()
    const event = db.events[input.eventId]
    if (!event) throw new Error('Event not found')
    event.lockedSlotIndex = null
    event.lockedAt = null
    save(db)
    return snapshot(db, input.eventId)!
  }

  async createInvite(input: CreateInviteInput): Promise<CreateInviteResult> {
    const db = load()
    const event = db.events[input.eventId]
    if (!event) throw new Error('Event not found')

    const displayName = normalizeDisplayName(input.displayName)
    if (!displayName) throw new Error('Name required')
    if (!input.consent) throw new Error('Consent required to text about this hang')

    const phoneE164 = normalizePhoneE164(input.phone)
    if (!phoneE164) throw new Error('Valid phone required (E.164 / +1…)')

    const token = makeEventId(16)
    const invite: MockInvite = {
      id: makeEventId(10),
      eventId: input.eventId,
      token,
      displayName,
      phoneE164,
      consent: true,
      status: 'created',
      createdAt: new Date().toISOString(),
    }
    db.invites = db.invites ?? {}
    db.invites[token] = invite
    save(db)

    // Local mock never hits Twilio — invite + link still succeed.
    return {
      token,
      displayName,
      eventId: input.eventId,
      status: 'created',
      sms: { status: 'skipped', reason: 'mock_no_twilio', smsCount: 0 },
    }
  }

  async resolveInvite(token: string): Promise<InviteResolve | null> {
    const cleaned = token.trim()
    if (!cleaned) return null
    const db = load()
    const invite = db.invites?.[cleaned]
    if (!invite) return null
    const snap = snapshot(db, invite.eventId)
    if (!snap) return null
    return {
      token: invite.token,
      displayName: invite.displayName,
      status: invite.status,
      createdAt: invite.createdAt,
      event: snap.event,
    }
  }

  async claimInvite(input: ClaimInviteInput): Promise<InviteResolve> {
    const cleaned = input.token.trim()
    if (!cleaned) throw new Error('Invite not found')
    const db = load()
    const invite = db.invites?.[cleaned]
    if (!invite) throw new Error('Invite not found')

    const displayName = normalizeDisplayName(input.displayName)
    if (!displayName) throw new Error('Name required')

    if (invite.status === 'claimed') {
      if (!sameName(invite.displayName, displayName)) {
        throw new Error('Invite already claimed')
      }
    } else {
      invite.displayName = displayName
      invite.status = 'claimed'
      db.invites = db.invites ?? {}
      db.invites[cleaned] = invite
      save(db)
    }

    const snap = snapshot(db, invite.eventId)
    if (!snap) throw new Error('Event not found')
    return {
      token: invite.token,
      displayName: invite.displayName,
      status: invite.status,
      createdAt: invite.createdAt,
      event: snap.event,
    }
  }
}

export const mockStore = new MockEventStore()
