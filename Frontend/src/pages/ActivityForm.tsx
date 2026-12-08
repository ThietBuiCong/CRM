import { useEffect, useState, type FormEvent } from 'react'
import ActionNotice from '@/components/ActionNotice'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import CompanyLogo from '@/components/CompanyLogo'
import FileAttachments from '@/components/FileAttachments'
import { listCompanies, listOpportunities, listWorkspaceMembers, saveActivity, uploadFileAttachment } from '@/services/crm'
import type { CompanyOption, OpportunityOption, RecordItem, WorkspaceMemberOption } from '@/types/crm'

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

function searchText(value: string) {
  return value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
}

function ActivityForm({ workspaceId, kind, item, onSaved, onCancel }: {
  workspaceId: string; kind: 'tasks' | 'calendar'; item: RecordItem | null; onSaved: () => void; onCancel: () => void
}) {
  const [opportunities, setOpportunities] = useState<OpportunityOption[]>([])
  const [companyRevision, setCompanyRevision] = useState(0)
  const [companyResult, setCompanyResult] = useState<{ workspaceId: string; revision: number; companies: CompanyOption[]; error: string } | null>(null)
  const currentCompanyResult = companyResult?.workspaceId === workspaceId && companyResult.revision === companyRevision ? companyResult : null
  const companies = currentCompanyResult?.companies ?? []
  const [membersRevision, setMembersRevision] = useState(0)
  const [membersResult, setMembersResult] = useState<{ workspaceId: string; revision: number; members: WorkspaceMemberOption[]; error: string } | null>(null)
  const currentMembers = membersResult?.workspaceId === workspaceId && membersResult.revision === membersRevision ? membersResult : null
  const members = currentMembers?.members ?? []
  const membersLoading = !currentMembers
  const [title, setTitle] = useState(() => stringValue(item?.title))
  const [description, setDescription] = useState(() => stringValue(item?.description))
  const [opportunityId, setOpportunityId] = useState(() => stringValue(item?.opportunityId))
  const [companyId, setCompanyId] = useState(() => stringValue(item?.companyId))
  const [type, setType] = useState(() => stringValue(item?.eventType) || 'offline')
  const [location, setLocation] = useState(() => stringValue(item?.location))
  const [meetingUrl, setMeetingUrl] = useState(() => stringValue(item?.meetingUrl))
  const [start, setStart] = useState(() => dateValue(kind === 'calendar' ? item?.startTime : item?.startDate))
  const [end, setEnd] = useState(() => dateValue(kind === 'calendar' ? item?.endTime : item?.dueDate))
  const [priority, setPriority] = useState(() => stringValue(item?.priority) || 'medium')
  const [status, setStatus] = useState(() => stringValue(item?.status) || 'todo')
  const [attendeeUserIds, setAttendeeUserIds] = useState(() => stringArrayValue(item?.attendeeUserIds))
  const [assigneeUserIds, setAssigneeUserIds] = useState(() => stringArrayValue(item?.assigneeUserIds))
  const [memberSearch, setMemberSearch] = useState('')
  const [memberPage, setMemberPage] = useState(1)
  const [externalAttendeeEmails, setExternalAttendeeEmails] = useState(() => stringArrayValue(item?.externalAttendeeEmails))
  const [externalEmail, setExternalEmail] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [savedEntityId, setSavedEntityId] = useState<string | null>(item?.id ?? null)
  const [attachmentReload, setAttachmentReload] = useState(0)

  useEffect(() => {
    let active = true
    listOpportunities(workspaceId)
      .then(data => { if (active) setOpportunities(data) })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Không thể tải cơ hội.') })
    return () => { active = false }
  }, [workspaceId])

  useEffect(() => {
    if (kind !== 'calendar') return
    let active = true
    listCompanies(workspaceId)
      .then(data => { if (active) setCompanyResult({ workspaceId, revision: companyRevision, companies: data, error: '' }) })
      .catch(e => {
        if (active) setCompanyResult({ workspaceId, revision: companyRevision, companies: [], error: e instanceof Error ? e.message : 'Không thể tải danh sách công ty.' })
      })
    return () => { active = false }
  }, [kind, workspaceId, companyRevision])

  useEffect(() => {
    let active = true
    listWorkspaceMembers(workspaceId)
      .then(members => { if (active) setMembersResult({ workspaceId, revision: membersRevision, members, error: '' }) })
      .catch(e => { if (active) setMembersResult({ workspaceId, revision: membersRevision, members: [], error: e instanceof Error ? e.message : 'Không thể tải thành viên workspace.' }) })
    return () => { active = false }
  }, [workspaceId, membersRevision])

  const unavailableAssignees = kind === 'tasks' && currentMembers && !currentMembers.error
    ? assigneeUserIds.filter(id => !members.some(member => member.userId === id))
    : []
  const search = searchText(memberSearch.trim())
  const matchingMembers = kind === 'tasks' ? members.filter(member =>
    searchText(member.fullName).includes(search) || searchText(member.email).includes(search)) : members
  const memberPageCount = Math.max(1, Math.ceil(matchingMembers.length / 5))
  const currentMemberPage = Math.min(memberPage, memberPageCount)
  const visibleMembers = kind === 'tasks' ? matchingMembers.slice((currentMemberPage - 1) * 5, currentMemberPage * 5) : members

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
    if (kind === 'calendar' && (!currentCompanyResult || currentCompanyResult.error)) { setError('Vui lòng tải danh sách công ty trước khi lưu.'); return }
    if (kind === 'tasks' && start && end && new Date(end) < new Date(start)) { setError('Hạn hoàn thành không được trước thời gian bắt đầu.'); return }
    if (kind === 'tasks' && (!currentMembers || currentMembers.error)) { setError('Vui lòng tải danh sách thành viên trước khi lưu.'); return }
    if (kind === 'tasks' && unavailableAssignees.length) { setError('Vui lòng bỏ chọn những người không còn trong workspace trước khi lưu.'); return }

    setSaving(true)
    setError('')
    const body = kind === 'calendar'
      ? {
          workspaceId, companyId: companyId || null, title: title.trim(), description: description.trim() || null,
          opportunityId: opportunityId || null, eventType: type, location: location.trim() || null,
          meetingUrl: meetingUrl.trim() || null, startTime: new Date(start).toISOString(), endTime: new Date(end).toISOString(),
          attendeeUserIds, externalAttendeeEmails,
        }
      : {
          workspaceId, title: title.trim(), description: description.trim() || null, opportunityId: opportunityId || null,
          priority, status, startDate: start ? new Date(start).toISOString() : null,
          dueDate: end ? new Date(end).toISOString() : null,
          assigneeUserIds,
        }
    try {
      const currentId = savedEntityId ?? item?.id ?? null
      const saved = await saveActivity(kind, currentId ?? undefined, body)
      const entityId = currentId ?? saved.id
      setSavedEntityId(entityId)
      let failed = false
      for (const file of pendingFiles) {
        try {
          await uploadFileAttachment(kind === 'tasks' ? 'task' : 'calendar_event', entityId, file)
          setPendingFiles(current => current.filter(candidate => candidate !== file))
          setAttachmentReload(current => current + 1)
        } catch (uploadError) {
          failed = true
          setError(uploadError instanceof Error ? `Đã lưu biểu mẫu nhưng không thể tải tệp "${file.name}": ${uploadError.message}` : `Không thể tải tệp "${file.name}".`)
        }
      }
      if (!failed) onSaved()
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
        <div className="space-y-2"><Label htmlFor="activity-company">Công ty liên quan</Label><Select id="activity-company" value={companyId} onValueChange={setCompanyId} disabled={!currentCompanyResult || !!currentCompanyResult.error} options={[{ value: '', label: currentCompanyResult ? 'Không chọn công ty' : 'Đang tải công ty...' }, ...(companyId && !companies.some(company => company.id === companyId) ? [{ value: companyId, label: 'Công ty không còn trong danh sách', disabled: true }] : []), ...companies.map(company => ({ value: company.id, label: company.name, icon: <CompanyLogo website={company.website} sizeClass="size-7" /> }))]} />{currentCompanyResult?.error && <p role="alert" className="text-sm text-red-700">{currentCompanyResult.error} <button type="button" className="underline" onClick={() => setCompanyRevision(revision => revision + 1)}>Thử lại</button></p>}</div>
        <div className="space-y-2"><Label htmlFor="activity-location">Địa điểm</Label><Input id="activity-location" value={location} onChange={event => setLocation(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="activity-url">Liên kết cuộc họp</Label><Input id="activity-url" type="url" value={meetingUrl} onChange={event => setMeetingUrl(event.target.value)} /></div>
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
      <fieldset className="space-y-2 sm:col-span-2">
        <legend className="text-sm font-medium">{kind === 'tasks' ? 'Người được giao' : 'Thành viên workspace'}</legend>
        {kind === 'tasks' && <div className="flex flex-wrap items-center gap-3">
          <Input aria-label="Tìm người được giao theo tên hoặc email" placeholder="Tìm theo tên hoặc email..." value={memberSearch} onChange={event => { setMemberSearch(event.target.value); setMemberPage(1) }} disabled={membersLoading || !!currentMembers?.error} className="max-w-sm" />
          <span className="text-xs text-[#718096]">Đã chọn {assigneeUserIds.length} người</span>
        </div>}
        {membersLoading ? <p className="text-sm text-[#8491a5]">Đang tải thành viên...</p> :
          currentMembers?.error ? <p role="alert" className="text-sm text-red-700">{currentMembers.error} <button type="button" className="underline" onClick={() => setMembersRevision(value => value + 1)}>Thử lại</button></p> :
          members.length === 0 ? <p className="text-sm text-[#8491a5]">Workspace chưa có thành viên.</p> :
          matchingMembers.length === 0 ? <p className="text-sm text-[#8491a5]">Không tìm thấy thành viên phù hợp.</p> :
          <ul className={kind === 'tasks' ? 'space-y-2' : 'grid max-h-60 gap-2 overflow-y-auto sm:grid-cols-2'}>{visibleMembers.map(member => {
            const selectedIds = kind === 'tasks' ? assigneeUserIds : attendeeUserIds
            const setSelectedIds = kind === 'tasks' ? setAssigneeUserIds : setAttendeeUserIds
            return <li key={member.userId}><label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#e2e8f4] px-3 py-2.5">
              <input type="checkbox" className="accent-[#243d9a]" checked={selectedIds.includes(member.userId)} onChange={event => setSelectedIds(current => event.target.checked ? [...new Set([...current, member.userId])] : current.filter(id => id !== member.userId))} />
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{member.fullName}</span><span className="block truncate text-xs text-[#8491a5]">{member.email}</span></span>
            </label></li>
          })}</ul>}
        {kind === 'tasks' && currentMembers && !currentMembers.error && matchingMembers.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#718096]">
          <span>{matchingMembers.length} thành viên · Trang {currentMemberPage} / {memberPageCount}</span>
          <div className="flex gap-2"><Button type="button" variant="outline" size="sm" disabled={currentMemberPage <= 1} onClick={() => setMemberPage(currentMemberPage - 1)}>Trước</Button><Button type="button" variant="outline" size="sm" disabled={currentMemberPage >= memberPageCount} onClick={() => setMemberPage(currentMemberPage + 1)}>Sau</Button></div>
        </div>}
        {unavailableAssignees.length > 0 && <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p>Những người sau không còn trong workspace. Hãy bỏ chọn họ trước khi lưu:</p>
          {unavailableAssignees.map(id => <label key={id} className="flex items-center gap-2"><input type="checkbox" checked onChange={() => setAssigneeUserIds(current => current.filter(value => value !== id))} /> Thành viên không còn trong workspace</label>)}
        </div>}
        <p className="text-xs text-[#8491a5]">{kind === 'tasks' ? 'Có thể chọn nhiều người hoặc để trống. Các thành viên cùng chia sẻ trạng thái công việc.' : 'Thành viên được chọn sẽ nhận lời mời trong hòm thư của ứng dụng.'}</p>
      </fieldset>
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="activity-description">Mô tả / kế hoạch</Label><textarea id="activity-description" rows={3} value={description} onChange={event => setDescription(event.target.value)} className="w-full resize-y rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" /></div>
      <FileAttachments entityType={kind === 'tasks' ? 'task' : 'calendar_event'} entityId={savedEntityId ?? item?.id ?? null} pendingFiles={pendingFiles} onPendingFilesChange={setPendingFiles} reloadKey={attachmentReload} disabled={saving} />
    </div>
    <ActionNotice error={error} onDismiss={() => setError('')} />
    <div className="mt-5 flex gap-2"><Button disabled={saving || (kind === 'tasks' && (membersLoading || !!currentMembers?.error || unavailableAssignees.length > 0)) || (kind === 'calendar' && (!currentCompanyResult || !!currentCompanyResult.error))} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang lưu...' : 'Lưu'}</Button><Button type="button" variant="outline" onClick={onCancel}>Hủy</Button></div>
  </form>
}

export default ActivityForm
