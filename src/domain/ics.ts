import { formatSlotRangeLabel, slotInstantUtc } from './slots'
import type { EventConfig, Respondent } from './types'

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function toIcsUtc(d: Date): string {
  return (
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z'
  )
}

function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

/** Build a single VEVENT .ics for a locked contiguous window (or one slot). */
export function buildIcs(event: EventConfig, startSlot: number, endSlotExclusive: number): string {
  const start = slotInstantUtc(event, startSlot)
  const end = slotInstantUtc(event, endSlotExclusive) // end exclusive → start of next slot
  // If endSlot is past last, add slotMinutes to last start
  const endDate = Number.isNaN(end.getTime())
    ? new Date(slotInstantUtc(event, endSlotExclusive - 1).getTime() + event.slotMinutes * 60_000)
    : end

  const uid = `${event.id}-${startSlot}@allmyfriendsarebusy`
  const stamp = toIcsUtc(new Date())
  const summary = escapeText(event.title)
  const description = escapeText(
    `Locked on allmyfriendsarebusy · ${formatSlotRangeLabel(event, startSlot, endSlotExclusive)} (${event.timezone})`,
  )

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//allmyfriendsarebusy//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(endDate)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

export function announcementText(
  event: EventConfig,
  startSlot: number,
  endSlotExclusive: number,
  respondents: Respondent[],
): string {
  const when = formatSlotRangeLabel(event, startSlot, endSlotExclusive)
  const names = respondents.map((r) => r.displayName).join(', ')
  return [
    `We're on for ${event.title}!`,
    `${when} (${event.timezone})`,
    names ? `Who's in: ${names}` : '',
    '— locked on allmyfriendsarebusy',
  ]
    .filter(Boolean)
    .join('\n')
}

export function downloadIcs(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
