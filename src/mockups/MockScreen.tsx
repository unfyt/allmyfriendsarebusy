import { Link, Navigate, useParams } from 'react-router-dom'
import {
  isMockVariant,
  isScrapbookVariant,
  SAMPLE,
  VARIANTS,
  type MockScreen as Screen,
  type MockVariant,
} from './data'
import './styles/mockups.css'

const SCREENS: Screen[] = ['create', 'paint', 'heatmap']

function isScreen(s: string | undefined): s is Screen {
  return s === 'create' || s === 'paint' || s === 'heatmap'
}

export function MockScreenRoute() {
  const { variant, screen } = useParams()
  if (!isMockVariant(variant) || !isScreen(screen)) {
    return <Navigate to="/mockups" replace />
  }
  return <MockScreen variant={variant} screen={screen} />
}

function MockScreen({ variant, screen }: { variant: MockVariant; screen: Screen }) {
  const meta = VARIANTS[variant]
  const scrapbook = isScrapbookVariant(variant)
  const cls = `mock-root mock-screen variant-${variant}`

  return (
    <div className={cls} data-variant={variant} data-screen={screen}>
      <div className="mock-grain" aria-hidden />
      {variant === 'a' ? (
        <>
          <svg className="mock-chalk-scribble" viewBox="0 0 90 70" aria-hidden>
            <path
              d="M8 40 C20 10, 40 55, 55 22 S80 50, 85 30"
              fill="none"
              stroke="#c9d4c8"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="120"
              style={{ animation: 'mock-stroke 1.2s ease-out both' }}
            />
            <circle cx="22" cy="18" r="3" fill="#e8d9a0" opacity="0.6" />
          </svg>
          <div className="mock-eraser" aria-hidden />
        </>
      ) : null}
      {scrapbook ? (
        <div className="mock-polaroid" aria-hidden>
          <span />
        </div>
      ) : null}
      {variant === 'c' ? (
        <>
          <svg className="mock-doodle mock-doodle--star" viewBox="0 0 36 36" aria-hidden>
            <path
              d="M18 3 L21 14 L32 14 L23 21 L26 32 L18 25 L10 32 L13 21 L4 14 L15 14 Z"
              fill="none"
              stroke="#1f5c58"
              strokeWidth="1.6"
            />
          </svg>
          <svg className="mock-doodle mock-doodle--wave" viewBox="0 0 80 24" aria-hidden>
            <path
              d="M2 14 C14 4, 26 22, 40 12 S66 4, 78 14"
              fill="none"
              stroke="#7eb0a8"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </>
      ) : null}

      <div className="mock-col">
        <nav className="mock-screen__nav">
          <Link to="/mockups">← gallery</Link>
          <div className="mock-screen__tabs">
            {SCREENS.map((s) => (
              <Link key={s} to={`/mockups/${variant}/${s}`} className={s === screen ? 'active' : ''}>
                {s}
              </Link>
            ))}
          </div>
        </nav>

        {screen === 'create' ? <CreateView variant={variant} name={meta.name} /> : null}
        {screen === 'paint' ? <PaintView variant={variant} /> : null}
        {screen === 'heatmap' ? <HeatmapView variant={variant} /> : null}
      </div>
    </div>
  )
}

function CreateView({ variant, name }: { variant: MockVariant; name: string }) {
  const scrapbook = isScrapbookVariant(variant)
  const form = (
    <div className={scrapbook ? 'mock-form mock-scrap' : 'mock-form'}>
      <div className="mock-field">
        <label htmlFor={`title-${variant}`}>What&apos;s the hang?</label>
        <input id={`title-${variant}`} defaultValue={SAMPLE.title} readOnly />
      </div>
      <div className="mock-row">
        <div className="mock-field">
          <label htmlFor={`from-${variant}`}>From</label>
          <input id={`from-${variant}`} defaultValue="2026-12-18" readOnly />
        </div>
        <div className="mock-field">
          <label htmlFor={`to-${variant}`}>To</label>
          <input id={`to-${variant}`} defaultValue="2026-12-20" readOnly />
        </div>
      </div>
      <div className="mock-row">
        <div className="mock-field">
          <label htmlFor={`early-${variant}`}>No earlier</label>
          <input id={`early-${variant}`} defaultValue="4:00 pm" readOnly />
        </div>
        <div className="mock-field">
          <label htmlFor={`late-${variant}`}>No later</label>
          <input id={`late-${variant}`} defaultValue="9:00 pm" readOnly />
        </div>
      </div>
      <div className="mock-field">
        <label htmlFor={`tz-${variant}`}>Timezone</label>
        <input id={`tz-${variant}`} defaultValue={SAMPLE.timezone} readOnly />
      </div>
      <button type="button" className="mock-cta">
        Create &amp; share
      </button>
      <p className="mock-status">Mockup · {name} — not wired to the store</p>
    </div>
  )

  return (
    <>
      <h1 className="mock-brand">allmyfriendsarebusy</h1>
      <p className="mock-lede">get the busy ones in a room — holiday friend hangs.</p>
      {form}
    </>
  )
}

