import type { AvailabilityMode, EventConfig, SlotMinutes } from './types'

export function isDaysMode(
  event: Pick<EventConfig, 'availabilityMode'> | { availabilityMode?: AvailabilityMode },
): boolean {
  return event.availabilityMode === 'days'
}

export function slotsPerDay(
  event: Pick<EventConfig, 'startHour' | 'endHour' | 'slotMinutes' | 'availabilityMode'>,
): number {
  if (isDaysMode(event)) return 1
  const minutes = (event.endHour - event.startHour) * 60
  return Math.max(0, Math.floor(minutes / event.slotMinutes))
}

export function totalSlots(
  event: Pick<EventConfig, 'dates' | 'startHour' | 'endHour' | 'slotMinutes' | 'availabilityMode'>,
): number {
  return event.dates.length * slotsPerDay(event)
}

export function slotIndex(dayIndex: number, slotInDay: number, perDay: number): number {
  return dayIndex * perDay + slotInDay
}

export function splitSlotIndex(index: number, perDay: number): { dayIndex: number; slotInDay: number } {
  return {
    dayIndex: Math.floor(index / perDay),
    slotInDay: index % perDay,
  }
}

export function emptyBitset(length: number): Uint8Array {
  return new Uint8Array(Math.ceil(length / 8))
}

export function getBit(bits: Uint8Array, index: number): boolean {
  const byte = bits[index >> 3]
  if (byte === undefined) return false
  return (byte & (1 << (index & 7))) !== 0
}

export function setBit(bits: Uint8Array, index: number, value: boolean): void {
  const i = index >> 3
  const mask = 1 << (index & 7)
  if (value) bits[i] |= mask
  else bits[i] &= ~mask
}

export function toggleBit(bits: Uint8Array, index: number): boolean {
  const next = !getBit(bits, index)
  setBit(bits, index, next)
  return next
}

export function cloneBits(bits: Uint8Array): Uint8Array {
  return new Uint8Array(bits)
}

export function bitsToBase64url(bits: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bits.length; i++) binary += String.fromCharCode(bits[i]!)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function bitsFromBase64url(encoded: string, byteLength?: number): Uint8Array {
  if (!encoded) return emptyBitset((byteLength ?? 0) * 8)
  const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4))
  const binary = atob(b64 + pad)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  if (byteLength !== undefined && out.length < byteLength) {
    const padded = new Uint8Array(byteLength)
    padded.set(out)
    return padded
  }
  return out
}

export function formatSlotClock(
  startHour: number,
  slotInDay: number,
  slotMinutes: SlotMinutes,
): string {
  const totalMinutes = startHour * 60 + slotInDay * slotMinutes
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  const suffix = h >= 12 ? 'p' : 'a'
  const h12 = ((h + 11) % 12) + 1
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, '0')}${suffix}`
}

export function formatSlotRangeLabel(
  event: Pick<
    EventConfig,
    'dates' | 'startHour' | 'endHour' | 'slotMinutes' | 'timezone' | 'availabilityMode'
  >,
  startSlot: number,
  endSlotExclusive: number,
): string {
  if (isDaysMode(event)) {
    const startDate = event.dates[startSlot] ?? ''
    const endDate = event.dates[Math.max(startSlot, endSlotExclusive - 1)] ?? startDate
    if (!startDate) return ''
    if (startDate === endDate) return formatShortDate(startDate)
    return `${formatShortDate(startDate)}–${formatShortDate(endDate)}`
  }

  const perDay = slotsPerDay(event)
  const { dayIndex, slotInDay } = splitSlotIndex(startSlot, perDay)
  const end = splitSlotIndex(endSlotExclusive - 1, perDay)
  const date = event.dates[dayIndex] ?? ''
  const dayLabel = formatShortDate(date)
  const startLabel = formatSlotClock(event.startHour, slotInDay, event.slotMinutes)
  const endMinutes = event.startHour * 60 + (end.slotInDay + 1) * event.slotMinutes
  const endH = Math.floor(endMinutes / 60)
  const endM = endMinutes % 60
  const endSuffix = endH >= 12 ? 'p' : 'a'
  const endH12 = ((endH + 11) % 12) + 1
  const endLabel =
    endM === 0 ? `${endH12}${endSuffix}` : `${endH12}:${String(endM).padStart(2, '0')}${endSuffix}`
  return `${dayLabel} ${startLabel}–${endLabel}`
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatDayParts(isoDate: string): { dow: string; dom: string } {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return { dow: '', dom: isoDate }
  const dt = new Date(Date.UTC(y, m - 1, d))
  return {
    dow: dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
    dom: String(d),
  }
}

/** Monday=0 … Sunday=6 for calendar grid padding */
export function weekdayIndexMondayFirst(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1, d!))
  const sunFirst = dt.getUTCDay() // 0 Sun … 6 Sat
  return (sunFirst + 6) % 7
}

export function slotInstantUtc(
  event: Pick<EventConfig, 'dates' | 'startHour' | 'endHour' | 'slotMinutes' | 'timezone' | 'availabilityMode'>,
  slotIndexValue: number,
): Date {
  if (isDaysMode(event)) {
    const date = event.dates[slotIndexValue]
    if (!date) return new Date(NaN)
    return zonedLocalToUtc(date, 0, 0, event.timezone)
  }

  const perDay = slotsPerDay(event)
  const { dayIndex, slotInDay } = splitSlotIndex(slotIndexValue, perDay)
  const date = event.dates[dayIndex]
  if (!date) return new Date(NaN)
  const minutes = event.startHour * 60 + slotInDay * event.slotMinutes
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return zonedLocalToUtc(date, h, m, event.timezone)
}

function zonedLocalToUtc(isoDate: string, hour: number, minute: number, timeZone: string): Date {
  const [y, mo, d] = isoDate.split('-').map(Number)
  const guess = new Date(Date.UTC(y!, mo! - 1, d!, hour, minute, 0))
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(guess)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  const diff = asUtc - guess.getTime()
  return new Date(guess.getTime() - diff)
}
