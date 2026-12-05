import type {
  CreateEventInput,
  EventSnapshot,
  LockEventInput,
  UpsertAvailabilityInput,
} from '../domain/types'

export interface EventStore {
  createEvent(input: CreateEventInput): Promise<EventSnapshot>
  getEvent(eventId: string): Promise<EventSnapshot | null>
  getEventByCode(shortCode: string): Promise<EventSnapshot | null>
  upsertAvailability(input: UpsertAvailabilityInput): Promise<EventSnapshot>
  lockEvent(input: LockEventInput): Promise<EventSnapshot>
}
