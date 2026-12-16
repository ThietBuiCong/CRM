import { useId, useState, type FormEvent } from 'react'
import { Check, Copy, MailPlus } from 'lucide-react'
import { Link } from 'react-router-dom'
import ActionNotice from '@/components/ActionNotice'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/services/api'
import { createWorkspaceInvitation } from '@/services/crm'
import type { Invitation } from '@/types/crm'

export default function WorkspaceInvitationForm({ workspaceId }: { workspaceId: string }) {
  const emailId = useId()
  const [email, setEmail] = useState('')
  const [invitation, setInvitation] = useState<Invitation | null>(null)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [billingError, setBillingError] = useState(false)
  const invitationUrl = invitation?.token ? `${window.location.origin}/invite/${invitation.token}` : ''

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !email.trim()) return
    setSaving(true); setError(''); setMessage(''); setBillingError(false); setInvitation(null); setCopied(false)
    try {
      setInvitation(await createWorkspaceInvitation(workspaceId, email.trim()))
      setEmail('')
      setMessage('Đã tạo lời mời.')
    } catch (e) {
      setBillingError(e instanceof ApiError && e.status === 402)
      setError(e instanceof Error ? e.message : 'Không thể tạo lời mời.')
    } finally {
      setSaving(false)
    }
  }

  async function copyInvitation() {
    if (!invitationUrl) {
      setError('Máy chủ chưa trả về liên kết lời mời.')
      return
    }
    try {
      await navigator.clipboard.writeText(invitationUrl)
      setCopied(true); setError(''); setMessage('Đã sao chép liên kết mời.')
    } catch {
      setError('Không thể sao chép liên kết. Hãy sao chép thủ công bên dưới.')
    }
  }

  return <form onSubmit={submit}>
    <ActionNotice error={error} message={message} onDismiss={() => { setError(''); setMessage(''); setBillingError(false) }}>
      {billingError && <Link to="/billing" className="font-semibold underline underline-offset-4">Xem gói và thanh toán</Link>}
    </ActionNotice>
    <Label htmlFor={emailId} className="text-xs font-semibold text-[#52627c]">Mời bằng email</Label>
    <div className="mt-2 flex flex-wrap gap-2">
      <Input id={emailId} type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="ten@congty.com" className="h-9 min-w-0 flex-1 bg-white text-sm" />
      <Button type="submit" disabled={saving} className="h-9 bg-[#243d9a] text-white hover:bg-[#1c327f]"><MailPlus />{saving ? 'Đang tạo...' : 'Tạo lời mời'}</Button>
    </div>
    {invitation && <div className="mt-3 rounded-xl bg-[#f0f8f4] p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-[#28745e]"><Check className="size-3.5" /> Đã tạo lời mời cho {invitation.email}</p>
      {invitationUrl ? <>
        <Label htmlFor={`${emailId}-link`} className="mt-3 text-xs text-[#52627c]">Liên kết lời mời</Label>
        <Input id={`${emailId}-link`} readOnly value={invitationUrl} onFocus={event => event.currentTarget.select()} className="mt-1 h-9 bg-white text-xs" />
        <Button type="button" variant="outline" size="sm" onClick={() => void copyInvitation()} className="mt-2 h-8 gap-1.5 border-[#cfe6da] bg-white text-[#28745e]">{copied ? <Check /> : <Copy />}{copied ? 'Đã sao chép liên kết' : 'Sao chép liên kết mời'}</Button>
      </> : <p className="mt-2 text-xs text-[#52627c]">Không có liên kết mời. Người được mời có thể kiểm tra hộp thư trong ứng dụng.</p>}
    </div>}
  </form>
}
