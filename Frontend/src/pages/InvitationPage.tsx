import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Check, Mail } from 'lucide-react'
import BrandMark from '@/components/BrandMark'
import ActionNotice from '@/components/ActionNotice'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ApiError } from '@/services/api'
import { acceptWorkspaceInvitation } from '@/services/crm'
import type { AuthSession } from '@/types/auth'

function InvitationPage({ session }: { session: AuthSession | null }) {
  const { token = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const returnTo = `${location.pathname}${location.search}`

  async function accept() {
    if (loading) return
    setLoading(true)
    setError('')
    try {
      await acceptWorkspaceInvitation(token)
      navigate('/workspaces', { replace: true })
    } catch (e) {
      if (e instanceof ApiError && !e.hasServerMessage && e.status === 404)
        setError('Không tìm thấy lời mời hoặc dịch vụ xử lý lời mời. Hãy kiểm tra liên kết hoặc liên hệ người mời.')
      else if (e instanceof ApiError && !e.hasServerMessage && e.status === 403)
        setError('Bạn không có quyền xử lý lời mời. Hãy đăng nhập bằng tài khoản được mời.')
      else
        setError(e instanceof Error ? e.message : 'Không thể chấp nhận lời mời.')
    } finally {
      setLoading(false)
    }
  }

  return <main className="grid min-h-screen place-items-center bg-[#f7f8fc] px-5 py-12 text-[#17264a]">
    <Card className="w-full max-w-md rounded-3xl border-[#e7ebf3] bg-white py-0 ring-0 shadow-[0_24px_70px_-45px_#243d9a]">
      <CardContent className="p-8 sm:p-10">
        <BrandMark className="size-12" />
        <p className="mt-7 text-xs font-bold tracking-[.16em] text-[#5268b0]">LỜI MỜI WORKSPACE</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Tham gia cùng đội ngũ</h1>
        <p className="mt-3 text-sm leading-6 text-[#718096]">Chấp nhận lời mời để bắt đầu cộng tác trong workspace. Hãy đăng nhập bằng đúng email đã nhận lời mời.</p>
        {!session ? <div className="mt-7 grid gap-2">
          <Button asChild className="h-10 bg-[#243d9a] text-white hover:bg-[#1c327f]"><Link to="/login" state={{ from: returnTo }}>Đăng nhập để tiếp tục <ArrowRight /></Link></Button>
          <Button asChild variant="outline" className="h-10"><Link to="/signup" state={{ from: returnTo }}>Tạo tài khoản mới</Link></Button>
        </div> : <div className="mt-7">
          <ActionNotice error={error} onDismiss={() => setError('')} />
          <Button onClick={() => void accept()} disabled={loading} className="h-10 w-full bg-[#243d9a] text-white hover:bg-[#1c327f]">{loading ? 'Đang tham gia...' : 'Chấp nhận lời mời'} <Check /></Button>
        </div>}
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-[#8a97aa]"><Mail className="size-3.5" /> Lời mời chỉ dùng được với email được mời.</p>
      </CardContent>
    </Card>
  </main>
}

export default InvitationPage
