/** Slot length in minutes. Locked MVP default is 30. */
export type SlotMinutes = 15 | 30

/** Hours = 30-min grid; Days = whole-day meetup availability. */
export type AvailabilityMode = 'hours' | 'days'

export interface EventConfig {
  id: string
  title: string
  /** 6-char alphanumeric join code (verbal / typed entry) */
  shortCode: string
  /** YYYY-MM-DD dates in the event timezone calendar */
  dates: string[]
  /** Inclusive hour start (0–23) in event TZ — ignored in days mode */
  startHour: number
  /** Exclusive hour end (1–24) in event TZ — ignored in days mode */
  endHour: number
  slotMinutes: SlotMinutes
  /** hours (slot grid) or days (one bit per calendar day) */
  availabilityMode: AvailabilityMode
  /** IANA timezone for the event */
  timezone: string
  /** Preferred contiguous window length in slots (optional ranking hint) */
  preferredWindowSlots?: number
  createdAt: string
  /** Soft TTL ISO timestamp */
  expiresAt: string
  /** Host lock: absolute slot index into the flattened grid */
  lockedSlotIndex?: number | null
  lockedAt?: string | null
  /** Whether create used an optional passphrase requirement for edits */
  requiresPassphrase: boolean
}

export interface Respondent {
  id: string
  eventId: string
  displayName: string
  /** Base64url of SHA-256(passphrase) or empty if none */
  passphraseHash: string
  /**
   * Free-slot bitset as base64url.
   * Bit i = 1 means free at flattened slot index i.
   * Default busy (0).
   */
  freeBits: string
  updatedAt: string
}

/** Invitee on a hang — phone never included. */
export interface InviteeSummary {
  displayName: string
  status: 'created' | 'claimed'
}

export interface EventSnapshot {
  event: EventConfig
  respondents: Respondent[]
  /** SMS invitees for this hang (names only). */
  invitees?: InviteeSummary[]
}

export interface CreateEventInput {
  title: string
  dates: string[]
  startHour: number
  endHour: number
  slotMinutes: SlotMinutes
  availabilityMode: AvailabilityMode
  timezone: string
  preferredWindowSlots?: number
  passphrase?: string
}

export interface UpsertAvailabilityInput {
  eventId: string
  displayName: string
  passphrase?: string
  freeBits: string
}

export interface LockEventInput {
  eventId: string
  slotIndex: number
}

export interface UnlockEventInput {
  eventId: string
}

export interface CreateInviteInput {
  eventId: string
  displayName: string
  phone: string
  consent: boolean
  /** Organizer name for SMS copy (optional). */
  organizerName?: string
}

export type SmsSendStatus = 'sent' | 'skipped' | 'error'

export interface SmsSendResult {
  status: SmsSendStatus
  reason?: string
  smsCount: number
}

/** Create-invite response — phone omitted on purpose. */
export interface CreateInviteResult {
  token: string
  displayName: string
  eventId: string
  status: string
  joinUrl?: string
  sms?: SmsSendResult
}

/** Resolve-invite payload — hang + suggested name; never includes phone. */
export interface InviteResolve {
  token: string
  displayName: string
  status: 'created' | 'claimed' | string
  createdAt: string
  event: EventConfig
}

export interface ClaimInviteInput {
  token: string
  displayName: string
}

export interface BestWindow {
  startSlot: number
  endSlot: number /** exclusive */
  freeCount: number
  totalRespondents: number
  label: string
}
