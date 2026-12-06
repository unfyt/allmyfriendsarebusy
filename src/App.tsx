import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom'
import { DisplayNameChip } from './components/DisplayNameChip'
import { MockupsGallery } from './mockups/MockupsGallery'
import { MockScreenRoute } from './mockups/MockScreen'
import { EventPage } from './pages/EventPage'
import { HomeCreate } from './pages/HomeCreate'

/** Must match Vite `base` / GitHub Pages path (`/allmyfriendsarebusy`). */
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined

/** Apply ?grid= / sessionStorage before paint screens mount the switcher. */
function GridVariantBootstrap() {
  const [params] = useSearchParams()
  useEffect(() => {
    const fromUrl = params.get('grid')
    const fromSession =
      typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('amfab.gridVariant') : null
    const v = fromUrl === 'a' || fromUrl === 'b' || fromUrl === 'c'
      ? fromUrl
      : fromSession === 'a' || fromSession === 'b' || fromSession === 'c'
        ? fromSession
        : 'c'
    document.documentElement.setAttribute('data-grid-variant', v)
  }, [params])
  return null
}

function Shell() {
  const { pathname } = useLocation()
  const isMockup = pathname.startsWith('/mockups')

  return (
    <div className={isMockup ? undefined : 'app-shell'}>
      <GridVariantBootstrap />
      {!isMockup ? <DisplayNameChip /> : null}
      <Routes>
        <Route path="/" element={<HomeCreate />} />
        <Route path="/e/:eventId" element={<EventPage />} />
        <Route path="/mockups" element={<MockupsGallery />} />
        <Route path="/mockups/:variant/:screen" element={<MockScreenRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter basename={basename}>
      <Shell />
    </BrowserRouter>
  )
}
