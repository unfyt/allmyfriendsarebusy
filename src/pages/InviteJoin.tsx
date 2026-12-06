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

/**
 * Join-by-invite lobby — single prefilled-name screen (mock 4 energy).
 * No separate confirm. Continue writes cookies + per-event identity, then paint.
 */
export function InviteJoin() {
  const { token = '' } = useParams()
  const navigate = useNavigate()

  const [invite, setInvite] = useState<InviteResolve | null>(null)
  const [name, setName] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState('')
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

  function onContinue(e: FormEvent) {
    e.preventDefault()
    if (!invite) return
    const cleaned = normalizeDisplayName(name)
    if (!cleaned) {
      setError('Name yourself so friends know who painted.')
      return
    }
    if (invite.event.requiresPassphrase && !passphrase.trim()) {
      setError('This event needs a passphrase.')
      return
    }
    const eventId = invite.event.id
    localStorage.setItem(
      IDENTITY_KEY + eventId,
      JSON.stringify({ name: cleaned, passphrase: passphrase.trim() || undefined }),
    )
    saveDisplayName(cleaned)
    window.dispatchEvent(new Event('amfab:display-name'))
    setError('')
    navigate(`/e/${eventId}`, { replace: true })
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
          <button className="btn" type="submit">
            Continue
          </button>
        </div>
        <Link className="btn ghost lobby__back" to="/">
          ← Back
        </Link>
      </form>
    </div>
  )
}
