import { Link } from 'react-router-dom'
import { B_COLOR_IDS, DIRECTION_IDS, VARIANTS, type MockVariant } from './data'
import './styles/mockups.css'

const SWATCHES: Record<MockVariant, string[]> = {
  a: ['#3f524a', '#f2efe6', '#9fd4b8', '#e8d9a0'],
  b: ['#e2e6eb', '#f4f1ea', '#5b8f9a', '#2a6b5e', '#c47a8a'],
  c: ['#eef3f1', '#3a5550', '#7eb0a8', '#1f5c58'],
  b1: ['#c9a878', '#e8d5b0', '#a8243a', '#1a3a2e', '#2d5c3f'],
  b2: ['#d5dce8', '#eef2f9', '#2157b8', '#152a56', '#e6c22e'],
  b3: ['#e0ddd9', '#f1eeea', '#e35d4f', '#2a323c', '#6a7d8a'],
  b4: ['#152038', '#1e2d4a', '#efe8d8', '#d4b56a', '#7a9eae'],
  b5: ['#dcc9a8', '#ebe0c8', '#3d9b8f', '#1f2420', '#d42b3a'],
}

function VariantCard({ id, label }: { id: MockVariant; label?: string }) {
  const v = VARIANTS[id]
  return (
    <Link className="mock-gallery__card" to={`/mockups/${id}/create`}>
      <span className="mock-gallery__tape" aria-hidden />
      <div className="tag">{label ?? `Variant ${id.toUpperCase()}`}</div>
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
}

export function MockupsGallery() {
  return (
    <div className="mock-root">
      <div className="mock-gallery">
        <h1 className="mock-gallery__brand">allmyfriendsarebusy</h1>
        <p className="mock-gallery__lede">Three scrapbook / chalk directions — pick a handmade vibe.</p>
        <p className="mock-gallery__note">
          Click a variant → Create · Paint · Heatmap. Production theme stays as-is until Ralph locks one.
        </p>

        <div className="mock-gallery__grid">
          {DIRECTION_IDS.map((id) => (
            <VariantCard key={id} id={id} />
          ))}
        </div>

        <h2 className="mock-gallery__section">B color studies — same scrapbook, louder palettes</h2>
        <p className="mock-gallery__note" style={{ marginTop: '0.35rem' }}>
          Ralph locked layout B. These keep washi, polaroid, dashed cells, Amatic/hand fonts — colors only.
        </p>

        <div className="mock-gallery__grid mock-gallery__grid--colors">
          {B_COLOR_IDS.map((id) => (
            <VariantCard key={id} id={id} label={id.toUpperCase()} />
          ))}
        </div>

        <Link className="mock-gallery__back" to="/">
          ← back to live create
        </Link>
      </div>
    </div>
  )
}
