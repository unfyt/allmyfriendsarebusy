import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { store } from '../api/client'
import { loadDisplayName, saveDisplayName } from '../domain/displayName'
import { normalizeDisplayName } from '../domain/ids'
import { setDocumentMeta } from '../domain/meta'
import { rememberRecentHang } from '../domain/recentHangs'
import type { InviteResolve } from '../domain/types'
import { inviteShareUrl } from '../domain/urls'

const IDENTITY_KEY = 'amfab.identity.'

function enterAs(
  eventId: string,
  cleaned: string,
  passphrase: string,
  navigate: ReturnType<typeof useNavigate>,
) {
  localStorage.setItem(
    IDENTITY_KEY + eventId,
    JSON.stringify({ name: cleaned, passphrase: passphrase.trim() || undefined }),
  )
  saveDisplayName(cleaned)
  window.dispatchEvent(new Event('amfab:display-name'))
  navigate(`/e/${eventId}`, { replace: true })
}

/**
 * Join-by-invite lobby — single prefilled-name screen (mock 4 energy).
 * First continue claims the invite to the confirmed name.
 * Reopen after claim: Continue as {confirmed}; otherwise guest (no new pending).
 */
export function InviteJoin() {
  const { token = '' } = useParams()
  const navigate = useNavigate()

  const [invite, setInvite] = useState<InviteResolve | null>(null)
  const [name, setName] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const resolved = await store.resolveInvite(token)
        if (cancelled) return
        if (!resolved) {
          setError('Invite not found')
          setPhase('error')
          return
        }
        setInvite(resolved)
        setName(resolved.displayName || loadDisplayName())
        setPhase('ready')
        const title = resolved.event.title?.trim() || 'Hang'
        setDocumentMeta({
          title,
          description: `You're invited — paint when you're free for ${title} on allmyfriendsarebusy.`,
          url: inviteShareUrl(resolved.token),
        })
        rememberRecentHang({
          id: resolved.event.id,
          title,
          code: resolved.event.shortCode,
        })
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Failed to load invite')
        setPhase('error')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token])

  async function claimAndEnter(cleaned: string) {
    if (!invite) return
    if (invite.event.requiresPassphrase && !passphrase.trim()) {
      setError('This event needs a passphrase.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const claimed = await store.claimInvite({ token: invite.token, displayName: cleaned })
      setInvite(claimed)
      enterAs(claimed.event.id, normalizeDisplayName(claimed.displayName), passphrase, navigate)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim invite')
      setBusy(false)
    }
  }

  function onContinue(e: FormEvent) {
    e.preventDefault()
    if (!invite || busy) return
    const cleaned = normalizeDisplayName(name)
    if (!cleaned) {
      setError('Name yourself so friends know who painted.')
      return
    }
    void claimAndEnter(cleaned)
  }

  function onContinueAsConfirmed() {
    if (!invite || busy) return
    const cleaned = normalizeDisplayName(invite.displayName)
    if (!cleaned) {
      setError('Name yourself so friends know who painted.')
      return
    }
    if (invite.event.requiresPassphrase && !passphrase.trim()) {
      setError('This event needs a passphrase.')
      return
    }
    // Already claimed — resume as confirmed name (idempotent claim).
    void claimAndEnter(cleaned)
  }

  /** Decline reclaim → non-invited guest lobby (invite pending stays with confirmed name). */
  function onJoinAsSomeoneElse() {
    if (!invite) return
    // Drop per-hang identity so EventPage opens the name lobby as a guest.
    localStorage.removeItem(IDENTITY_KEY + invite.event.id)
    navigate(`/e/${invite.event.id}`, { replace: true })
  }

  if (phase === 'loading') {
    return (
      <div className="stack">
        <p className="muted">Loading invite…</p>
      </div>
    )
  }

  if (phase === 'error' || !invite) {
    return (
      <div className="stack">
        <p className="error">{error || 'Missing invite'}</p>
        <Link className="scrap-link" to="/">
          Create a new hang
        </Link>
      </div>
    )
  }

  const { event } = invite
  const alreadyClaimed = invite.status === 'claimed'
  const confirmedName = invite.displayName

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
        <p className="header-bar__meta" title="Event timezone">
          <span>{event.timezone}</span>
        </p>
        <h1 className="hang-title">
          <span className="hang-title__text">{event.title}</span>
        </h1>
      </header>

      {alreadyClaimed ? (
        <div className="sheet stack lobby">
          <h2 className="lobby__title">Welcome back</h2>
          <p className="lobby__hint">
            <span className="lobby__star" aria-hidden="true">
              ★
            </span>
            <span>This invite is already claimed. Continue as the confirmed name, or join as a guest.</span>
          </p>
          {event.requiresPassphrase ? (
            <div className="field">
              <label htmlFor="invitePassClaimed">Passphrase (required)</label>
              <input
                id="invitePassClaimed"
                type="text"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          ) : null}
          {error ? <p className="error">{error}</p> : null}
          <div className="scrap-lift">
            <button className="btn" type="button" disabled={busy} onClick={onContinueAsConfirmed}>
              Continue as {confirmedName}
            </button>
          </div>
          <button className="btn ghost lobby__back" type="button" disabled={busy} onClick={onJoinAsSomeoneElse}>
            Join as someone else
          </button>
          <Link className="btn ghost lobby__back" to="/">
            ← Back
          </Link>
        </div>
      ) : (
        <form className="sheet stack lobby" onSubmit={onContinue}>
          <h2 className="lobby__title">Who are you for this hang?</h2>
          <div className="field">
            <label htmlFor="inviteDisplayName">Your name for this hang</label>
            <input
              id="inviteDisplayName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Maya"
              autoComplete="nickname"
              autoFocus
              maxLength={40}
            />
          </div>
          <p className="lobby__hint">
            <span className="lobby__star" aria-hidden="true">
              ★
            </span>
            <span>This is how friends will see you on the heatmap.</span>
          </p>
          {event.requiresPassphrase ? (
            <div className="field">
              <label htmlFor="invitePass">Passphrase (required)</label>
              <input
                id="invitePass"
                type="text"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          ) : null}
          {error ? <p className="error">{error}</p> : null}
          <div className="scrap-lift">
            <button className="btn" type="submit" disabled={busy}>
              Continue
            </button>
          </div>
          <Link className="btn ghost lobby__back" to="/">
            ← Back
          </Link>
        </form>
      )}
    </div>
  )
}
