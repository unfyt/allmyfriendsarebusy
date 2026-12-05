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
  const lastSlot = useRef<number | null>(null)
  const bitsRef = useRef(bits)
  bitsRef.current = bits
  const [paintingUi, setPaintingUi] = useState(false)

  const apply = (slotInDay: number) => {
    if (readOnly) return
    if (lastSlot.current === slotInDay) return
    lastSlot.current = slotInDay
    const index = dayIndex * perDay + slotInDay
    const next = cloneBits(bitsRef.current)
    setBit(next, index, mode.current === 'add')
    bitsRef.current = next
    onChange(next)
  }

  const slotFromPoint = (clientX: number, clientY: number): number | null => {
    const el = document.elementFromPoint(clientX, clientY)
    const cell = el?.closest<HTMLElement>('[data-slot-in-day]')
    if (!cell) return null
    const raw = cell.dataset.slotInDay
    if (raw == null) return null
    const idx = Number(raw)
    return Number.isFinite(idx) ? idx : null
  }

  const onPointerDown = (slotInDay: number, e: React.PointerEvent) => {
    if (readOnly) return
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    painting.current = true
    lastSlot.current = null
    setPaintingUi(true)
    const index = dayIndex * perDay + slotInDay
    mode.current = getBit(bitsRef.current, index) ? 'erase' : 'add'
    apply(slotInDay)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!painting.current || readOnly) return
    const slot = slotFromPoint(e.clientX, e.clientY)
    if (slot != null) apply(slot)
  }

  const endPaint = () => {
    painting.current = false
    lastSlot.current = null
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
      onPointerMove={onPointerMove}
    >
      <div className="grid-frame">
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
                  data-slot-in-day={slotInDay}
                  aria-label={`${labels[slotInDay]} ${free ? 'free' : 'busy'}`}
                  aria-pressed={free}
                  className={`cell${free ? ' free' : ''}`}
                  onPointerDown={(e) => onPointerDown(slotInDay, e)}
                  disabled={readOnly}
                />
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
