import { formatSlotRangeLabel, isDaysMode, slotInstantUtc } from './slots'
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

function toIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, '')
}

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days))
  return dt.toISOString().slice(0, 10)
}

function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

/** Build a single VEVENT .ics for a locked contiguous window (or one slot / day). */
export function buildIcs(event: EventConfig, startSlot: number, endSlotExclusive: number): string {
  const uid = `${event.id}-${startSlot}@allmyfriendsarebusy`
  const stamp = toIcsUtc(new Date())
  const summary = escapeText(event.title)
  const description = escapeText(
    `Locked on allmyfriendsarebusy · ${formatSlotRangeLabel(event, startSlot, endSlotExclusive)} (${event.timezone})`,
  )

  if (isDaysMode(event)) {
    const startDate = event.dates[startSlot]
    const lastDate = event.dates[Math.max(startSlot, endSlotExclusive - 1)]
    if (!startDate || !lastDate) {
      throw new Error('Missing dates for ICS')
    }
    const endExclusive = addDaysISO(lastDate, 1)
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//allmyfriendsarebusy//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${toIcsDate(startDate)}`,
      `DTEND;VALUE=DATE:${toIcsDate(endExclusive)}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n')
  }

  const start = slotInstantUtc(event, startSlot)
  const end = slotInstantUtc(event, endSlotExclusive)
  const endDate = Number.isNaN(end.getTime())
    ? new Date(slotInstantUtc(event, endSlotExclusive - 1).getTime() + event.slotMinutes * 60_000)
    : end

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
