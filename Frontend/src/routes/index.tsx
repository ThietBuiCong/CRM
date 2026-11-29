import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from '@/pages/LoginPage'
import SignupPage from '@/pages/SignupPage'
import LandingPage from '@/pages/LandingPage'
import WorkspacePage from '@/pages/WorkspacePage'
import WorkspaceHub from '@/pages/WorkspaceHub'
import InvitationPage from '@/pages/InvitationPage'
import GuestRoute from './GuestRoute'
import ProtectedRoute from './ProtectedRoute'
import type { AuthSession, AuthUser } from '@/types/auth'

function AppRoutes({ session, onLogin, onLogout, onProfileUpdated }: {
  session: AuthSession | null
  onLogin: (session: AuthSession) => void
  onLogout: () => void
  onProfileUpdated: (user: Pick<AuthUser, 'fullName' | 'avatarUrl' | 'isOtpConfigured'>) => void
}) {
  return (
    <Routes>
      <Route path="/" element={session ? <Navigate to="/workspaces" replace /> : <LandingPage />} />
      <Route path="/invite/:token" element={<InvitationPage session={session} />} />
      <Route element={<GuestRoute session={session} />}>
        <Route path="/login" element={<LoginPage onLogin={onLogin} />} />
        <Route path="/signup" element={<SignupPage onLogin={onLogin} />} />
      </Route>
      <Route element={<ProtectedRoute session={session} />}>
        <Route path="/workspaces" element={<WorkspaceHub session={session} onLogout={onLogout} />} />
        <Route path="/dashboard/*" element={session && <WorkspacePage session={session} onLogout={onLogout} onProfileUpdated={onProfileUpdated} />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default AppRoutes
