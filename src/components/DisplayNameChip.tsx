import { useEffect, useState, type FormEvent } from 'react'
import { useMatch } from 'react-router-dom'
import { loadDisplayName, saveDisplayName } from '../domain/displayName'
import { normalizeDisplayName } from '../domain/ids'

/** Fired when the in-room chip asks EventPage to return to the identity lobby. */
export const CHANGE_NAME_EVENT = 'amfab:request-change-name'

export function DisplayNameChip() {
  const roomMatch = useMatch('/e/:eventId')
  const eventId = roomMatch?.params.eventId
  const inRoom = Boolean(eventId)

  const [name, setName] = useState(() => loadDisplayName())
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [draft, setDraft] = useState(name)
  const [chromeForEvent, setChromeForEvent] = useState(eventId)

  // Drop edit/confirm chrome when leaving or switching hangs (adjust state during render).
  if (chromeForEvent !== eventId) {
    setChromeForEvent(eventId)
    if (editing) setEditing(false)
    if (confirming) setConfirming(false)
  }

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'amfab.displayName') setName(normalizeDisplayName(e.newValue ?? ''))
    }
    const onLocal = () => setName(loadDisplayName())
    window.addEventListener('storage', onStorage)
    window.addEventListener('amfab:display-name', onLocal)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('amfab:display-name', onLocal)
    }
  }, [])

  function startEdit() {
    setDraft(name)
    setEditing(true)
  }

  function commit(e?: FormEvent) {
    e?.preventDefault()
    const cleaned = normalizeDisplayName(draft)
    saveDisplayName(cleaned)
    setName(cleaned)
    setEditing(false)
    window.dispatchEvent(new Event('amfab:display-name'))
  }

  function requestChangeName() {
    if (!eventId) return
    setConfirming(false)
    window.dispatchEvent(
      new CustomEvent(CHANGE_NAME_EVENT, { detail: { eventId } }),
    )
  }

  if (inRoom) {
    if (confirming) {
      return (
        <div className="name-chip name-chip--confirm" role="group" aria-label="Change name">
          <p className="name-chip__confirm-copy">Change name for this hang?</p>
          <div className="name-chip__confirm-actions">
            <button type="button" className="name-chip__ghost" onClick={() => setConfirming(false)}>
              Stay
            </button>
            <button type="button" className="name-chip__go" onClick={requestChangeName}>
              Change name
            </button>
          </div>
        </div>
      )
    }

    return (
      <button
        type="button"
        className="name-chip name-chip--room"
        onClick={() => setConfirming(true)}
        title="Change name — set who you are for this hang again"
      >
        <span className="name-chip__label">{name || 'Set name'}</span>
        <span className="name-chip__hint">Change</span>
      </button>
    )
  }

  if (editing) {
    return (
      <form className="name-chip name-chip--edit" onSubmit={commit}>
        <label className="visually-hidden" htmlFor="chip-name">
          Display name
        </label>
        <input
          id="chip-name"
          value={draft}
          onChange={(ev) => setDraft(ev.target.value)}
          onBlur={() => commit()}
          placeholder="Your name"
          autoComplete="nickname"
          maxLength={40}
          autoFocus
        />
      </form>
    )
  }

  return (
    <button type="button" className="name-chip" onClick={startEdit} title="Edit display name">
      {name || 'Set name'}
    </button>
  )
}
