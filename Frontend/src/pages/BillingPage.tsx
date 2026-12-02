import { useEffect, useState } from 'react'
import { ArrowRight, CreditCard } from 'lucide-react'
import { Link } from 'react-router-dom'
import BrandMark from '@/components/BrandMark'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { getBillingPlans, type BillingPlan } from '@/services/billing'
import type { AuthSession } from '@/types/auth'

function BillingPage({ session }: { session: AuthSession | null }) {
  const [plans, setPlans] = useState<BillingPlan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getBillingPlans()
      .then(items => { if (active) setPlans(items) })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Không thể tải các gói dịch vụ.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return <main className="min-h-screen bg-[#f7f8fc] text-[#17264a]">
    <header className="border-b border-[#e2e8f4] bg-white">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8" aria-label="Điều hướng gói dịch vụ">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight"><BrandMark /> CloudCRM<span className="text-[#5268b0]">.</span></Link>
        {session
          ? <Button asChild variant="outline"><Link to="/workspaces">Workspace</Link></Button>
          : <div className="flex items-center gap-2"><Button asChild variant="ghost"><Link to="/login">Đăng nhập</Link></Button><Button asChild variant="outline"><Link to="/signup" state={{ from: '/billing' }}>Tạo tài khoản</Link></Button></div>}
      </nav>
    </header>
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <Badge variant="outline" className="border-[#dce5f5] bg-white text-[#5268b0]">GÓI CloudCRM</Badge>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Chọn gói phù hợp với đội ngũ</h1>
        <p className="mt-3 text-sm leading-6 text-[#718096]">Các gói có hiệu lực 30 ngày. Xem giới hạn workspace và thành viên trước khi tiếp tục.</p>
      </div>
      {error && <p role="alert" className="mx-auto mt-8 max-w-2xl rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {loading ? <p className="mt-10 text-center text-sm text-[#718096]">Đang tải gói...</p> :
        plans.length === 0 && !error ? <p className="mt-10 text-center text-sm text-[#718096]">Chưa có gói dịch vụ để hiển thị.</p> :
          <div className="mx-auto mt-10 grid max-w-4xl gap-5 md:grid-cols-2">
            {plans.map(plan => <Card key={plan.id} className="rounded-2xl border-[#e2e8f4] bg-white py-0 ring-0">
              <CardContent className="p-6 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div><h2 className="text-xl font-semibold">{plan.name}</h2><p className="mt-2 text-3xl font-semibold">${plan.price}<span className="ml-1 text-sm font-normal text-[#8998ae]">/ 30 ngày</span></p></div>
                  <span className="grid size-11 place-items-center rounded-xl bg-[#eef3ff] text-[#243d9a]"><CreditCard className="size-5" /></span>
                </div>
                <p className="mt-5 min-h-12 text-sm leading-6 text-[#718096]">{plan.id === 1
                  ? 'Không giới hạn workspace, tối đa 10 người mỗi workspace. Xóa workspace là xóa vĩnh viễn.'
                  : 'Không giới hạn workspace và thành viên. Workspace đã xóa được lưu trữ và có thể khôi phục.'}</p>
                <div className="mt-5 flex items-center gap-2 text-xs text-[#52627c]"><CreditCard className="size-4" /> Phương thức duy nhất: thẻ</div>
                <Button asChild className="mt-6 w-full bg-[#243d9a] text-white hover:bg-[#1c327f]">
                  <Link to={session ? `/billing/checkout?planId=${plan.id}` : '/login'}
                    state={session ? undefined : { from: `/billing/checkout?planId=${plan.id}` }}>
                    Chọn gói {plan.name}<ArrowRight />
                  </Link>
                </Button>
              </CardContent>
            </Card>)}
          </div>}
      <p className="mx-auto mt-8 max-w-2xl text-center text-xs leading-5 text-[#8998ae]">Checkout hiện ở chế độ mô phỏng nội bộ: không thu tiền; chỉ dùng mã thẻ thử nghiệm, không nhập hoặc lưu thẻ thật. Cần xác nhận bằng OTP Authenticator của tài khoản.</p>
      <div className="mt-8 text-center"><Link to="/" className="text-sm font-medium text-[#5268b0] hover:underline">Quay lại trang chủ</Link></div>
    </div>
  </main>
}

export default BillingPage
