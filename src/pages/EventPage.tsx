import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { store } from '../api/client'
import { BestTimes } from '../components/BestTimes'
import { DayHeatmapGrid } from '../components/DayHeatmapGrid'
import { DayPaintGrid } from '../components/DayPaintGrid'
import { HeatmapGrid } from '../components/HeatmapGrid'
import { PaintGrid } from '../components/PaintGrid'
import {
  formatPaintedNames,
  formatPendingInvitees,
  pendingInviteeNames,
  rankBestWindows,
  respondentsWithFreePaint,
  whoIsFree,
} from '../domain/bestWindows'
import { CHANGE_NAME_EVENT } from '../components/DisplayNameChip'
import { loadDisplayName, saveDisplayName } from '../domain/displayName'
import { announcementText, buildIcs, downloadIcs } from '../domain/ics'
import { normalizeDisplayName } from '../domain/ids'
import { normalizePhoneE164 } from '../domain/phone'
import {
  bitsFromBase64url,
  bitsToBase64url,
  emptyBitset,
  formatShortDate,
  formatSlotRangeLabel,
  isDaysMode,
  slotsPerDay,
  splitSlotIndex,
  totalSlots,
} from '../domain/slots'
import { setDocumentMeta } from '../domain/meta'
import { rememberRecentHang } from '../domain/recentHangs'
import type { EventSnapshot, SmsSendResult } from '../domain/types'
import { eventShareUrl, inviteShareUrl } from '../domain/urls'

type Phase = 'loading' | 'share' | 'name' | 'paint' | 'error'

const IDENTITY_KEY = 'amfab.identity.'

