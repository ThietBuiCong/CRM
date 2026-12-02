import { useEffect, useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import SessionStatus from '@/components/SessionStatus'
import ActionNotice, { ActionNoticeProvider } from '@/components/ActionNotice'
import AppRoutes from '@/routes'
import type { AuthSession } from '@/types/auth'
import { ApiError, getSession, logoutSession } from '@/services/auth'

function App() {
  return <BrowserRouter><ActionNoticeProvider><AppContent /></ActionNoticeProvider></BrowserRouter>
}

function AppContent() {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    async function restore() {
      try {
        const result = await getSession()
        if (active) setSession(result)
      } catch (e) {
        if (active && !(e instanceof ApiError && e.status === 401)) {
          setError(e instanceof ApiError
            ? `Máy chủ không thể xử lý yêu cầu (HTTP ${e.status}).`
            : 'Không thể kết nối hoặc nhận phản hồi hợp lệ từ máy chủ.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void restore()
    return () => { active = false }
  }, [retry])

  useEffect(() => {
    const expire = () => setSession(null)
    window.addEventListener('crm:session-expired', expire)
    return () => window.removeEventListener('crm:session-expired', expire)
  }, [])

  async function logout() {
    try {
      await logoutSession()
      setSession(null)
      setError('')
    } catch {
      setError('Không thể đăng xuất. Vui lòng thử lại.')
    }
  }

  function confirmLogout() {
    const message = session?.user.isOtpConfigured
      ? 'Bạn có chắc chắn muốn đăng xuất?'
      : 'Cảnh báo: Tài khoản chưa thiết lập OTP. Bạn có chắc chắn muốn đăng xuất?';
    if (window.confirm(message)) void logout()
  }

  if (loading) return <SessionStatus />
  if (error && !session) return <SessionStatus error={error} onRetry={() => { setError(''); setLoading(true); setRetry(value => value + 1) }} />
  return <><ActionNotice error={error} onDismiss={() => setError('')} /><AppRoutes session={session} onLogin={setSession} onLogout={confirmLogout} onProfileUpdated={user => setSession(current => current ? { ...current, user: { ...current.user, ...user } } : current)} /></>
}

export default App
