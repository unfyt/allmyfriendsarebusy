import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

export type HeaderVariant = 'a' | 'b' | 'b2' | 'c'

const VARIANTS: { id: HeaderVariant; label: string; title: string }[] = [
  { id: 'a', label: 'A', title: 'Tape scrap' },
  { id: 'b', label: 'B', title: 'Chalk underline' },
  { id: 'b2', label: 'B2', title: 'Chalk + ink' },
  { id: 'c', label: 'C', title: 'Torn label' },
]

const STORAGE_KEY = 'amfab.headerVariant'
const ATTR = 'data-header-variant'

function parseVariant(raw: string | null): HeaderVariant | null {
  if (raw === 'a' || raw === 'b' || raw === 'b2' || raw === 'c') return raw
  return null
}

function applyVariant(v: HeaderVariant) {
  document.documentElement.setAttribute(ATTR, v)
}

/**
 * Temporary Ralph picker — query `?header=a|b|b2|c`, sessionStorage, or chips.
 * Sets `data-header-variant` on <html> for CSS in header-variants.css.
 */
export function HeaderVariantSwitcher({ visible = true }: { visible?: boolean }) {
  const [params, setParams] = useSearchParams()
  const [variant, setVariant] = useState<HeaderVariant>(() => {
    return (
      parseVariant(params.get('header')) ??
      parseVariant(typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(STORAGE_KEY) : null) ??
      'b2'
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
    const fromUrl = parseVariant(params.get('header'))
    if (fromUrl && fromUrl !== variant) setVariant(fromUrl)
  }, [params, variant])

  const pick = useCallback(
    (next: HeaderVariant) => {
      setVariant(next)
      const nextParams = new URLSearchParams(params)
      nextParams.set('header', next)
      setParams(nextParams, { replace: true })
    },
    [params, setParams],
  )

  if (!visible) return null

  return (
    <div className="header-variant-switcher" role="group" aria-label="Temporary hang header title variants">
      <span className="header-variant-switcher__label">Title</span>
      {VARIANTS.map((v) => (
        <button
          key={v.id}
          type="button"
          className={`header-variant-switcher__chip${variant === v.id ? ' active' : ''}`}
          title={v.title}
          aria-pressed={variant === v.id}
          onClick={() => pick(v.id)}
        >
          {v.label}
          <span className="header-variant-switcher__name">{v.title}</span>
        </button>
      ))}
    </div>
  )
}
