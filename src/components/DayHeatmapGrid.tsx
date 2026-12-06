import { formatDayParts, weekdayIndexMondayFirst } from '../domain/slots'
import { freeCounts, respondentsWithFreePaint, whoIsFree } from '../domain/bestWindows'
import type { EventConfig, Respondent } from '../domain/types'

interface DayHeatmapGridProps {
  event: EventConfig
  respondents: Respondent[]
  selectedSlot: number | null
  onSelectSlot: (slotIndex: number) => void
}

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function heatClass(count: number, total: number): string {
  if (total === 0 || count === 0) return ''
  const ratio = count / total
  if (ratio >= 0.9) return 'heat-5'
  if (ratio >= 0.7) return 'heat-4'
  if (ratio >= 0.5) return 'heat-3'
  if (ratio >= 0.3) return 'heat-2'
  return 'heat-1'
}

export function DayHeatmapGrid({
  event,
  respondents,
  selectedSlot,
  onSelectSlot,
}: DayHeatmapGridProps) {
  const active = respondentsWithFreePaint(event, respondents)
  const counts = freeCounts(event, active)
  const total = active.length
  const pad = event.dates[0] ? weekdayIndexMondayFirst(event.dates[0]) : 0

  return (
    <div className="grid-wrap">
      <div className="grid-frame">
        <div className="day-calendar" role="grid" aria-label="Group free-day heatmap">
          {DOW.map((d) => (
            <div key={d} className="day-calendar__dow" aria-hidden>
              {d}
            </div>
          ))}
          {Array.from({ length: pad }, (_, i) => (
            <div key={`pad-${i}`} className="day-chip pad" aria-hidden />
          ))}
          {event.dates.map((date, dayIndex) => {
            const count = counts[dayIndex] ?? 0
            const selected = selectedSlot === dayIndex
            const { free, busy } = whoIsFree(event, active, dayIndex)
            const { dow, dom } = formatDayParts(date)
            const heat = heatClass(count, total)
            return (
              <button
                key={date}
                type="button"
                role="gridcell"
                className={`day-chip ${heat}${selected ? ' selected' : ''}`}
                aria-label={`${dow} ${dom}, ${count} of ${total} free`}
                title={
                  total
                    ? `Free: ${free.join(', ') || '—'} · Busy: ${busy.join(', ') || '—'}`
                    : 'Waiting on friends…'
                }
                onClick={() => onSelectSlot(dayIndex)}
              >
                <span className="dow">{dow}</span>
                <span className="dom">{dom}</span>
                <span className="count">{total ? `${count}/${total}` : ''}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
