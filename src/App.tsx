import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { DisplayNameChip } from './components/DisplayNameChip'
import { SiteFooter } from './components/SiteFooter'
import { EventPage } from './pages/EventPage'
import { HomeCreate } from './pages/HomeCreate'
import { InviteJoin } from './pages/InviteJoin'

/** Must match Vite `base` / GitHub Pages path (`/allmyfriendsarebusy`). */
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined

function Shell() {
  return (
    <div className="app-shell">
      <DisplayNameChip />
      <div className="app-shell__main">
        <Routes>
          <Route path="/" element={<HomeCreate />} />
          <Route path="/e/:eventId" element={<EventPage />} />
          <Route path="/i/:token" element={<InviteJoin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <SiteFooter />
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
