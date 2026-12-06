import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom'
import { DisplayNameChip } from './components/DisplayNameChip'
import { MockupsGallery } from './mockups/MockupsGallery'
import { MockScreenRoute } from './mockups/MockScreen'
import { EventPage } from './pages/EventPage'
import { HomeCreate } from './pages/HomeCreate'
import { InviteJoin } from './pages/InviteJoin'

/** Must match Vite `base` / GitHub Pages path (`/allmyfriendsarebusy`). */
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined

/** Apply ?header= / sessionStorage before hang screens mount the switcher. */
function HeaderVariantBootstrap() {
  const [params] = useSearchParams()
  useEffect(() => {
    const fromUrl = params.get('header')
    const fromSession =
      typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('amfab.headerVariant') : null
    const v =
      fromUrl === 'a' || fromUrl === 'b' || fromUrl === 'b2' || fromUrl === 'c'
        ? fromUrl
        : fromSession === 'a' || fromSession === 'b' || fromSession === 'b2' || fromSession === 'c'
          ? fromSession
          : 'b2'
    document.documentElement.setAttribute('data-header-variant', v)
  }, [params])
  return null
}

function Shell() {
  const { pathname } = useLocation()
  const isMockup = pathname.startsWith('/mockups')

  return (
    <div className={isMockup ? undefined : 'app-shell'}>
      <HeaderVariantBootstrap />
      {!isMockup ? <DisplayNameChip /> : null}
      <Routes>
        <Route path="/" element={<HomeCreate />} />
        <Route path="/e/:eventId" element={<EventPage />} />
        <Route path="/i/:token" element={<InviteJoin />} />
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
