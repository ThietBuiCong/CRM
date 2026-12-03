import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, FileImage, KeyRound, ShieldCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import ActionNotice from '@/components/ActionNotice'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { changePassword, getUserProfile, setupOtp, setupOtpRecovery, updateUserProfile, uploadAvatar, verifyOtpRecovery, verifyOtpSetup, type OtpSetup, type UserProfile } from '@/services/auth'
import type { AuthUser } from '@/types/auth'

function ProfilePage({ onProfileUpdated }: { onProfileUpdated: (user: Pick<AuthUser, 'fullName' | 'avatarUrl' | 'isOtpConfigured'>) => void }) {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [setup, setSetup] = useState<OtpSetup | null>(null)
  const [email, setEmail] = useState('')
  const [setupEmail, setSetupEmail] = useState('')
  const [recoveryPassword, setRecoveryPassword] = useState('')
  const [setupCode, setSetupCode] = useState('')
  const [recoveryFormOpen, setRecoveryFormOpen] = useState(false)
  const [isRecoverySetup, setIsRecoverySetup] = useState(false)
  const [changeCode, setChangeCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function submitProfileUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!profile || saving) return
    if (!profile.fullName.trim()) { setError('Họ tên không được để trống.'); return }
    setSaving(true); setError(''); setMessage('')
    try {
      const updated = await updateUserProfile(profile.fullName.trim(), profile.avatarUrl ?? '')
      const avatarUrl = avatarFile ? (await uploadAvatar(avatarFile)).url : updated.avatarUrl
      setProfile(current => current ? { ...current, fullName: updated.fullName, avatarUrl } : current)
      onProfileUpdated({ fullName: updated.fullName, avatarUrl, isOtpConfigured: profile.isOtpConfigured })
      setAvatarFile(null)
      setMessage('Đã cập nhật thông tin cá nhân.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể cập nhật thông tin cá nhân.')
    } finally { setSaving(false) }
  }

  useEffect(() => {
    let active = true
    getUserProfile()
      .then(data => { if (active) setProfile(data) })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Không thể tải hồ sơ.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function beginSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true); setError(''); setMessage('')
    try {
      setSetup(await setupOtp(setupEmail.trim()))
      setIsRecoverySetup(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể bắt đầu thiết lập OTP.')
    } finally { setSaving(false) }
  }

  async function beginRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true); setError(''); setMessage('')
    try {
      setSetup(await setupOtpRecovery(recoveryPassword))
      setRecoveryPassword('')
      setSetupCode('')
      setIsRecoverySetup(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể cấp lại mã OTP.')
    } finally { setSaving(false) }
  }

  async function confirmSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !setup) return
    setSaving(true); setError(''); setMessage('')
    try {
      if (isRecoverySetup) await verifyOtpRecovery(setupCode)
      else await verifyOtpSetup(setupEmail.trim(), setupCode)
      setProfile(current => current ? { ...current, isOtpConfigured: true } : current)
      if (profile) onProfileUpdated({ fullName: profile.fullName, avatarUrl: profile.avatarUrl, isOtpConfigured: true })
      setSetup(null); setSetupCode(''); setIsRecoverySetup(false); setRecoveryFormOpen(false)
      setMessage(isRecoverySetup ? 'Đã cấp lại mã OTP cho tài khoản.' : 'Đã bật xác thực OTP cho tài khoản.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể xác nhận mã OTP.')
    } finally { setSaving(false) }
  }

  async function submitPasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (newPassword.length < 12) { setError('Mật khẩu mới cần ít nhất 12 ký tự.'); return }
    if (newPassword !== confirmPassword) { setError('Mật khẩu xác nhận không khớp.'); return }
    setSaving(true); setError(''); setMessage('')
    try {
      const result = await changePassword(email.trim(), changeCode, newPassword)
      setMessage(result.message)
      setEmail(''); setChangeCode(''); setNewPassword(''); setConfirmPassword('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể đổi mật khẩu.')
    } finally { setSaving(false) }
  }

  return <section className="mx-auto max-w-3xl">
    <div className="mb-6">
      <p className="text-xs font-semibold tracking-[.15em] text-[#5268b0]">TÀI KHOẢN</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#101c43]">Hồ sơ và bảo mật</h1>
      <p className="mt-1 text-sm text-[#8998ae]">Thiết lập OTP và quản lý mật khẩu tài khoản.</p>
    </div>
    <ActionNotice error={error} message={message} onDismiss={() => { setError(''); setMessage('') }} />
    {loading ? <p className="rounded-2xl bg-white p-6 text-sm text-[#718096]">Đang tải hồ sơ...</p> : profile && <>
      <div className="rounded-2xl bg-white p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-[#17264a]">Thông tin tài khoản</h2>
        <p className="mt-1 text-sm text-[#718096]">Email tài khoản không thể thay đổi.</p>
        <form onSubmit={submitProfileUpdate} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="profile-full-name">Họ và tên</Label><Input id="profile-full-name" required maxLength={150} value={profile.fullName} onChange={event => setProfile(current => current ? { ...current, fullName: event.target.value } : current)} /></div>
          <div className="space-y-2">
            <Label htmlFor="profile-avatar-file">Ảnh đại diện</Label>
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e6edff] text-[#243d9a]">
                {profile.avatarUrl ? <img src={profile.avatarUrl} alt="Ảnh đại diện hiện tại" className="size-full object-cover" /> : <FileImage className="size-5" />}
              </span>
              <Input id="profile-avatar-file" type="file" accept="image/png,image/jpeg,image/gif,image/webp" disabled={saving} onChange={event => {
                const file = event.currentTarget.files?.[0] ?? null
                if (file && file.size > 5 * 1024 * 1024) {
                  setError('Ảnh đại diện không được vượt quá 5 MB.')
                  event.currentTarget.value = ''
                  return
                }
                setAvatarFile(file)
              }} />
            </div>
            {avatarFile && <p className="text-xs text-[#718096]">Sẽ tải lên: {avatarFile.name}</p>}
            <p className="text-xs text-[#8998ae]">PNG, JPEG, GIF hoặc WebP; tối đa 5 MB.</p>
          </div>
          <div className="sm:col-span-2"><p className="text-xs text-[#8998ae]">Email tài khoản: <span className="font-medium text-[#52627c]">{profile.email}</span></p></div>
          <div className="sm:col-span-2"><Button type="submit" disabled={saving} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang lưu...' : 'Lưu thông tin cá nhân'}</Button></div>
        </form>
      </div>

      <div className="mt-5 rounded-2xl bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${profile.isOtpConfigured ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
            {profile.isOtpConfigured ? <ShieldCheck className="size-5" /> : <AlertTriangle className="size-5" />}
          </span>
          <div>
            <h2 className="font-semibold text-[#17264a]">Xác thực OTP</h2>
            <p className="mt-1 text-sm leading-6 text-[#718096]">
              {profile.isOtpConfigured
                ? 'OTP đã được thiết lập. Mỗi mã chỉ xác nhận được một lần cho mỗi chu kỳ.'
                : 'Tài khoản chưa thiết lập OTP. Hãy bật OTP trong ứng dụng Authenticator để bảo vệ thao tác đổi mật khẩu.'}
            </p>
          </div>
        </div>
        {!profile.isOtpConfigured && !setup && <form onSubmit={beginSetup} className="mt-5 max-w-md space-y-3">
          <div className="space-y-2"><Label htmlFor="otp-setup-email">Nhập lại email tài khoản</Label><Input id="otp-setup-email" type="email" autoComplete="email" required value={setupEmail} onChange={event => setSetupEmail(event.target.value)} /></div>
          <Button type="submit" disabled={saving} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang tạo...' : 'Thiết lập OTP'}</Button>
        </form>}
        {profile.isOtpConfigured && !setup && !recoveryFormOpen && <Button type="button" onClick={() => setRecoveryFormOpen(true)} className="mt-5 bg-[#243d9a] text-white hover:bg-[#1c327f]">Cấp lại mã OTP</Button>}
        {profile.isOtpConfigured && !setup && recoveryFormOpen && <form onSubmit={beginRecovery} className="mt-5 max-w-md space-y-3">
          <div className="space-y-2"><Label htmlFor="otp-recovery-password">Nhập mật khẩu để xác nhận</Label><Input id="otp-recovery-password" type="password" autoComplete="current-password" required maxLength={1024} value={recoveryPassword} onChange={event => setRecoveryPassword(event.target.value)} /></div>
          <div className="flex gap-2"><Button type="submit" disabled={saving} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang xác nhận...' : 'Xác nhận và cấp mã mới'}</Button><Button type="button" variant="outline" disabled={saving} onClick={() => { setRecoveryFormOpen(false); setRecoveryPassword('') }}>Hủy</Button></div>
        </form>}
        {setup && <div className="mt-5 space-y-5">
          <div className="rounded-xl border border-[#e2e8f4] bg-[#f8faff] p-4">
            <p className="text-sm font-medium text-[#243d9a]">Thêm CloudCRM vào ứng dụng Authenticator</p>
            {isRecoverySetup && <p className="mt-2 text-xs leading-5 text-amber-800">Mã OTP hiện tại vẫn dùng được cho đến khi xác nhận mã mới. Sau khi xác nhận, mã cũ sẽ không còn hiệu lực.</p>}
            <p className="mt-2 text-xs leading-5 text-[#718096]">Mở ứng dụng Authenticator, nhấn dấu + và quét mã QR bên dưới. Sau đó nhập mã 6 số ứng dụng tạo ra để xác nhận. Nếu không quét được, chọn cách nhập khóa thủ công và dùng khóa thiết lập bên dưới.</p>
            <div className="mt-4 flex w-fit rounded-xl bg-white p-3">
              <QRCodeSVG value={setup.provisioningUri} size={192} level="M" title="Mã QR thiết lập OTP" />
            </div>
            <Label htmlFor="otp-secret" className="mt-4 block">Khóa thiết lập</Label>
            <Input id="otp-secret" readOnly value={setup.secret} className="mt-1 bg-white font-mono tracking-widest" />
          </div>
          <form onSubmit={confirmSetup} className="max-w-md space-y-3">
            <div className="space-y-2"><Label htmlFor="otp-setup-code">Nhập mã 6 số từ ứng dụng</Label><Input id="otp-setup-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required value={setupCode} onChange={event => setSetupCode(event.target.value.replace(/\D/g, '').slice(0, 6))} /></div>
            <div className="flex gap-2"><Button type="submit" disabled={saving} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang xác nhận...' : isRecoverySetup ? 'Xác nhận mã mới' : 'Xác nhận và bật OTP'}</Button><Button type="button" variant="outline" disabled={saving} onClick={() => { setSetup(null); setSetupCode(''); setIsRecoverySetup(false) }}>Hủy</Button></div>
          </form>
        </div>}
      </div>

      <div className="mt-5 rounded-2xl bg-white p-5 sm:p-6">
        <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[#eef4ff] text-[#5268b0]"><KeyRound className="size-5" /></span><div><h2 className="font-semibold text-[#17264a]">Đổi mật khẩu</h2><p className="mt-1 text-sm text-[#718096]">Yêu cầu nhập đúng email tài khoản và mã OTP mới nhất.</p></div></div>
        {!profile.isOtpConfigured ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Thiết lập OTP phía trên để mở khóa đổi mật khẩu.</p> : <form onSubmit={submitPasswordChange} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="change-email">Nhập lại email tài khoản</Label><Input id="change-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></div>
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="change-otp">Mã OTP 6 số</Label><Input id="change-otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required value={changeCode} onChange={event => setChangeCode(event.target.value.replace(/\D/g, '').slice(0, 6))} /></div>
          <div className="space-y-2"><Label htmlFor="new-password">Mật khẩu mới</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} required value={newPassword} onChange={event => setNewPassword(event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="confirm-new-password">Xác nhận mật khẩu mới</Label><Input id="confirm-new-password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></div>
          <div className="sm:col-span-2"><Button type="submit" disabled={saving} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang đổi...' : 'Đổi mật khẩu'}</Button></div>
        </form>}
      </div>
    </>}
  </section>
}

export default ProfilePage
