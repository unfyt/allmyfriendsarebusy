import { formatSlotClock, slotsPerDay } from '../domain/slots'
import { freeCounts, respondentsWithFreePaint, whoIsFree } from '../domain/bestWindows'
import type { EventConfig, Respondent } from '../domain/types'

interface HeatmapGridProps {
  event: EventConfig
  dayIndex: number
  respondents: Respondent[]
  selectedSlot: number | null
  onSelectSlot: (slotIndex: number) => void
}

function heatClass(count: number, total: number): string {
  if (total === 0 || count === 0) return 'heat-0'
  const ratio = count / total
  if (ratio >= 0.9) return 'heat-5'
  if (ratio >= 0.7) return 'heat-4'
  if (ratio >= 0.5) return 'heat-3'
  if (ratio >= 0.3) return 'heat-2'
  return 'heat-1'
}

export function HeatmapGrid({
  event,
  dayIndex,
  respondents,
  selectedSlot,
  onSelectSlot,
}: HeatmapGridProps) {
  const perDay = slotsPerDay(event)
  const active = respondentsWithFreePaint(event, respondents)
  const counts = freeCounts(event, active)
  const total = active.length
  const labels = Array.from({ length: perDay }, (_, i) =>
    formatSlotClock(event.startHour, i, event.slotMinutes),
  )

  return (
    <div className="grid-wrap">
      <div className="grid-frame">
        <div className="paint-grid" role="grid" aria-label="Group availability heatmap">
          <div className="time-col" aria-hidden>
            {labels.map((label, i) => (
              <div className="time-label" key={`${label}-${i}`}>
                {label}
              </div>
            ))}
          </div>
          <div className="cells">
            {Array.from({ length: perDay }, (_, slotInDay) => {
              const index = dayIndex * perDay + slotInDay
              const count = counts[index] ?? 0
              const selected = selectedSlot === index
              const { free, busy } = whoIsFree(event, active, index)
              return (
                <button
                  key={slotInDay}
                  type="button"
                  role="gridcell"
                  className={`cell ${heatClass(count, total)}${selected ? ' selected' : ''}`}
                  aria-label={`${labels[slotInDay]}, ${count} of ${total} free`}
                  title={
                    total
                      ? `Free: ${free.join(', ') || '—'} · Busy: ${busy.join(', ') || '—'}`
                      : 'Waiting on friends…'
                  }
                  onClick={() => onSelectSlot(index)}
                >
                  <span className="count">{total ? count : ''}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
