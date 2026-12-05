import { useRef, useState } from 'react'
import {
  cloneBits,
  formatDayParts,
  getBit,
  setBit,
  weekdayIndexMondayFirst,
} from '../domain/slots'
import type { EventConfig } from '../domain/types'

interface DayPaintGridProps {
  event: EventConfig
  bits: Uint8Array
  onChange: (next: Uint8Array) => void
  readOnly?: boolean
}

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/**
 * Whole-day paint: tap/drag across calendar chips.
 * First cell of a gesture sets add vs erase.
 * Uses elementFromPoint so drag works across chips (pointer capture alone does not).
 */
export function DayPaintGrid({ event, bits, onChange, readOnly }: DayPaintGridProps) {
  const painting = useRef(false)
  const mode = useRef<'add' | 'erase'>('add')
  const lastIndex = useRef<number | null>(null)
  const bitsRef = useRef(bits)
  bitsRef.current = bits
  const [paintingUi, setPaintingUi] = useState(false)

  const apply = (dayIndex: number) => {
    if (readOnly) return
    if (lastIndex.current === dayIndex) return
    lastIndex.current = dayIndex
    const next = cloneBits(bitsRef.current)
    setBit(next, dayIndex, mode.current === 'add')
    bitsRef.current = next
    onChange(next)
  }

  const dayIndexFromPoint = (clientX: number, clientY: number): number | null => {
    const el = document.elementFromPoint(clientX, clientY)
    const chip = el?.closest<HTMLElement>('[data-day-index]')
    if (!chip) return null
    const raw = chip.dataset.dayIndex
    if (raw == null) return null
    const idx = Number(raw)
    return Number.isFinite(idx) ? idx : null
  }

  const onPointerDown = (dayIndex: number, e: React.PointerEvent) => {
    if (readOnly) return
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    painting.current = true
    lastIndex.current = null
    setPaintingUi(true)
    mode.current = getBit(bitsRef.current, dayIndex) ? 'erase' : 'add'
    apply(dayIndex)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!painting.current || readOnly) return
    const idx = dayIndexFromPoint(e.clientX, e.clientY)
    if (idx != null) apply(idx)
  }

  const endPaint = () => {
    painting.current = false
    lastIndex.current = null
    setPaintingUi(false)
  }

  const pad = event.dates[0] ? weekdayIndexMondayFirst(event.dates[0]) : 0

  return (
    <div
      className={`grid-wrap${paintingUi ? ' painting' : ''}`}
      onPointerUp={endPaint}
      onPointerCancel={endPaint}
      onPointerMove={onPointerMove}
    >
      <div className="grid-frame">
        <div
          className="day-calendar"
          role="grid"
          aria-label={readOnly ? 'Your free days (read only)' : 'Paint free days'}
        >
          {DOW.map((d) => (
            <div key={d} className="day-calendar__dow" aria-hidden>
              {d}
            </div>
          ))}
          {Array.from({ length: pad }, (_, i) => (
            <div key={`pad-${i}`} className="day-chip pad" aria-hidden />
          ))}
          {event.dates.map((date, dayIndex) => {
            const free = getBit(bits, dayIndex)
            const { dow, dom } = formatDayParts(date)
            return (
              <button
                key={date}
                type="button"
                role="gridcell"
                data-day-index={dayIndex}
                aria-label={`${dow} ${dom} ${free ? 'free' : 'busy'}`}
                aria-pressed={free}
                className={`day-chip${free ? ' free' : ''}`}
                onPointerDown={(e) => onPointerDown(dayIndex, e)}
                disabled={readOnly}
              >
                <span className="dow">{dow}</span>
                <span className="dom">{dom}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
