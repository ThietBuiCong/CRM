import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, CreditCard, ShieldCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import BrandMark from '@/components/BrandMark'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getBillingAccount, getBillingPlans, purchaseBillingPlan, type BillingAccount, type BillingPlan } from '@/services/billing'
import type { AuthSession } from '@/types/auth'

function BillingCheckoutPage({ session }: { session: AuthSession }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [requestedPlanId] = useState(() => Number(searchParams.get('planId')))
  const [plans, setPlans] = useState<BillingPlan[]>([])
  const [account, setAccount] = useState<BillingAccount | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const planId = Number(searchParams.get('planId'))
  const selectedPlan = plans.find(plan => plan.id === planId)

  useEffect(() => {
    let active = true
    Promise.all([getBillingPlans(), getBillingAccount()])
      .then(([availablePlans, billingAccount]) => {
        if (!active) return
        setPlans(availablePlans)
        setAccount(billingAccount)
        if (availablePlans.length === 0) {
          setError('Chưa có gói dịch vụ để thanh toán.')
          return
        }
        if (!availablePlans.some(plan => plan.id === requestedPlanId))
          setSearchParams({ planId: String(availablePlans[0]?.id ?? '') }, { replace: true })
      })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Không thể tải thông tin thanh toán.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestedPlanId, setSearchParams])

  async function submitPurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedPlan || !account || saving) return
    if (!canPurchase) {
      setError('Gói này hiện không thể đăng ký hoặc nâng cấp cho tài khoản của bạn.')
      return
    }
    if (!session.user.isOtpConfigured) {
      setError('Hãy thiết lập OTP Authenticator trong hồ sơ trước khi thanh toán.')
      return
    }
    if (!/^[0-9]{12,19}$/.test(cardNumber)) {
      setError('Vui lòng nhập số thẻ gồm từ 12 đến 19 chữ số.')
      return
    }
    if (!/^[0-9]{6}$/.test(otpCode)) {
      setError('Vui lòng nhập mã OTP gồm 6 chữ số.')
      return
    }
    const cardLast4 = cardNumber.slice(-4)
    setCardNumber('')
    setSaving(true); setError(''); setMessage('')
    try {
      setAccount(await purchaseBillingPlan(selectedPlan.id, cardLast4, otpCode))
      setOtpCode('')
      setMessage(`Đã ghi nhận gói ${selectedPlan.name} trong hệ thống. Đây là chế độ mô phỏng; không có khoản tiền nào được thu.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể xác nhận đăng ký gói.')
    } finally { setSaving(false) }
  }

  const canPurchase = selectedPlan && account
    ? selectedPlan.id === 1 ? account.canPurchaseGold : account.canPurchasePremium
    : false

  return <main className="min-h-screen bg-[#f7f8fc] text-[#17264a]">
    <header className="border-b border-[#e2e8f4] bg-white">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-5 sm:px-8">
        <Link to="/billing" className="flex items-center gap-2 text-lg font-bold tracking-tight"><BrandMark /> CRM<span className="text-[#5268b0]">.</span></Link>
        <Link to="/profile" className="text-sm font-medium text-[#5268b0] hover:underline">Hồ sơ</Link>
      </div>
    </header>
    <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8 sm:py-14">
      <Link to="/billing" className="inline-flex items-center gap-2 text-sm font-medium text-[#5268b0] hover:underline"><ArrowLeft className="size-4" /> Quay lại các gói</Link>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">Xác nhận gói dịch vụ</h1>
      <p className="mt-2 text-sm leading-6 text-[#718096]">Thanh toán demo bằng thẻ. Xác nhận OTP Authenticator sẽ kích hoạt gói trong 30 ngày.</p>
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</p>}
      {loading ? <p className="mt-8 text-sm text-[#718096]">Đang tải thông tin...</p> : selectedPlan && account && <>
        <section className="mt-6 rounded-2xl border border-[#e2e8f4] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap gap-3">
            {plans.map(plan => <Button key={plan.id} type="button" variant={plan.id === selectedPlan.id ? 'default' : 'outline'}
              onClick={() => { setSearchParams({ planId: String(plan.id) }); setError(''); setMessage('') }}>
              {plan.name} · ${plan.price}/30 ngày
            </Button>)}
          </div>
          <div className="mt-6 flex items-start justify-between gap-4 border-t border-[#edf1f8] pt-5">
            <div><p className="text-xs font-semibold tracking-widest text-[#7d8faa]">GÓI ĐANG CHỌN</p><h2 className="mt-1 text-xl font-semibold">{selectedPlan.name}</h2></div>
            <p className="text-xl font-semibold">${selectedPlan.price}</p>
          </div>
          <p className="mt-3 text-sm leading-6 text-[#718096]">{selectedPlan.id === 1
            ? 'Không giới hạn workspace, tối đa 10 người mỗi workspace; xóa workspace là xóa vĩnh viễn.'
            : 'Không giới hạn workspace và thành viên; workspace được lưu trữ để khôi phục khi xóa.'}</p>
        </section>

        <section className="mt-4 rounded-2xl border border-[#e2e8f4] bg-white p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eef3ff] text-[#243d9a]"><CreditCard className="size-5" /></span>
            <div><h2 className="font-semibold">Phương thức thanh toán: Thẻ</h2><p className="mt-1 text-sm leading-6 text-[#718096]">Đây là luồng demo nội bộ, chưa kết nối cổng thanh toán. Số thẻ đầy đủ chỉ được kiểm tra tại trình duyệt; API chỉ nhận và lưu 4 số cuối.</p>
              {account.cardNumber && <p className="mt-2 text-sm font-medium text-[#5268b0]">Thẻ đã lưu: {account.cardNumber}</p>}
            </div>
          </div>
          <div className="mt-5 max-w-sm space-y-2">
            <Label htmlFor="card-number">Số thẻ</Label>
            <Input id="card-number" type="text" inputMode="numeric" autoComplete="cc-number" maxLength={19} pattern="[0-9]{12,19}" required
              value={cardNumber} onChange={event => setCardNumber(event.target.value.replace(/\D/g, '').slice(0, 19))}
              disabled={saving} className="font-mono tracking-widest" />
            <p className="text-xs text-[#8998ae]">Nhập 12–19 chữ số. Số đầy đủ không được gửi lên API; chỉ 4 số cuối được lưu.</p>
          </div>
        </section>

        {!session.user.isOtpConfigured && <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Tài khoản chưa thiết lập OTP Authenticator. <Link to="/profile" state={{ returnTo: `/billing/checkout?planId=${selectedPlan.id}` }} className="font-semibold underline">Thiết lập OTP trong hồ sơ</Link> rồi quay lại checkout.
        </div>}
        {account.isActive && account.expiresAt && <p className="mt-4 text-sm text-[#718096]">Gói hiện tại {account.planName} có hiệu lực đến {new Date(account.expiresAt).toLocaleDateString()}.</p>}
        {account.isActive && !canPurchase && <p role="status" className="mt-4 text-sm text-[#718096]">Tài khoản đang dùng gói này hoặc không thể hạ cấp trong thời gian còn hiệu lực.</p>}

        <form onSubmit={submitPurchase} className="mt-4 rounded-2xl border border-[#e2e8f4] bg-white p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-green-50 text-green-700"><ShieldCheck className="size-5" /></span>
            <div><h2 className="font-semibold">Xác nhận bằng OTP</h2><p className="mt-1 text-sm leading-6 text-[#718096]">Nhập mã 6 số hiện tại trong ứng dụng Authenticator đã liên kết với CRM.</p></div>
          </div>
          <div className="mt-5 space-y-2">
            <Label htmlFor="billing-otp">Mã OTP</Label>
            <Input id="billing-otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required
              value={otpCode} onChange={event => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              disabled={!session.user.isOtpConfigured || saving} className="max-w-sm text-center font-mono tracking-[.35em]" />
          </div>
          <Button type="submit" disabled={saving}
            className="mt-5 w-full bg-[#243d9a] text-white hover:bg-[#1c327f] sm:w-auto">
            {saving ? 'Đang xác nhận...' : `Xác nhận gói ${selectedPlan.name}`}
          </Button>
        </form>
      </>}
    </div>
  </main>
}

export default BillingCheckoutPage
