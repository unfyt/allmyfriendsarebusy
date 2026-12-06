import {
  bitsFromBase64url,
  formatSlotRangeLabel,
  getBit,
  isDaysMode,
  slotsPerDay,
  totalSlots,
} from './slots'
import type { BestWindow, EventConfig, InviteeSummary, Respondent } from './types'

/**
 * True when the bitset has at least one free (painted) slot.
 * Empty painters (paint then clear) must not count toward free totals.
 * Temporary until invitees are hard-included in denominators.
 */
export function hasAnyFreeBits(event: EventConfig, freeBits: string): boolean {
  const n = totalSlots(event)
  if (n === 0) return false
  const bytes = Math.ceil(n / 8)
  const bits = bitsFromBase64url(freeBits, bytes)
  const fullBytes = n >> 3
  for (let i = 0; i < fullBytes; i++) {
    if (bits[i]) return true
  }
  const rem = n & 7
  if (rem) {
    const last = bits[fullBytes] ?? 0
    if (last & ((1 << rem) - 1)) return true
  }
  return false
}

/** Respondents who painted at least one free bit (excludes fully cleared). */
export function respondentsWithFreePaint(
  event: EventConfig,
  respondents: Respondent[],
): Respondent[] {
  return respondents.filter((r) => hasAnyFreeBits(event, r.freeBits))
}

/**
 * Invitees who still need to submit availability.
 * Omits anyone whose confirmed/pending name already has free paint.
 */
export function pendingInviteeNames(
  event: EventConfig,
  respondents: Respondent[],
  invitees: InviteeSummary[] | undefined,
): string[] {
  if (!invitees?.length) return []
  const painted = new Set(
    respondentsWithFreePaint(event, respondents).map((r) => r.displayName.toLowerCase()),
  )
  const seen = new Set<string>()
  const names: string[] = []
  for (const invitee of invitees) {
    const key = invitee.displayName.trim().toLowerCase()
    if (!key || painted.has(key) || seen.has(key)) continue
    seen.add(key)
    names.push(invitee.displayName)
  }
  return names
}

/** "Maya painted" / "Maya & Sam painted" — empty painters already filtered out. */
export function formatPaintedNames(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return `${names[0]} painted`
  return `${names.slice(0, -1).join(', ')} & ${names.at(-1)} painted`
}

/** "Maya hasn't…" / "Maya, Sam haven't submitted their availability yet" */
export function formatPendingInvitees(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return `${names[0]} hasn't submitted their availability yet`
  if (names.length === 2) return `${names[0]}, ${names[1]} haven't submitted their availability yet`
  return `${names.slice(0, -1).join(', ')} & ${names.at(-1)} haven't submitted their availability yet`
}

export function freeCounts(
  event: EventConfig,
  respondents: Respondent[],
): number[] {
  const active = respondentsWithFreePaint(event, respondents)
  const n = totalSlots(event)
  const counts = Array.from({ length: n }, () => 0)
  const bytes = Math.ceil(n / 8)
  for (const r of active) {
    const bits = bitsFromBase64url(r.freeBits, bytes)
    for (let i = 0; i < n; i++) {
      if (getBit(bits, i)) counts[i]!++
    }
  }
  return counts
}

/**
 * Rank contiguous windows by overlap strength.
 * Hours: stays within a day. Days: ranks contiguous free-day ranges.
 * Denominator is only respondents with some painted free bits.
 */
export function rankBestWindows(
  event: EventConfig,
  respondents: Respondent[],
  limit = 3,
): BestWindow[] {
  const active = respondentsWithFreePaint(event, respondents)
  const counts = freeCounts(event, active)
  const n = counts.length
  const perDay = slotsPerDay(event)
  const preferred =
    event.preferredWindowSlots ??
    (isDaysMode(event) ? 1 : Math.max(1, Math.round(120 / event.slotMinutes)))
  const totalRespondents = active.length
  if (n === 0 || totalRespondents === 0) return []
  type Cand = { start: number; end: number; floor: number; score: number }
  const cands: Cand[] = []

  if (isDaysMode(event)) {
    for (let start = 0; start < n; start++) {
      let floor = counts[start]!
      if (floor === 0) continue
      for (let end = start + 1; end <= n; end++) {
        floor = Math.min(floor, counts[end - 1]!)
        if (floor === 0) break
        const len = end - start
        const lengthScore = 1 - Math.min(1, Math.abs(len - preferred) / Math.max(preferred, 1))
        const score = floor * 1000 + lengthScore * 10 - start * 0.001
        cands.push({ start, end, floor, score })
      }
    }
  } else {
    for (let day = 0; day < event.dates.length; day++) {
      const dayStart = day * perDay
      const dayEnd = dayStart + perDay
      for (let start = dayStart; start < dayEnd; start++) {
        let floor = counts[start]!
        for (let end = start + 1; end <= dayEnd; end++) {
          floor = Math.min(floor, counts[end - 1]!)
          if (floor === 0) break
          const len = end - start
          const lengthScore = 1 - Math.min(1, Math.abs(len - preferred) / preferred)
          const score = floor * 1000 + lengthScore * 10 - start * 0.001
          cands.push({ start, end, floor, score })
        }
      }
    }
  }

  cands.sort((a, b) => b.score - a.score)

  const picked: BestWindow[] = []
  for (const c of cands) {
    if (picked.some((p) => !(c.end <= p.startSlot || c.start >= p.endSlot))) continue
    picked.push({
      startSlot: c.start,
      endSlot: c.end,
      freeCount: c.floor,
      totalRespondents,
      label: formatSlotRangeLabel(event, c.start, c.end),
    })
    if (picked.length >= limit) break
  }
  return picked
}

export function whoIsFree(
  event: EventConfig,
  respondents: Respondent[],
  slotIndex: number,
): { free: string[]; busy: string[] } {
  const active = respondentsWithFreePaint(event, respondents)
  const bytes = Math.ceil(totalSlots(event) / 8)
  const free: string[] = []
  const busy: string[] = []
  for (const r of active) {
    const bits = bitsFromBase64url(r.freeBits, bytes)
    if (getBit(bits, slotIndex)) free.push(r.displayName)
    else busy.push(r.displayName)
  }
  return { free, busy }
}
