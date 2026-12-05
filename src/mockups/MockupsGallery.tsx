import { Link } from 'react-router-dom'
import { VARIANTS, type MockVariant } from './data'
import './styles/mockups.css'

const SWATCHES: Record<MockVariant, string[]> = {
  a: ['#3f524a', '#f2efe6', '#9fd4b8', '#e8d9a0'],
  b: ['#e2e6eb', '#f4f1ea', '#5b8f9a', '#2a6b5e', '#c47a8a'],
  c: ['#eef3f1', '#3a5550', '#7eb0a8', '#1f5c58'],
}

export function MockupsGallery() {
  return (
    <div className="mock-root">
      <div className="mock-gallery">
        <h1 className="mock-gallery__brand">allmyfriendsarebusy</h1>
        <p className="mock-gallery__lede">Three scrapbook / chalk directions — pick a handmade vibe.</p>
        <p className="mock-gallery__note">Click a variant → Create · Paint · Heatmap. Production theme stays as-is until Ralph locks one.</p>

        <div className="mock-gallery__grid">
          {(Object.keys(VARIANTS) as MockVariant[]).map((id) => {
            const v = VARIANTS[id]
            return (
              <Link key={id} className="mock-gallery__card" to={`/mockups/${id}/create`}>
                <span className="mock-gallery__tape" aria-hidden />
                <div className="tag">Variant {id.toUpperCase()}</div>
                <h2>{v.name}</h2>
                <div className="tag">{v.tagline}</div>
                <p>{v.blurb}</p>
                <div className="mock-gallery__swatch" aria-hidden>
                  {SWATCHES[id].map((c, i) => (
                    <span key={c} style={{ background: c, ['--i' as string]: i }} />
                  ))}
                </div>
              </Link>
            )
          })}
        </div>

        <Link className="mock-gallery__back" to="/">
          ← back to live create
        </Link>
      </div>
    </div>
  )
}
