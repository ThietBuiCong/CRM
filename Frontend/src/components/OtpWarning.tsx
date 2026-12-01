import { AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'

function OtpWarning({ isOtpConfigured }: { isOtpConfigured: boolean }) {
  if (isOtpConfigured) return null

  return (
    <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
      <span className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <span><strong>Cảnh báo:</strong> Tài khoản chưa cài đặt xác thực OTP.</span>
      </span>
      <Link to="/dashboard/profile" className="shrink-0 font-semibold text-amber-950 underline underline-offset-4">
        Thiết lập ngay
      </Link>
    </div>
  )
}

export default OtpWarning
