import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { store, usingMockStore } from '../api/client'
import { isShortCode, normalizeShortCode } from '../domain/ids'
import { resetDocumentMeta } from '../domain/meta'
import { loadRecentHangs, type RecentHang } from '../domain/recentHangs'
import type { AvailabilityMode, SlotMinutes } from '../domain/types'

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
  while (cur <= end && out.length < 28) {
    out.push(cur)
    cur = addDaysISO(cur, 1)
  }
  return out
}

export function HomeCreate() {
  const navigate = useNavigate()
  const browserTz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto', [])
  const [title, setTitle] = useState('')
  const [mode, setMode] = useState<AvailabilityMode>('days')
  const [startDate, setStartDate] = useState(todayISO())
  const [endDate, setEndDate] = useState(addDaysISO(todayISO(), 13))
  const [startHour, setStartHour] = useState(10)
  const [endHour, setEndHour] = useState(22)
  const [slotMinutes, setSlotMinutes] = useState<SlotMinutes>(30)
  const [timezone, setTimezone] = useState(browserTz)
  const [passphrase, setPassphrase] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [joinBusy, setJoinBusy] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [recent] = useState<RecentHang[]>(() => loadRecentHangs())
  const [recentOpen, setRecentOpen] = useState(false)

  const dates = enumerateDates(startDate, endDate)

  useEffect(() => {
    resetDocumentMeta()
  }, [])

  function setAvailabilityMode(next: AvailabilityMode) {
    setMode(next)
    if (next === 'days') {
      setStartDate(todayISO())
      setEndDate(addDaysISO(todayISO(), 13))
    } else {
      setStartDate(todayISO())
      setEndDate(addDaysISO(todayISO(), 2))
    }
  }

  async function onJoin(e: FormEvent) {
    e.preventDefault()
    setJoinError('')
    const code = normalizeShortCode(joinCode)
    if (!isShortCode(code)) {
      setJoinError('Enter the 6-character hang code.')
      return
    }
    setJoinBusy(true)
    try {
      const snap = await store.getEventByCode(code)
      if (!snap) {
        setJoinError('No hang with that code.')
        return
      }
      navigate(`/e/${snap.event.id}`)
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Could not join')
    } finally {
      setJoinBusy(false)
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!title.trim()) {
      setError('Give it a name — even a silly one.')
      return
    }
    if (!dates.length) {
      setError(mode === 'days' ? 'Pick a date range (up to 28 days).' : 'Pick a date range (up to 28 days).')
      return
    }
    if (mode === 'hours' && endHour <= startHour) {
      setError('Latest hour must be after earliest.')
      return
    }
    setBusy(true)
    try {
      const snap = await store.createEvent({
        title,
        dates,
        startHour: mode === 'days' ? 0 : startHour,
        endHour: mode === 'days' ? 24 : endHour,
        slotMinutes: mode === 'days' ? 30 : slotMinutes,
        availabilityMode: mode,
        timezone,
        preferredWindowSlots: mode === 'days' ? 1 : Math.round(120 / slotMinutes),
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
        <div className="scrap-lift scrap-lift--inline">
          <h1 className="brand">
            allmyfriendsarebusy
            <span className="brand__heart" aria-hidden="true">
              ♥
            </span>
          </h1>
        </div>
      </div>

      <form className="stack sheet join-sheet" onSubmit={onJoin}>
        <div className="field">
          <label htmlFor="joinCode">Got a code?</label>
          <input
            id="joinCode"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="6-character hang code"
            autoComplete="off"
            spellCheck={false}
            maxLength={8}
            inputMode="text"
          />
        </div>
        {joinError ? <p className="error">{joinError}</p> : null}
        <div className="scrap-lift scrap-lift--soft">
          <button className="btn secondary" type="submit" disabled={joinBusy}>
            {joinBusy ? 'Looking…' : 'Join hang'}
          </button>
        </div>

        {recent.length > 0 ? (
          <div className="recent-hangs">
            <button
              type="button"
              className="recent-hangs__toggle"
              aria-expanded={recentOpen}
              onClick={() => setRecentOpen((v) => !v)}
            >
              Recent {recentOpen ? '▴' : '▾'}
            </button>
            {recentOpen ? (
              <ul className="recent-hangs__list" aria-label="Recent hangs">
                {recent.map((hang) => (
                  <li key={hang.id}>
                    <Link className="recent-hangs__link" to={`/e/${hang.id}`}>
                      <span className="recent-hangs__code">{hang.code ?? hang.id.slice(0, 6)}</span>
                      <span className="recent-hangs__title">{hang.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </form>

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

        <div className="field">
          <span className="visually-hidden">Availability mode</span>
          <div className="mode-toggle" role="group" aria-label="Availability mode">
            <button
              type="button"
              className={mode === 'days' ? 'active' : ''}
              aria-pressed={mode === 'days'}
              onClick={() => setAvailabilityMode('days')}
            >
              Days
            </button>
            <button
              type="button"
              className={mode === 'hours' ? 'active' : ''}
              aria-pressed={mode === 'hours'}
              onClick={() => setAvailabilityMode('hours')}
            >
              Hours
            </button>
            <p className="hint">
              {mode === 'days'
                ? 'Which days over the next few weeks? Whole-day free/busy for meetups.'
                : 'Classic 30-min grid — paint when you are free each day.'}
            </p>
          </div>
        </div>

        <div className="row date-range">
          <div className="field">
            <label htmlFor="startDate">From</label>
            <input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="endDate">To</label>
            <input id="endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>

        {mode === 'hours' ? (
          <>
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
          </>
        ) : (
          <div className="field">
            <label htmlFor="tz-days">Timezone</label>
            <input id="tz-days" value={timezone} onChange={(e) => setTimezone(e.target.value)} list="tz-list" />
            <datalist id="tz-list">
              <option value={browserTz} />
              <option value="America/Toronto" />
              <option value="America/New_York" />
              <option value="America/Los_Angeles" />
              <option value="Europe/London" />
              <option value="UTC" />
            </datalist>
          </div>
        )}

        <div className="field">
          <label htmlFor="pass">Optional edit passphrase</label>
          <input
            id="pass"
            type="text"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Friends need this to change a name later"
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        {error ? <p className="error">{error}</p> : null}
        <div className="scrap-lift">
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Create & share'}
          </button>
        </div>
        {usingMockStore ? (
          <p className="muted">Local mock store — no Cloudflare needed for this demo.</p>
        ) : null}
        <p className="muted">
          <Link className="scrap-link" to="/mockups">
            Browse scrapbook / chalk UI mockups →
          </Link>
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
