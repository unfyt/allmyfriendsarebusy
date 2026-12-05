import type { BestWindow } from '../domain/types'

interface BestTimesProps {
  windows: BestWindow[]
  onPick: (startSlot: number, endSlot: number) => void
  activeStart?: number | null
  daysMode?: boolean
}

export function BestTimes({ windows, onPick, activeStart, daysMode }: BestTimesProps) {
  if (!windows.length) {
    return (
      <p className="muted">
        {daysMode
          ? 'Best days show up once a few friends paint free days.'
          : 'Best times show up once a few friends paint free slots.'}
      </p>
    )
  }

  return (
    <div className="chip-row" aria-label={daysMode ? 'Best days' : 'Best times'}>
      {windows.map((w) => (
        <button
          key={`${w.startSlot}-${w.endSlot}`}
          type="button"
          className={`chip best${activeStart === w.startSlot ? ' active' : ''}`}
          onClick={() => onPick(w.startSlot, w.endSlot)}
        >
          {w.label} · {w.freeCount}/{w.totalRespondents} free
        </button>
      ))}
    </div>
  )
}
