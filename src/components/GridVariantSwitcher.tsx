import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

export type GridVariant = 'a' | 'b' | 'c'

const VARIANTS: { id: GridVariant; label: string; title: string }[] = [
  { id: 'a', label: 'A', title: 'Chalk-tape cells' },
  { id: 'b', label: 'B', title: 'Torn paper tiles' },
  { id: 'c', label: 'C', title: 'Soft scrapbook wash' },
]

const STORAGE_KEY = 'amfab.gridVariant'
const ATTR = 'data-grid-variant'

function parseVariant(raw: string | null): GridVariant | null {
  if (raw === 'a' || raw === 'b' || raw === 'c') return raw
  return null
}

function applyVariant(v: GridVariant) {
  document.documentElement.setAttribute(ATTR, v)
}

/**
 * Temporary Ralph picker — query `?grid=a|b|c`, sessionStorage, or chips.
 * Sets `data-grid-variant` on <html> for CSS in grid-variants.css.
 */
export function GridVariantSwitcher({ visible = true }: { visible?: boolean }) {
  const [params, setParams] = useSearchParams()
  const [variant, setVariant] = useState<GridVariant>(() => {
    return (
      parseVariant(params.get('grid')) ??
      parseVariant(typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(STORAGE_KEY) : null) ??
      'a'
    )
  })

  useEffect(() => {
    applyVariant(variant)
    try {
      sessionStorage.setItem(STORAGE_KEY, variant)
    } catch {
      /* ignore */
    }
  }, [variant])

  useEffect(() => {
    const fromUrl = parseVariant(params.get('grid'))
    if (fromUrl && fromUrl !== variant) setVariant(fromUrl)
  }, [params, variant])

  const pick = useCallback(
    (next: GridVariant) => {
      setVariant(next)
      const nextParams = new URLSearchParams(params)
      nextParams.set('grid', next)
      setParams(nextParams, { replace: true })
    },
    [params, setParams],
  )

  if (!visible) return null

  return (
    <div className="grid-variant-switcher" role="group" aria-label="Temporary grid style variants">
      <span className="grid-variant-switcher__label">Grid</span>
      {VARIANTS.map((v) => (
        <button
          key={v.id}
          type="button"
          className={`grid-variant-switcher__chip${variant === v.id ? ' active' : ''}`}
          title={v.title}
          aria-pressed={variant === v.id}
          onClick={() => pick(v.id)}
        >
          {v.label}
          <span className="grid-variant-switcher__name">{v.title}</span>
        </button>
      ))}
    </div>
  )
}