function PaintView({ variant }: { variant: MockVariant }) {
  const scrapbook = isScrapbookVariant(variant)
  const grid = (
    <>
      <div className="mock-days" role="tablist" aria-label="Days">
        {SAMPLE.days.map((d, i) => (
          <button key={d.key} type="button" className={`mock-day${i === 0 ? ' active' : ''}`}>
            {d.label} {d.date}
          </button>
        ))}
      </div>
      <p className="mock-status" style={{ marginTop: '0.65rem' }}>
        <span className="status-dot" style={{ background: variant === 'a' ? '#9fd4b8' : undefined }} />
        painting as You · saved
      </p>
      <div className={scrapbook ? 'mock-grid-frame' : undefined}>
        <div className="mock-grid" role="grid" aria-label="Paint free times">
          <div className="mock-times" aria-hidden>
            {SAMPLE.times.map((t) => (
              <div className="mock-time" key={t}>
                {t}
              </div>
            ))}
          </div>
          <div className="mock-cells">
            {SAMPLE.times.map((_, i) => (
              <div
                key={i}
                className={`mock-cell${SAMPLE.painted.includes(i) ? ' free' : ''}`}
                style={
                  variant === 'a' || scrapbook ? { transform: `rotate(${(i % 3) - 1}deg)` } : undefined
                }
              />
            ))}
          </div>
        </div>
      </div>
    </>
  )

  return (
    <>
      <h1 className="mock-brand" style={{ fontSize: 'clamp(1.6rem, 5.5vw, 2.1rem)' }}>
        {SAMPLE.title}
      </h1>
      <p className="mock-lede">Paint when you&apos;re free. Drag to fill — first tap sets add or erase.</p>
      {variant === 'c' ? <div className="mock-chalkboard">{grid}</div> : grid}
    </>
  )
}

function HeatmapView({ variant }: { variant: MockVariant }) {
  const scrapbook = isScrapbookVariant(variant)
  const body = (
    <>
      <div className="mock-best" aria-label="Best times">
        {SAMPLE.best.map((b) => (
          <button key={b.label} type="button">
            {b.label} · {b.free}
          </button>
        ))}
      </div>
      <div className="mock-days">
        {SAMPLE.days.map((d, i) => (
          <button key={d.key} type="button" className={`mock-day${i === 0 ? ' active' : ''}`}>
            {d.label} {d.date}
          </button>
        ))}
      </div>
      <p className="mock-status" style={{ marginTop: '0.55rem' }}>
        {SAMPLE.waiting}
      </p>
      <div className={scrapbook ? 'mock-grid-frame' : undefined}>
        <div className="mock-grid" role="grid" aria-label="Group heatmap">
          <div className="mock-times" aria-hidden>
            {SAMPLE.times.map((t) => (
              <div className="mock-time" key={t}>
                {t}
              </div>
            ))}
          </div>
          <div className="mock-cells">
            {SAMPLE.heat.map((h, i) => (
              <div key={i} className={`mock-cell heat-${h}`}>
                {h > 0 ? <span className="n">{h}</span> : null}
              </div>
            ))}
          </div>
        </div>
      </div>
      <button type="button" className="mock-cta" style={{ marginTop: '1rem', width: '100%' }}>
        Lock Thu 5–7 &amp; get .ics
      </button>
    </>
  )

  return (
    <>
      <h1 className="mock-brand" style={{ fontSize: 'clamp(1.6rem, 5.5vw, 2.1rem)' }}>
        {SAMPLE.title}
      </h1>
      <p className="mock-lede">Best overlap first — then the chalk heatmap with counts.</p>
      {variant === 'c' ? <div className="mock-chalkboard">{body}</div> : body}
    </>
  )
}
