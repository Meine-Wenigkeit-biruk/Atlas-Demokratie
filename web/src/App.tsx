import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useSession } from './lib/session'
import { Spinner } from './components/ui'
import Landing from './pages/Landing'
import Join from './pages/Join'
import Hub from './pages/Hub'
import Play from './pages/Play'
import Level5 from './pages/Level5'
import Teacher from './pages/Teacher'
import Screen from './pages/Screen'
import Wall from './pages/Wall'
import Admin from './pages/Admin'
import Pass from './pages/Pass'
import Demo from './pages/Demo'

function RequireTeam({ children }: { children: ReactNode }) {
  const { session, loading } = useSession()
  if (loading) return <Spinner />
  if (!session) return <Navigate to="/join" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/join" element={<Join />} />
      <Route path="/play" element={<RequireTeam><Hub /></RequireTeam>} />
      <Route path="/play/:level" element={<RequireTeam><Play /></RequireTeam>} />
      <Route path="/level5" element={<RequireTeam><Level5 /></RequireTeam>} />
      <Route path="/pass" element={<RequireTeam><Pass /></RequireTeam>} />
      <Route path="/wall" element={<Wall />} />
      <Route path="/teacher" element={<Teacher />} />
      <Route path="/screen/:code" element={<Screen />} />
      <Route path="/admin/db" element={<Admin />} />
      <Route path="/demo" element={<Demo />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
