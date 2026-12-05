import {
  bitsFromBase64url,
  formatSlotRangeLabel,
  getBit,
  isDaysMode,
  slotsPerDay,
  totalSlots,
} from './slots'
import type { BestWindow, EventConfig, Respondent } from './types'

export function freeCounts(
  event: EventConfig,
  respondents: Respondent[],
): number[] {
  const n = totalSlots(event)
  const counts = Array.from({ length: n }, () => 0)
  const bytes = Math.ceil(n / 8)
  for (const r of respondents) {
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
 */
export function rankBestWindows(
  event: EventConfig,
  respondents: Respondent[],
  limit = 3,
): BestWindow[] {
  const counts = freeCounts(event, respondents)
  const n = counts.length
  const perDay = slotsPerDay(event)
  const preferred =
    event.preferredWindowSlots ??
    (isDaysMode(event) ? 1 : Math.max(1, Math.round(120 / event.slotMinutes)))
  const totalRespondents = respondents.length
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
  const bytes = Math.ceil(totalSlots(event) / 8)
  const free: string[] = []
  const busy: string[] = []
  for (const r of respondents) {
    const bits = bitsFromBase64url(r.freeBits, bytes)
    if (getBit(bits, slotIndex)) free.push(r.displayName)
    else busy.push(r.displayName)
  }
  return { free, busy }
}
