import { ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AuthUser } from '@/types/auth'

function DashboardPage({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fc] px-6 text-slate-900">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex size-12 items-center justify-center rounded-2xl bg-blue-50 text-[#243d9a]">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">Đăng nhập thành công</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          Xin chào, {user.fullName}. Bạn đã đăng nhập vào CloudCRM.
        </p>
        <Button className="mt-8 h-11 w-full bg-[#243d9a] text-white hover:bg-[#1c327f]" onClick={onLogout}>
          Đăng xuất
        </Button>
      </div>
    </main>
  )
}

export default DashboardPage