export function EventPage() {
  const { eventId = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const fresh = params.get('fresh') === '1'

  const [snap, setSnap] = useState<EventSnapshot | null>(null)
  const [phase, setPhase] = useState<Phase>('loading')
  const [error, setError] = useState('')
  const [name, setName] = useState(() => loadDisplayName())
  const [passphrase, setPassphrase] = useState('')
  const [dayIndex, setDayIndex] = useState(0)
  const [bits, setBits] = useState<Uint8Array>(() => emptyBitset(0))
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null)
  const [lockWindow, setLockWindow] = useState<{ start: number; end: number } | null>(null)
  const [linkCopied, setLinkCopied] = useState(false)
  const [announceCopied, setAnnounceCopied] = useState(false)
  const [view, setView] = useState<'mine' | 'group'>('mine')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteName, setInviteName] = useState('')
  const [invitePhone, setInvitePhone] = useState('')
  const [inviteConsent, setInviteConsent] = useState(false)
  const [inviteBusy, setInviteBusy] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [inviteLink, setInviteLink] = useState('')
  const [inviteSms, setInviteSms] = useState<SmsSendResult | null>(null)
  const [inviteLinkCopied, setInviteLinkCopied] = useState(false)
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false)
  const [unlockConfirmOpen, setUnlockConfirmOpen] = useState(false)
  const [lockBusy, setLockBusy] = useState(false)
  const [unlockBusy, setUnlockBusy] = useState(false)
  const saveTimer = useRef<number | null>(null)
  const linkCopiedTimer = useRef<number | null>(null)
  const announceCopiedTimer = useRef<number | null>(null)
  const inviteCopiedTimer = useRef<number | null>(null)

  const load = useCallback(async () => {
    try {
      const next = await store.getEvent(eventId)
      if (!next) {
        setError('Event not found')
        setPhase('error')
        return
      }
      setSnap(next)
      if (next.event.lockedSlotIndex != null) {
        const preferred =
          next.event.preferredWindowSlots ??
          (isDaysMode(next.event) ? 1 : Math.round(120 / next.event.slotMinutes))
        setLockWindow({
          start: next.event.lockedSlotIndex,
          end: next.event.lockedSlotIndex + preferred,
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load')
      setPhase('error')
    }
  }, [eventId])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await load()
      if (cancelled) return
      const saved = localStorage.getItem(IDENTITY_KEY + eventId)
      if (fresh) {
        setPhase('share')
      } else if (saved) {
        try {
          const parsed = JSON.parse(saved) as { name: string; passphrase?: string }
          setName(parsed.name)
          setPassphrase(parsed.passphrase ?? '')
          setPhase('paint')
        } catch {
          setPhase('name')
        }
      } else {
        setPhase('name')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [eventId, fresh, load])

  useEffect(() => {
    if (phase === 'loading' || phase === 'error') return
    const tick = () => {
      if (document.visibilityState === 'visible') void load()
    }
    const id = window.setInterval(tick, 7000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [phase, load])

  useEffect(() => {
    function onRequestChangeName(e: Event) {
      const detail = (e as CustomEvent<{ eventId?: string }>).detail
      if (detail?.eventId && detail.eventId !== eventId) return
      try {
        localStorage.removeItem(IDENTITY_KEY + eventId)
      } catch {
        /* ignore quota / private mode */
      }
      if (saveTimer.current) {
        window.clearTimeout(saveTimer.current)
        saveTimer.current = null
      }
      setSaveState('idle')
      setError('')
      setSelectedSlot(null)
      // Keep `name` prefilled so same-name rejoin resumes availability; do not wipe rows.
      setPhase('name')
      if (fresh) navigate(`/e/${eventId}`, { replace: true })
    }
    window.addEventListener(CHANGE_NAME_EVENT, onRequestChangeName)
    return () => window.removeEventListener(CHANGE_NAME_EVENT, onRequestChangeName)
  }, [eventId, fresh, navigate])

  useEffect(() => {
    if (!snap || phase !== 'paint' || !name) return
    const n = totalSlots(snap.event)
    const mine = snap.respondents.find(
      (r) => r.displayName.localeCompare(name, undefined, { sensitivity: 'accent' }) === 0,
    )
    setBits(mine ? bitsFromBase64url(mine.freeBits, Math.ceil(n / 8)) : emptyBitset(n))
  }, [snap?.event.id, phase, name]) // eslint-disable-line react-hooks/exhaustive-deps

  const shareUrl = useMemo(() => eventShareUrl(eventId), [eventId])

  useEffect(() => {
    if (!snap) return
    const title = snap.event.title?.trim() || 'Hang'
    const modeLabel = snap.event.availabilityMode === 'days' ? 'days' : 'hours'
    setDocumentMeta({
      title,
      description: `When are you free for ${title}? Paint your ${modeLabel} on allmyfriendsarebusy.`,
      url: shareUrl,
    })
  }, [snap, shareUrl])

  useEffect(() => {
    if (!snap) return
    rememberRecentHang({
      id: snap.event.id,
      title: snap.event.title?.trim() || 'Hang',
      code: snap.event.shortCode,
    })
  }, [snap?.event.id, snap?.event.title, snap?.event.shortCode]) // eslint-disable-line react-hooks/exhaustive-deps

  const best = useMemo(
    () => (snap ? rankBestWindows(snap.event, snap.respondents, 3) : []),
    [snap],
  )

  function flashLinkCopied() {
    setLinkCopied(true)
    if (linkCopiedTimer.current) window.clearTimeout(linkCopiedTimer.current)
    linkCopiedTimer.current = window.setTimeout(() => setLinkCopied(false), 1600)
  }

  function flashAnnounceCopied() {
    setAnnounceCopied(true)
    if (announceCopiedTimer.current) window.clearTimeout(announceCopiedTimer.current)
    announceCopiedTimer.current = window.setTimeout(() => setAnnounceCopied(false), 1600)
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      flashLinkCopied()
    } catch {
      setError('Could not copy — select the link manually')
    }
  }

  async function nativeShare() {
    if (!navigator.share) return copyLink()
    try {
      await navigator.share({
        title: snap?.event.title ?? 'allmyfriendsarebusy',
        text: `When are you free for ${snap?.event.title}?`,
        url: shareUrl,
      })
    } catch {
      /* user cancelled */
    }
  }

  function openInvite() {
    setInviteName('')
    setInvitePhone('')
    setInviteConsent(false)
    setInviteError('')
    setInviteLink('')
    setInviteSms(null)
    setInviteLinkCopied(false)
    setInviteOpen(true)
  }

  function closeInvite() {
    setInviteOpen(false)
    setInviteBusy(false)
    setInviteError('')
  }

  async function submitInvite(e: FormEvent) {
    e.preventDefault()
    const cleaned = normalizeDisplayName(inviteName)
    if (!cleaned) {
      setInviteError('Friend’s name is required.')
      return
    }
    if (!normalizePhoneE164(invitePhone)) {
      setInviteError('Need a real phone (+1… or 10 digits).')
      return
    }
    if (!inviteConsent) {
      setInviteError('Check that you have their okay to text.')
      return
    }
    setInviteBusy(true)
    setInviteError('')
    try {
      const created = await store.createInvite({
        eventId,
        displayName: cleaned,
        phone: invitePhone,
        consent: true,
        organizerName: normalizeDisplayName(name) || undefined,
      })
      const link = created.joinUrl || inviteShareUrl(created.token)
      setInviteLink(link)
      setInviteSms(created.sms ?? null)
      setInviteName(created.displayName)
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Could not create invite')
    } finally {
      setInviteBusy(false)
    }
  }

  async function copyInviteLink() {
    if (!inviteLink) return
    try {
      await navigator.clipboard.writeText(inviteLink)
      setInviteLinkCopied(true)
      if (inviteCopiedTimer.current) window.clearTimeout(inviteCopiedTimer.current)
      inviteCopiedTimer.current = window.setTimeout(() => setInviteLinkCopied(false), 1600)
    } catch {
      setInviteError('Could not copy — select the link manually')
    }
  }

  function onNameSubmit(e: FormEvent) {
    e.preventDefault()
    const cleaned = normalizeDisplayName(name)
    if (!cleaned) {
      setError('Name yourself so friends know who painted.')
      return
    }
    if (snap?.event.requiresPassphrase && !passphrase.trim()) {
      setError('This event needs a passphrase.')
      return
    }
    localStorage.setItem(
      IDENTITY_KEY + eventId,
      JSON.stringify({ name: cleaned, passphrase: passphrase.trim() || undefined }),
    )
    saveDisplayName(cleaned)
    window.dispatchEvent(new Event('amfab:display-name'))
    setName(cleaned)
    setError('')
    setPhase('paint')
  }

  function scheduleSave(nextBits: Uint8Array) {
    setBits(nextBits)
    setSaveState('saving')
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(async () => {
      try {
        const updated = await store.upsertAvailability({
          eventId,
          displayName: normalizeDisplayName(name),
          passphrase: passphrase || undefined,
          freeBits: bitsToBase64url(nextBits),
        })
        setSnap(updated)
        setSaveState('saved')
      } catch (err) {
        setSaveState('error')
        setError(err instanceof Error ? err.message : 'Save failed')
      }
    }, 450)
  }

  function pendingLockWindow(): { start: number; end: number } | null {
    if (!snap) return null
    if (lockWindow) return lockWindow
    if (selectedSlot == null) return null
    const preferred =
      snap.event.preferredWindowSlots ??
      (isDaysMode(snap.event) ? 1 : Math.round(120 / snap.event.slotMinutes))
    const perDay = slotsPerDay(snap.event)
    const { dayIndex: d } = splitSlotIndex(selectedSlot, perDay)
    const dayEnd = isDaysMode(snap.event) ? totalSlots(snap.event) : (d + 1) * perDay
    return { start: selectedSlot, end: Math.min(selectedSlot + preferred, dayEnd) }
  }

  function openLockConfirm() {
    if (!pendingLockWindow()) return
    setError('')
    setLockConfirmOpen(true)
  }

  function closeLockConfirm() {
    if (lockBusy) return
    setLockConfirmOpen(false)
  }

  async function lockSelected() {
    if (!snap || selectedSlot == null) return
    const pending = pendingLockWindow()
    if (!pending) return
    setLockBusy(true)
    try {
      const updated = await store.lockEvent({ eventId, slotIndex: selectedSlot })
      setSnap(updated)
      setLockWindow(pending)
      setLockConfirmOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lock failed')
    } finally {
      setLockBusy(false)
    }
  }

  function lockWindowPick(start: number, end: number) {
    setSelectedSlot(start)
    setLockWindow({ start, end })
    if (snap && !isDaysMode(snap.event)) {
      const perDay = slotsPerDay(snap.event)
      setDayIndex(splitSlotIndex(start, perDay).dayIndex)
    }
  }

  async function confirmLock() {
    if (!snap || !lockWindow) return
    setLockBusy(true)
    try {
      const updated = await store.lockEvent({ eventId, slotIndex: lockWindow.start })
      setSnap(updated)
      setLockConfirmOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lock failed')
    } finally {
      setLockBusy(false)
    }
  }

  function openUnlockConfirm() {
    setError('')
    setUnlockConfirmOpen(true)
  }

  function closeUnlockConfirm() {
    if (unlockBusy) return
    setUnlockConfirmOpen(false)
  }

  async function confirmUnlock() {
    if (!snap) return
    setUnlockBusy(true)
    try {
      const updated = await store.unlockEvent({ eventId })
      setSnap(updated)
      setUnlockConfirmOpen(false)
      // Keep lockWindow as the pending pick so re-lock is one tap away.
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unlock failed')
    } finally {
      setUnlockBusy(false)
    }
  }

  useEffect(() => {
    if (!lockConfirmOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !lockBusy) setLockConfirmOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lockConfirmOpen, lockBusy])

  useEffect(() => {
    if (!unlockConfirmOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !unlockBusy) setUnlockConfirmOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [unlockConfirmOpen, unlockBusy])

  if (phase === 'loading') {
    return (
      <div className="stack">
        <p className="muted">Loading hang…</p>
      </div>
    )
  }

  if (phase === 'error' || !snap) {
    return (
      <div className="stack">
        <p className="error">{error || 'Missing event'}</p>
        <Link className="scrap-link" to="/">
          Create a new one
        </Link>
      </div>
    )
  }

  const { event, respondents, invitees } = snap
  const days = isDaysMode(event)
  const locked = event.lockedSlotIndex != null
  const paintedNames = respondentsWithFreePaint(event, respondents).map((r) => r.displayName)
  const pendingNames = pendingInviteeNames(event, respondents, invitees)
  const pendingLock = pendingLockWindow()
  const pendingLockLabel = pendingLock
    ? formatSlotRangeLabel(event, pendingLock.start, pendingLock.end)
    : ''

  return (
    <div className="stack">
      <header className="header-bar">
        <div className="header-bar__nav">
          <div className="scrap-lift scrap-lift--inline">
            <Link to="/" className="brand">
              allmyfriendsarebusy
              <span className="brand__heart" aria-hidden="true">
                ♥
              </span>
            </Link>
          </div>
        </div>
        <p className="header-bar__meta" title="Save status and event timezone">
          {phase === 'paint' ? (
            <>
              <span
                className={`status-dot ${saveState === 'saving' ? 'saving' : saveState === 'error' ? 'error' : ''}`}
              />
              <span>{saveState === 'saving' ? 'Saving' : saveState === 'error' ? 'Save error' : 'Saved'}</span>
              <span className="header-bar__meta-sep" aria-hidden="true">
                ·
              </span>
            </>
          ) : null}
          <span>{event.timezone}</span>
        </p>
        <h1 className="hang-title">
          <span className="hang-title__text">{event.title}</span>
        </h1>
      </header>

      {locked && lockWindow ? (
        <div className="banner">
          Scheduled · {formatSlotRangeLabel(event, lockWindow.start, lockWindow.end)}
        </div>
      ) : null}

      {phase === 'share' ? (
        <div className="sheet stack">
          <h2>Share the link</h2>
          <p className="muted">Drop it in the group chat. That&apos;s the whole invite.</p>
          <input readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} />
          {event.shortCode ? (
            <div className="field">
              <label htmlFor="shortCode">Or join code</label>
              <input
                id="shortCode"
                readOnly
                value={event.shortCode}
                onFocus={(e) => e.currentTarget.select()}
              />
              <p className="muted">Friends can type this on the home screen.</p>
            </div>
          ) : null}
          <div className="row">
            <div className="scrap-lift">
              <button type="button" className="btn" onClick={() => void copyLink()}>
                {linkCopied ? 'Copied' : 'Copy link'}
              </button>
            </div>
            <div className="scrap-lift scrap-lift--soft">
              <button type="button" className="btn secondary" onClick={() => void nativeShare()}>
                Share…
              </button>
            </div>
          </div>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              navigate(`/e/${eventId}`, { replace: true })
              setPhase('name')
            }}
          >
            Continue to paint →
          </button>
        </div>
      ) : null}

      {phase === 'name' ? (
        <form className="sheet stack lobby" onSubmit={onNameSubmit}>
          <h2 className="lobby__title">Who are you for this hang?</h2>
          <div className="field">
            <label htmlFor="displayName">Your name for this hang</label>
            <input
              id="displayName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Maya"
              autoComplete="nickname"
              autoFocus
            />
          </div>
          <p className="lobby__hint">
            <span className="lobby__star" aria-hidden="true">
              ★
            </span>
            <span>This is how friends will see you on the heatmap.</span>
          </p>
          <div className="field">
            <label htmlFor="pass">
              Passphrase {event.requiresPassphrase ? '(required)' : '(optional)'}
            </label>
            <input
              id="pass"
              type="text"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          {error ? <p className="error">{error}</p> : null}
          <div className="scrap-lift">
            <button className="btn" type="submit">
              Continue
            </button>
          </div>
          <Link className="btn ghost lobby__back" to="/">
            ← Back
          </Link>
        </form>
      ) : null}

      {phase === 'paint' ? (
        <>
          {paintedNames.length === 0 ? (
            <p className="muted">Waiting on the first friend to paint…</p>
          ) : (
            <p className="muted">{formatPaintedNames(paintedNames)}</p>
          )}
          {pendingNames.length > 0 ? (
            <p className="muted">{formatPendingInvitees(pendingNames)}</p>
          ) : null}

          <BestTimes
            windows={best}
            onPick={lockWindowPick}
            activeStart={lockWindow?.start}
            daysMode={days}
          />

          <div className="chip-row">
            <button type="button" className={`chip${view === 'mine' ? ' active' : ''}`} onClick={() => setView('mine')}>
              {days ? 'My free days' : 'My free times'}
            </button>
            <button type="button" className={`chip${view === 'group' ? ' active' : ''}`} onClick={() => setView('group')}>
              Group heatmap
            </button>
          </div>

          {!days ? (
            <div className="date-pills" role="tablist" aria-label="Days">
              {event.dates.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={dayIndex === i}
                  className={`chip${dayIndex === i ? ' active' : ''}`}
                  onClick={() => setDayIndex(i)}
                >
                  {formatShortDate(d)}
                </button>
              ))}
            </div>
          ) : (
            <p className="muted">
              {view === 'mine'
                ? 'Paint whole days free. Drag across a range — first tap sets add or erase.'
                : 'Tap a day to see who is free, then lock the best one.'}
            </p>
          )}

          {view === 'mine' ? (
            days ? (
              <DayPaintGrid event={event} bits={bits} onChange={scheduleSave} readOnly={locked} />
            ) : (
              <PaintGrid
                event={event}
                dayIndex={dayIndex}
                bits={bits}
                onChange={scheduleSave}
                readOnly={locked}
              />
            )
          ) : days ? (
            <DayHeatmapGrid
              event={event}
              respondents={respondents}
              selectedSlot={selectedSlot}
              onSelectSlot={(idx) => {
                setSelectedSlot(idx)
                const preferred = event.preferredWindowSlots ?? 1
                setLockWindow({
                  start: idx,
                  end: Math.min(idx + preferred, totalSlots(event)),
                })
              }}
            />
          ) : (
            <HeatmapGrid
              event={event}
              dayIndex={dayIndex}
              respondents={respondents}
              selectedSlot={selectedSlot}
              onSelectSlot={(idx) => {
                setSelectedSlot(idx)
                const preferred = event.preferredWindowSlots ?? Math.round(120 / event.slotMinutes)
                const perDay = slotsPerDay(event)
                const { dayIndex: d } = splitSlotIndex(idx, perDay)
                const dayEnd = (d + 1) * perDay
                setLockWindow({ start: idx, end: Math.min(idx + preferred, dayEnd) })
              }}
            />
          )}

          {selectedSlot != null && view === 'group' ? (
            <SlotDetail event={event} respondents={respondents} slotIndex={selectedSlot} />
          ) : null}

          {error ? <p className="error">{error}</p> : null}

          {!locked ? (
            <div className="sheet stack">
              <h3>{days ? 'Lock a day' : 'Lock a time'}</h3>
              <p className="muted">
                {lockWindow
                  ? formatSlotRangeLabel(event, lockWindow.start, lockWindow.end)
                  : days
                    ? 'Pick a best-day chip or a heatmap day.'
                    : 'Pick a best-time chip or a heatmap cell.'}
              </p>
              <p className="muted">Don&apos;t lock until everyone has submitted.</p>
              <div className="row">
                <div className="scrap-lift">
                  <button
                    type="button"
                    className="btn"
                    disabled={!lockWindow && selectedSlot == null}
                    onClick={openLockConfirm}
                  >
                    Lock it
                  </button>
                </div>
                <div className="scrap-lift scrap-lift--soft">
                  <button
                    type="button"
                    className="btn secondary"
                    disabled={!lockWindow}
                    onClick={() => {
                      if (!lockWindow) return
                      const text = announcementText(event, lockWindow.start, lockWindow.end, respondents)
                      void navigator.clipboard.writeText(text)
                      flashAnnounceCopied()
                    }}
                  >
                    {announceCopied ? 'Copied text' : 'Copy announcement'}
                  </button>
                </div>
              </div>
            </div>
          ) : lockWindow ? (
            <div className="sheet stack">
              <h3>Locked in</h3>
              <p className="muted">{formatSlotRangeLabel(event, lockWindow.start, lockWindow.end)}</p>
              <div className="row">
                <div className="scrap-lift">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      const ics = buildIcs(event, lockWindow.start, lockWindow.end)
                      downloadIcs(`${event.title.replace(/\s+/g, '-').toLowerCase()}.ics`, ics)
                    }}
                  >
                    Download .ics
                  </button>
                </div>
                <div className="scrap-lift scrap-lift--soft">
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={() => {
                      const text = announcementText(event, lockWindow.start, lockWindow.end, respondents)
                      void navigator.clipboard.writeText(text)
                      flashAnnounceCopied()
                    }}
                  >
                    {announceCopied ? 'Copied' : 'Copy announcement'}
                  </button>
                </div>
              </div>
              <button type="button" className="btn ghost" onClick={openUnlockConfirm}>
                Unlock
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      {phase === 'name' || phase === 'paint' ? (
        <div className={`room-invite-dock${inviteOpen ? ' room-invite-dock--open' : ''}`}>
          <div className="scrap-lift scrap-lift--soft room-invite-dock__bar">
            <RoomInviteBar
              shortCode={event.shortCode}
              linkCopied={linkCopied}
              onCopyLink={() => void copyLink()}
              onInviteFriend={openInvite}
            />
          </div>
          {inviteOpen ? (
            <div className="scrap-lift room-invite-dock__sheet">
              <div className="sheet stack invite-friend" role="dialog" aria-labelledby="invite-friend-title">
                <p className="invite-friend__hang muted">{event.title}</p>
                <h2 id="invite-friend-title" className="invite-friend__title">
                  Invite a friend
                  <span className="invite-friend__heart" aria-hidden="true">
                    ♥
                  </span>
                </h2>

                {inviteLink ? (
                  <>
                    <p className="muted">{inviteSmsStatusMessage(inviteName, inviteSms)}</p>
                    <input readOnly value={inviteLink} onFocus={(e) => e.currentTarget.select()} />
                    <div className="row">
                      <div className="scrap-lift">
                        <button type="button" className="btn" onClick={() => void copyInviteLink()}>
                          {inviteLinkCopied ? 'Copied' : 'Copy /i/ link'}
                        </button>
                      </div>
                      <button type="button" className="btn ghost" onClick={closeInvite}>
                        Done
                      </button>
                    </div>
                  </>
                ) : (
                  <form className="stack" onSubmit={(e) => void submitInvite(e)}>
                    <div className="field">
                      <label htmlFor="inviteFriendName">Friend&apos;s name</label>
                      <input
                        id="inviteFriendName"
                        value={inviteName}
                        onChange={(e) => setInviteName(e.target.value)}
                        placeholder="Maya"
                        autoComplete="off"
                        maxLength={40}
                        autoFocus
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="inviteFriendPhone">Phone number</label>
                      <input
                        id="inviteFriendPhone"
                        value={invitePhone}
                        onChange={(e) => setInvitePhone(e.target.value)}
                        placeholder="+1 416…"
                        inputMode="tel"
                        autoComplete="tel"
                      />
                    </div>
                    <label className="invite-friend__consent">
                      <input
                        type="checkbox"
                        checked={inviteConsent}
                        onChange={(e) => setInviteConsent(e.target.checked)}
                      />
                      <span>I have their okay to text about this hang.</span>
                    </label>
                    <p className="invite-friend__stop muted">
                      STOP: Only invite people who want to hear about our hangs.
                    </p>
                    {inviteError ? <p className="error">{inviteError}</p> : null}
                    <div className="scrap-lift">
                      <button className="btn" type="submit" disabled={inviteBusy}>
                        {inviteBusy ? 'Creating…' : 'Send invite'}
                      </button>
                    </div>
                    <button type="button" className="btn ghost" onClick={closeInvite} disabled={inviteBusy}>
                      Cancel
                    </button>
                  </form>
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {lockConfirmOpen && phase === 'paint' && !locked
        ? createPortal(
            <div
              className="lock-confirm-backdrop"
              role="presentation"
              onClick={(e) => {
                if (e.target === e.currentTarget) closeLockConfirm()
              }}
            >
              <div
                className="scrap-lift lock-confirm"
                role="dialog"
                aria-modal="true"
                aria-labelledby="lock-confirm-title"
                aria-describedby="lock-confirm-body"
              >
                <div className="sheet stack lock-confirm__sheet">
                  <h2 id="lock-confirm-title" className="lock-confirm__title">
                    Lock this in?
                    <span className="lock-confirm__mark" aria-hidden="true">
                      ♥
                    </span>
                  </h2>
                  {pendingLockLabel ? <p className="lock-confirm__when">{pendingLockLabel}</p> : null}
                  <p id="lock-confirm-body" className="muted lock-confirm__body">
                    Locking is when you&apos;re actually meeting — don&apos;t do it until everyone has
                    submitted availability. Friends may get a locked text; you can unlock later if
                    plans shift.
                  </p>
                  <div className="row lock-confirm__actions">
                    <div className="scrap-lift scrap-lift--soft">
                      <button
                        type="button"
                        className="btn secondary"
                        disabled={lockBusy}
                        onClick={closeLockConfirm}
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="scrap-lift">
                      <button
                        type="button"
                        className="btn"
                        disabled={lockBusy}
                        autoFocus
                        onClick={() => {
                          if (lockWindow) void confirmLock()
                          else void lockSelected()
                        }}
                      >
                        {lockBusy ? 'Locking…' : 'Yes, lock it'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {unlockConfirmOpen && phase === 'paint' && locked
        ? createPortal(
            <div
              className="lock-confirm-backdrop"
              role="presentation"
              onClick={(e) => {
                if (e.target === e.currentTarget) closeUnlockConfirm()
              }}
            >
              <div
                className="scrap-lift lock-confirm"
                role="dialog"
                aria-modal="true"
                aria-labelledby="unlock-confirm-title"
                aria-describedby="unlock-confirm-body"
              >
                <div className="sheet stack lock-confirm__sheet">
                  <h2 id="unlock-confirm-title" className="lock-confirm__title">
                    Unlock this hang?
                    <span className="lock-confirm__mark" aria-hidden="true">
                      ♥
                    </span>
                  </h2>
                  {lockWindow ? (
                    <p className="lock-confirm__when">
                      {formatSlotRangeLabel(event, lockWindow.start, lockWindow.end)}
                    </p>
                  ) : null}
                  <p id="unlock-confirm-body" className="muted lock-confirm__body">
                    Painting and best windows come back. No new texts go out.
                  </p>
                  <div className="row lock-confirm__actions">
                    <div className="scrap-lift scrap-lift--soft">
                      <button
                        type="button"
                        className="btn secondary"
                        disabled={unlockBusy}
                        onClick={closeUnlockConfirm}
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="scrap-lift">
                      <button
                        type="button"
                        className="btn"
                        disabled={unlockBusy}
                        autoFocus
                        onClick={() => void confirmUnlock()}
                      >
                        {unlockBusy ? 'Unlocking…' : 'Yes, unlock'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}

function inviteSmsStatusMessage(inviteeName: string, sms: SmsSendResult | null): string {
  if (!sms) {
    return `Invite ready for ${inviteeName}. Copy the link to share.`
  }
  if (sms.status === 'sent') {
    return `Texted ${inviteeName}. Link below if they need it again.`
  }
  if (sms.status === 'error') {
    return `Invite saved for ${inviteeName}, but SMS failed — copy the link.`
  }
  switch (sms.reason) {
    case 'missing_twilio_config':
    case 'mock_no_twilio':
      return `Invite ready for ${inviteeName}. SMS isn’t configured yet — copy the link.`
    case 'kill_switch':
      return `Invite ready for ${inviteeName}. SMS is paused — copy the link.`
    case 'phone_event_cap':
    case 'kind_already_sent':
      return `Invite ready for ${inviteeName}. That number already hit the SMS cap — copy the link.`
    case 'daily_cap':
      return `Invite ready for ${inviteeName}. Daily SMS cap hit — copy the link.`
    case 'opted_out':
      return `Invite ready for ${inviteeName}. That number opted out of texts — copy the link.`
    default:
      return `Invite ready for ${inviteeName}. SMS skipped — copy the link.`
  }
}

function RoomInviteBar({
  shortCode,
  linkCopied,
  onCopyLink,
  onInviteFriend,
}: {
  shortCode?: string | null
  linkCopied: boolean
  onCopyLink: () => void
  onInviteFriend: () => void
}) {
  const code = shortCode?.trim()
  return (
    <div className="room-invite" role="region" aria-label="Share this hang">
      {code ? (
        <div className="room-invite__code-block">
          <span className="room-invite__label">Room code</span>
          <span className="room-invite__code" aria-label={`Join code ${code}`}>
            {code}
          </span>
        </div>
      ) : (
        <p className="room-invite__hint muted">Share the link so friends can paint.</p>
      )}
      <div className="room-invite__actions">
        <div className="scrap-lift scrap-lift--soft room-invite__copy-wrap">
          <button type="button" className="btn secondary room-invite__copy" onClick={onCopyLink}>
            {linkCopied ? 'Copied' : 'Copy link'}
          </button>
        </div>
        <div className="scrap-lift room-invite__copy-wrap">
          <button type="button" className="btn room-invite__copy" onClick={onInviteFriend}>
            Invite a friend
          </button>
        </div>
      </div>
    </div>
  )
}

function SlotDetail({
  event,
  respondents,
  slotIndex,
}: {
  event: EventSnapshot['event']
  respondents: EventSnapshot['respondents']
  slotIndex: number
}) {
  const { free, busy } = whoIsFree(event, respondents, slotIndex)
  return (
    <div className="sheet">
      <div className="muted" style={{ marginBottom: '0.35rem' }}>
        {formatSlotRangeLabel(event, slotIndex, slotIndex + 1)}
      </div>
      <div>
        <strong>Free:</strong> {free.join(', ') || '—'}
      </div>
      <div>
        <strong>Busy:</strong> {busy.join(', ') || '—'}
      </div>
    </div>
  )
}
