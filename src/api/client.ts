import { HttpEventStore } from './httpStore'
import { mockStore } from './mockStore'
import type { EventStore } from './store'

const apiBase = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '')

/** Mock localStorage store when no Worker URL is configured — `npm run dev` works offline. */
export const store: EventStore = apiBase ? new HttpEventStore(apiBase) : mockStore

export const usingMockStore = !apiBase
