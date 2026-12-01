import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import LoginPage from '@/pages/LoginPage'
import SignupPage from '@/pages/SignupPage'
import LandingPage from '@/pages/LandingPage'
import BillingPage from '@/pages/BillingPage'
import BillingCheckoutPage from '@/pages/BillingCheckoutPage'
import WorkspacePage from '@/pages/WorkspacePage'
import WorkspaceHub from '@/pages/WorkspaceHub'
import ProfilePage from '@/pages/ProfilePage'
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
  const location = useLocation()
  const profileReturnTo = (location.state as { returnTo?: string } | null)?.returnTo

  return (
    <Routes>
      <Route path="/" element={session ? <Navigate to="/workspaces" replace /> : <LandingPage />} />
      <Route path="/billing" element={<BillingPage session={session} />} />
      <Route path="/invite/:token" element={<InvitationPage session={session} />} />
      <Route element={<GuestRoute session={session} />}>
        <Route path="/login" element={<LoginPage onLogin={onLogin} />} />
        <Route path="/signup" element={<SignupPage onLogin={onLogin} />} />
      </Route>
      <Route element={<ProtectedRoute session={session} />}>
        <Route path="/workspaces" element={<WorkspaceHub session={session} onLogout={onLogout} />} />
        <Route path="/billing/checkout" element={session && <BillingCheckoutPage session={session} />} />
        <Route path="/profile" element={<main className="min-h-screen bg-[#eef2f8] px-4 py-5 text-[#17264a] sm:px-6"><div className="mx-auto max-w-3xl"><Link to={profileReturnTo ?? '/workspaces'} className="mb-5 inline-block text-sm font-medium text-[#5268b0] hover:underline">{profileReturnTo ? '← Quay lại thanh toán' : '← Quay lại chọn workspace'}</Link><ProfilePage onProfileUpdated={onProfileUpdated} /></div></main>} />
        <Route path="/dashboard/*" element={session && <WorkspacePage session={session} onLogout={onLogout} onProfileUpdated={onProfileUpdated} />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default AppRoutes
