import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { EventPage } from './pages/EventPage'
import { HomeCreate } from './pages/HomeCreate'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined

export default function App() {
  return (
    <BrowserRouter basename={basename}>
      <div className="app-shell">
        <Routes>
          <Route path="/" element={<HomeCreate />} />
          <Route path="/e/:eventId" element={<EventPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}
