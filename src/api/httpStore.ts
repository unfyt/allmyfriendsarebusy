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
import type { EventStore } from './store'

/**
 * Cloudflare Worker client. Used when VITE_API_BASE is set.
 * Local `npm run dev` uses the mock store instead.
 */
export class HttpEventStore implements EventStore {
  private readonly baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private async req<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'content-type': 'application/json',
        ...(init?.headers ?? {}),
      },
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      throw new Error(body.error || `HTTP ${res.status}`)
    }
    return res.json() as Promise<T>
  }

  createEvent(input: CreateEventInput): Promise<EventSnapshot> {
    return this.req('/api/events', { method: 'POST', body: JSON.stringify(input) })
  }

  async getEvent(eventId: string): Promise<EventSnapshot | null> {
    try {
      return await this.req<EventSnapshot>(`/api/events/${encodeURIComponent(eventId)}`)
    } catch (err) {
      if (err instanceof Error && /404|Not found/i.test(err.message)) return null
      throw err
    }
  }

  async getEventByCode(shortCode: string): Promise<EventSnapshot | null> {
    try {
      return await this.req<EventSnapshot>(`/api/events/code/${encodeURIComponent(shortCode)}`)
    } catch (err) {
      if (err instanceof Error && /404|Not found/i.test(err.message)) return null
      throw err
    }
  }

  upsertAvailability(input: UpsertAvailabilityInput): Promise<EventSnapshot> {
    return this.req(`/api/events/${encodeURIComponent(input.eventId)}/availability`, {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  }

  lockEvent(input: LockEventInput): Promise<EventSnapshot> {
    return this.req(`/api/events/${encodeURIComponent(input.eventId)}/lock`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  }

  unlockEvent(input: UnlockEventInput): Promise<EventSnapshot> {
    return this.req(`/api/events/${encodeURIComponent(input.eventId)}/unlock`, {
      method: 'POST',
      body: JSON.stringify({}),
    })
  }

  createInvite(input: CreateInviteInput): Promise<CreateInviteResult> {
    return this.req(`/api/events/${encodeURIComponent(input.eventId)}/invites`, {
      method: 'POST',
      body: JSON.stringify({
        displayName: input.displayName,
        phone: input.phone,
        consent: input.consent,
        organizerName: input.organizerName,
      }),
    })
  }

  async resolveInvite(token: string): Promise<InviteResolve | null> {
    try {
      return await this.req<InviteResolve>(`/api/invites/${encodeURIComponent(token)}`)
    } catch (err) {
      if (err instanceof Error && /404|Not found/i.test(err.message)) return null
      throw err
    }
  }

  claimInvite(input: ClaimInviteInput): Promise<InviteResolve> {
    return this.req(`/api/invites/${encodeURIComponent(input.token)}/claim`, {
      method: 'POST',
      body: JSON.stringify({ displayName: input.displayName }),
    })
  }
}
