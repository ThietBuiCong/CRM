import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { listOpportunities, listWorkspaceMembers, saveActivity } from '@/services/crm'
import type { OpportunityOption, RecordItem, WorkspaceMemberOption } from '@/types/crm'

function stringValue(value: RecordItem[string] | undefined) {
  return typeof value === 'string' ? value : ''
}

function stringArrayValue(value: RecordItem[string] | undefined) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function dateValue(value: RecordItem[string] | undefined) {
  const date = typeof value === 'string' ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function ActivityForm({ workspaceId, kind, item, onSaved, onCancel }: {
  workspaceId: string; kind: 'tasks' | 'calendar'; item: RecordItem | null; onSaved: () => void; onCancel: () => void
}) {
  const [opportunities, setOpportunities] = useState<OpportunityOption[]>([])
  const [members, setMembers] = useState<WorkspaceMemberOption[]>([])
  const [membersLoading, setMembersLoading] = useState(kind === 'calendar')
  const [title, setTitle] = useState(() => stringValue(item?.title))
  const [description, setDescription] = useState(() => stringValue(item?.description))
  const [opportunityId, setOpportunityId] = useState(() => stringValue(item?.opportunityId))
  const [type, setType] = useState(() => stringValue(item?.eventType) || 'offline')
  const [location, setLocation] = useState(() => stringValue(item?.location))
  const [meetingUrl, setMeetingUrl] = useState(() => stringValue(item?.meetingUrl))
  const [start, setStart] = useState(() => dateValue(kind === 'calendar' ? item?.startTime : item?.startDate))
  const [end, setEnd] = useState(() => dateValue(kind === 'calendar' ? item?.endTime : item?.dueDate))
  const [priority, setPriority] = useState(() => stringValue(item?.priority) || 'medium')
  const [status, setStatus] = useState(() => stringValue(item?.status) || 'todo')
  const [attendeeUserIds, setAttendeeUserIds] = useState(() => stringArrayValue(item?.attendeeUserIds))
  const [externalAttendeeEmails, setExternalAttendeeEmails] = useState(() => stringArrayValue(item?.externalAttendeeEmails))
  const [externalEmail, setExternalEmail] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    setMembersLoading(kind === 'calendar')
    Promise.all([
      listOpportunities(workspaceId),
      kind === 'calendar' ? listWorkspaceMembers(workspaceId) : Promise.resolve([]),
    ])
      .then(([opportunityData, memberData]) => {
        if (active) {
          setOpportunities(opportunityData)
          setMembers(memberData)
        }
      })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Không thể tải cơ hội hoặc thành viên workspace.') })
      .finally(() => { if (active) setMembersLoading(false) })
    return () => { active = false }
  }, [workspaceId, kind])

  function addExternalEmail() {
    const email = externalEmail.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Vui lòng nhập email hợp lệ.')
      return
    }
    if (!externalAttendeeEmails.includes(email)) {
      setExternalAttendeeEmails(current => [...current, email])
    }
    setExternalEmail('')
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (!title.trim()) { setError('Vui lòng nhập tiêu đề.'); return }
    if (kind === 'calendar' && (!start || !end || new Date(end) <= new Date(start))) { setError('Thời gian kết thúc phải sau thời gian bắt đầu.'); return }
    if (kind === 'tasks' && start && end && new Date(end) < new Date(start)) { setError('Hạn hoàn thành không được trước thời gian bắt đầu.'); return }

    setSaving(true)
    setError('')
    const body = kind === 'calendar'
      ? {
          workspaceId, companyId: item?.companyId ?? null, title: title.trim(), description: description.trim() || null,
          opportunityId: opportunityId || null, eventType: type, location: location.trim() || null,
          meetingUrl: meetingUrl.trim() || null, startTime: new Date(start).toISOString(), endTime: new Date(end).toISOString(),
          attendeeUserIds, externalAttendeeEmails,
        }
      : {
          workspaceId, title: title.trim(), description: description.trim() || null, opportunityId: opportunityId || null,
          priority, status, startDate: start ? new Date(start).toISOString() : null,
          dueDate: end ? new Date(end).toISOString() : null,
          assigneeUserIds: Array.isArray(item?.assigneeUserIds) ? item.assigneeUserIds : [],
        }
    try {
      await saveActivity(kind, item?.id, body)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu.')
    } finally {
      setSaving(false)
    }
  }

  return <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#e2e8f4] bg-white p-6">
    <h2 className="mb-5 text-lg font-semibold">{item ? 'Chỉnh sửa' : 'Tạo'} {kind === 'tasks' ? 'công việc' : 'lịch hẹn'}</h2>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="activity-title">Tiêu đề *</Label><Input id="activity-title" required value={title} onChange={event => setTitle(event.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="activity-opportunity">Cơ hội liên quan</Label><Select id="activity-opportunity" value={opportunityId} onValueChange={setOpportunityId} options={[{ value: '', label: 'Không chọn' }, ...opportunities.map(opportunity => ({ value: opportunity.id, label: opportunity.title }))]} /></div>
      <div className="space-y-2"><Label htmlFor="activity-start">Bắt đầu{kind === 'calendar' && ' *'}</Label><Input id="activity-start" type="datetime-local" required={kind === 'calendar'} value={start} onChange={event => setStart(event.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="activity-end">{kind === 'calendar' ? 'Kết thúc *' : 'Hạn hoàn thành'}</Label><Input id="activity-end" type="datetime-local" required={kind === 'calendar'} value={end} onChange={event => setEnd(event.target.value)} /></div>
      {kind === 'calendar' ? <>
        <div className="space-y-2"><Label htmlFor="activity-type">Hình thức</Label><Select id="activity-type" value={type} onValueChange={setType} options={[{ value: 'offline', label: 'Trực tiếp' }, { value: 'online', label: 'Trực tuyến' }, { value: 'phone', label: 'Điện thoại' }]} /></div>
        <div className="space-y-2"><Label htmlFor="activity-location">Địa điểm</Label><Input id="activity-location" value={location} onChange={event => setLocation(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="activity-url">Liên kết cuộc họp</Label><Input id="activity-url" type="url" value={meetingUrl} onChange={event => setMeetingUrl(event.target.value)} /></div>
        <div className="space-y-2 sm:col-span-2">
          <Label>Thành viên workspace</Label>
          {membersLoading ? <p className="text-sm text-[#8491a5]">Đang tải thành viên...</p> :
            members.length === 0 ? <p className="text-sm text-[#8491a5]">Workspace chưa có thành viên.</p> :
            <div className="grid gap-2 sm:grid-cols-2">{members.map(member => <label key={member.userId} className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#e2e8f4] px-3 py-2.5">
              <input type="checkbox" checked={attendeeUserIds.includes(member.userId)} onChange={event => setAttendeeUserIds(current => event.target.checked ? [...new Set([...current, member.userId])] : current.filter(id => id !== member.userId))} />
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{member.fullName}</span><span className="block truncate text-xs text-[#8491a5]">{member.email}</span></span>
            </label>)}</div>}
          <p className="text-xs text-[#8491a5]">Thành viên được chọn sẽ nhận lời mời trong hòm thư của ứng dụng.</p>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="activity-external-email">Email ngoài workspace</Label>
          <div className="flex gap-2"><Input id="activity-external-email" type="email" value={externalEmail} onChange={event => setExternalEmail(event.target.value)} placeholder="name@example.com" onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addExternalEmail() } }} /><Button type="button" variant="outline" onClick={addExternalEmail}>Thêm email</Button></div>
          <p className="text-xs text-[#8491a5]">Email ngoài được lưu trong danh sách người tham dự; hệ thống chưa gửi thư mời.</p>
          {externalAttendeeEmails.length > 0 && <ul className="flex flex-wrap gap-2">{externalAttendeeEmails.map(email => <li key={email} className="flex items-center gap-2 rounded-full bg-[#f3f6fb] px-3 py-1 text-sm text-[#52627c]">{email}<button type="button" aria-label={`Xóa ${email}`} onClick={() => setExternalAttendeeEmails(current => current.filter(itemEmail => itemEmail !== email))} className="font-semibold text-[#8491a5] hover:text-red-600">×</button></li>)}</ul>}
        </div>
      </> : <>
        <div className="space-y-2"><Label htmlFor="activity-priority">Ưu tiên</Label><Select id="activity-priority" value={priority} onValueChange={setPriority} options={[{ value: 'low', label: 'Thấp' }, { value: 'medium', label: 'Trung bình' }, { value: 'high', label: 'Cao' }, { value: 'urgent', label: 'Khẩn cấp' }]} /></div>
        <div className="space-y-2"><Label htmlFor="activity-status">Trạng thái</Label><Select id="activity-status" value={status} onValueChange={setStatus} options={[{ value: 'todo', label: 'Cần làm' }, { value: 'in_progress', label: 'Đang thực hiện' }, { value: 'completed', label: 'Hoàn thành' }, { value: 'cancelled', label: 'Đã hủy' }]} /></div>
      </>}
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="activity-description">Mô tả / kế hoạch</Label><textarea id="activity-description" rows={3} value={description} onChange={event => setDescription(event.target.value)} className="w-full resize-y rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" /></div>
    </div>
    {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
    <div className="mt-5 flex gap-2"><Button disabled={saving} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang lưu...' : 'Lưu'}</Button><Button type="button" variant="outline" onClick={onCancel}>Hủy</Button></div>
  </form>
}

export default ActivityForm
