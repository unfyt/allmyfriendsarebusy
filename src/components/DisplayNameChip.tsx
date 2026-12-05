import { useEffect, useState, type FormEvent } from 'react'
import { loadDisplayName, saveDisplayName } from '../domain/displayName'
import { normalizeDisplayName } from '../domain/ids'

export function DisplayNameChip() {
  const [name, setName] = useState(() => loadDisplayName())
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)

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
