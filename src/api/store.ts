import type {
  ClaimInviteInput,
  CreateEventInput,
  CreateInviteInput,
  CreateInviteResult,
  EventSnapshot,
  InviteResolve,
  LockEventInput,
  UnlockEventInput,
  UpsertAvailabilityInput,
} from '../domain/types'

export interface EventStore {
  createEvent(input: CreateEventInput): Promise<EventSnapshot>
  getEvent(eventId: string): Promise<EventSnapshot | null>
  getEventByCode(shortCode: string): Promise<EventSnapshot | null>
  upsertAvailability(input: UpsertAvailabilityInput): Promise<EventSnapshot>
  lockEvent(input: LockEventInput): Promise<EventSnapshot>
  unlockEvent(input: UnlockEventInput): Promise<EventSnapshot>
  createInvite(input: CreateInviteInput): Promise<CreateInviteResult>
  resolveInvite(token: string): Promise<InviteResolve | null>
  claimInvite(input: ClaimInviteInput): Promise<InviteResolve>
}
