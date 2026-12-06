import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { DisplayNameChip } from './components/DisplayNameChip'
import { MockupsGallery } from './mockups/MockupsGallery'
import { MockScreenRoute } from './mockups/MockScreen'
import { EventPage } from './pages/EventPage'
import { HomeCreate } from './pages/HomeCreate'
import { InviteJoin } from './pages/InviteJoin'

/** Must match Vite `base` / GitHub Pages path (`/allmyfriendsarebusy`). */
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined

function Shell() {
  const { pathname } = useLocation()
  const isMockup = pathname.startsWith('/mockups')

  return (
    <div className={isMockup ? undefined : 'app-shell'}>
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
