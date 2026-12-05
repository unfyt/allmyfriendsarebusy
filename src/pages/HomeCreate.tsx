import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { store, usingMockStore } from '../api/client'
import type { SlotMinutes } from '../domain/types'

function todayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days))
  return dt.toISOString().slice(0, 10)
}

function enumerateDates(start: string, end: string): string[] {
  if (!start || !end || end < start) return []
  const out: string[] = []
  let cur = start
  while (cur <= end && out.length < 21) {
    out.push(cur)
    cur = addDaysISO(cur, 1)
  }
  return out
}

export function HomeCreate() {
  const navigate = useNavigate()
  const browserTz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto', [])
  const [title, setTitle] = useState('')
  const [startDate, setStartDate] = useState(todayISO())
  const [endDate, setEndDate] = useState(addDaysISO(todayISO(), 2))
  const [startHour, setStartHour] = useState(10)
  const [endHour, setEndHour] = useState(22)
  const [slotMinutes, setSlotMinutes] = useState<SlotMinutes>(30)
  const [timezone, setTimezone] = useState(browserTz)
  const [passphrase, setPassphrase] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const dates = enumerateDates(startDate, endDate)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!title.trim()) {
      setError('Give it a name — even a silly one.')
      return
    }
    if (!dates.length) {
      setError('Pick a date range (up to 21 days).')
      return
    }
    if (endHour <= startHour) {
      setError('Latest hour must be after earliest.')
      return
    }
    setBusy(true)
    try {
      const snap = await store.createEvent({
        title,
        dates,
        startHour,
        endHour,
        slotMinutes,
        timezone,
        preferredWindowSlots: Math.round(120 / slotMinutes),
        passphrase: passphrase.trim() || undefined,
      })
      navigate(`/e/${snap.event.id}?fresh=1`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create event')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="hero">
      <div>
        <h1 className="brand">allmyfriendsarebusy</h1>
        <p className="lede">when2meet, finally designed for your phone.</p>
      </div>

      <form className="stack sheet" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="title">What&apos;s the hang?</label>
          <input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Holiday friend dinner"
            autoComplete="off"
            maxLength={80}
          />
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="startDate">From</label>
            <input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="endDate">To</label>
            <input id="endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="startHour">No earlier than</label>
            <select id="startHour" value={startHour} onChange={(e) => setStartHour(Number(e.target.value))}>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {formatHour(h)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="endHour">No later than</label>
            <select id="endHour" value={endHour} onChange={(e) => setEndHour(Number(e.target.value))}>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h + 1} value={h + 1}>
                  {formatHour(h + 1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="slots">Slot size</label>
            <select
              id="slots"
              value={slotMinutes}
              onChange={(e) => setSlotMinutes(Number(e.target.value) as SlotMinutes)}
            >
              <option value={30}>30 minutes</option>
              <option value={15}>15 minutes</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="tz">Timezone</label>
            <input id="tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} list="tz-list" />
            <datalist id="tz-list">
              <option value={browserTz} />
              <option value="America/Toronto" />
              <option value="America/New_York" />
              <option value="America/Los_Angeles" />
              <option value="Europe/London" />
              <option value="UTC" />
            </datalist>
          </div>
        </div>

        <div className="field">
          <label htmlFor="pass">Optional edit passphrase</label>
          <input
            id="pass"
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Friends need this to change a name later"
            autoComplete="new-password"
          />
        </div>

        {error ? <p className="error">{error}</p> : null}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Creating…' : 'Create & share'}
        </button>
        {usingMockStore ? (
          <p className="muted">Local mock store — no Cloudflare needed for this demo.</p>
        ) : null}
        <p className="muted">
          <Link to="/mockups">Browse scrapbook / chalk UI mockups →</Link>
        </p>
      </form>
    </div>
  )
}

function formatHour(h: number): string {
  if (h === 0 || h === 24) return '12:00 am'
  if (h === 12) return '12:00 pm'
  if (h < 12) return `${h}:00 am`
  return `${h - 12}:00 pm`
}
