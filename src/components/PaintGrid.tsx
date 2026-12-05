import { useRef, useState } from 'react'
import {
  cloneBits,
  formatSlotClock,
  getBit,
  setBit,
  slotsPerDay,
} from '../domain/slots'
import type { EventConfig } from '../domain/types'

interface PaintGridProps {
  event: EventConfig
  dayIndex: number
  bits: Uint8Array
  onChange: (next: Uint8Array) => void
  readOnly?: boolean
}

/**
 * Touch-native paint: first cell of a gesture sets paint vs erase.
 * Vertical page scroll is allowed until a paint gesture starts on a cell.
 */
export function PaintGrid({ event, dayIndex, bits, onChange, readOnly }: PaintGridProps) {
  const perDay = slotsPerDay(event)
  const painting = useRef(false)
  const mode = useRef<'add' | 'erase'>('add')
  const [paintingUi, setPaintingUi] = useState(false)

  const apply = (slotInDay: number) => {
    if (readOnly) return
    const index = dayIndex * perDay + slotInDay
    const next = cloneBits(bits)
    setBit(next, index, mode.current === 'add')
    onChange(next)
  }

  const onPointerDown = (slotInDay: number, e: React.PointerEvent) => {
    if (readOnly) return
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    painting.current = true
    setPaintingUi(true)
    const index = dayIndex * perDay + slotInDay
    mode.current = getBit(bits, index) ? 'erase' : 'add'
    apply(slotInDay)
  }

  const onPointerEnter = (slotInDay: number) => {
    if (!painting.current || readOnly) return
    apply(slotInDay)
  }

  const endPaint = () => {
    painting.current = false
    setPaintingUi(false)
  }

  const labels = Array.from({ length: perDay }, (_, i) =>
    formatSlotClock(event.startHour, i, event.slotMinutes),
  )

  return (
    <div
      className={`grid-wrap${paintingUi ? ' painting' : ''}`}
      onPointerUp={endPaint}
      onPointerCancel={endPaint}
    >
      <div
        className="paint-grid"
        role="grid"
        aria-label={readOnly ? 'Your availability (read only)' : 'Paint free times'}
      >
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
            const free = getBit(bits, index)
            return (
              <button
                key={slotInDay}
                type="button"
                role="gridcell"
                aria-label={`${labels[slotInDay]} ${free ? 'free' : 'busy'}`}
                aria-pressed={free}
                className={`cell${free ? ' free' : ''}`}
                onPointerDown={(e) => onPointerDown(slotInDay, e)}
                onPointerEnter={() => onPointerEnter(slotInDay)}
                disabled={readOnly}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
