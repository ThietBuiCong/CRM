import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { MailPlus, Plus, RefreshCw } from 'lucide-react'
import ActionNotice from '@/components/ActionNotice'
import PipelineBoard from '@/components/PipelineBoard'
import RecordWorkspace from '@/components/RecordWorkspace'
import WorkspaceInvitationForm from '@/components/WorkspaceInvitationForm'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import CompanyLogo from '@/components/CompanyLogo'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { addStage as addStageRequest, deleteRecord, deleteStage, listCalendarInvitations, listCompanies, listOpportunities, listRecords, listStages, listWorkspaceMembers, removeWorkspaceMember, renameStage, reorderStages, saveRecord, updateOpportunityStatus, updateTaskStatus, updateWorkspaceMemberRole } from '@/services/crm'
import type { CalendarInvitation, CompanyOption, OpportunityOption, RecordItem, WorkspaceMemberOption, WorkspaceRole } from '@/types/crm'
import ActivityForm from './ActivityForm'
import OpportunityForm from './OpportunityForm'

type Field = { key: string; label: string; required?: boolean; type?: string; options?: { value: string; label: string }[] }
type Section = { title: string; description: string; fields: Field[]; columns: string[]; paginated?: boolean; editable?: boolean }

const sections: Record<string, Section> = {
  contacts: { title: 'Khách hàng', description: 'Quản lý các liên hệ trong workspace.', paginated: true, editable: true, columns: ['fullName', 'email', 'phone', 'jobTitle'], fields: [
    { key: 'fullName', label: 'Họ và tên', required: true }, { key: 'companyId', label: 'Công ty' }, { key: 'email', label: 'Email', type: 'email' }, { key: 'phone', label: 'Điện thoại' }, { key: 'jobTitle', label: 'Chức danh' }, { key: 'notes', label: 'Ghi chú' },
  ] },
  companies: { title: 'Công ty', description: 'Thông tin doanh nghiệp và đối tác của bạn.', editable: true, columns: ['name', 'website', 'email', 'phone', 'companyType'], fields: [
    { key: 'name', label: 'Tên công ty', required: true }, { key: 'email', label: 'Email', type: 'email' }, { key: 'phone', label: 'Điện thoại' }, { key: 'taxCode', label: 'Mã số thuế' }, { key: 'website', label: 'Website' }, { key: 'address', label: 'Địa chỉ' }, { key: 'companyType', label: 'Loại', required: true, options: [{ value: 'customer', label: 'Khách hàng' }, { value: 'partner', label: 'Đối tác' }, { value: 'both', label: 'Cả hai' }] }, { key: 'notes', label: 'Ghi chú' },
  ] },
  pipelines: { title: 'Quy trình bán hàng', description: 'Tổ chức quy trình theo các giai đoạn bán hàng.', editable: true, columns: ['name', 'description'], fields: [{ key: 'name', label: 'Tên quy trình', required: true }, { key: 'description', label: 'Mô tả' }] },
  opportunities: { title: 'Cơ hội bán hàng', description: 'Theo dõi các cơ hội của workspace.', editable: true, columns: ['title', 'status', 'expectedValue', 'probability'], fields: [{ key: 'title', label: 'Tên cơ hội' }, { key: 'companyId', label: 'Công ty' }, { key: 'status', label: 'Trạng thái' }, { key: 'expectedValue', label: 'Giá trị dự kiến' }, { key: 'probability', label: 'Xác suất (%)' }] },
  tasks: { title: 'Công việc', description: 'Theo dõi công việc của đội ngũ.', paginated: true, editable: true, columns: ['title', 'status', 'priority', 'dueDate'], fields: [
    { key: 'title', label: 'Công việc', required: true }, { key: 'description', label: 'Mô tả' }, { key: 'status', label: 'Trạng thái' }, { key: 'priority', label: 'Ưu tiên' }, { key: 'opportunityId', label: 'Cơ hội liên quan' }, { key: 'startDate', label: 'Bắt đầu' }, { key: 'dueDate', label: 'Hạn hoàn thành' }, { key: 'assigneeUserIds', label: 'Người được giao' }, { key: 'createdAt', label: 'Ngày tạo' }, { key: 'updatedAt', label: 'Cập nhật lần cuối' },
  ] },
  calendar: { title: 'Lịch làm việc', description: 'Các cuộc hẹn online và offline.', paginated: true, editable: true, columns: ['title', 'eventType', 'startTime', 'location'], fields: [
    { key: 'title', label: 'Cuộc hẹn', required: true }, { key: 'description', label: 'Mô tả' }, { key: 'eventType', label: 'Hình thức' }, { key: 'companyId', label: 'Công ty liên quan' }, { key: 'opportunityId', label: 'Cơ hội liên quan' }, { key: 'startTime', label: 'Bắt đầu' }, { key: 'endTime', label: 'Kết thúc' }, { key: 'location', label: 'Địa điểm' }, { key: 'meetingUrl', label: 'Liên kết cuộc họp' }, { key: 'attendeeUserIds', label: 'Người tham dự' }, { key: 'createdAt', label: 'Ngày tạo' }, { key: 'updatedAt', label: 'Cập nhật lần cuối' },
  ] },
  members: { title: 'Thành viên', description: 'Quản lý vai trò và quyền truy cập của thành viên trong workspace.', editable: true, columns: ['fullName', 'email', 'role'], fields: [{ key: 'fullName', label: 'Họ và tên' }, { key: 'email', label: 'Email' }, { key: 'role', label: 'Vai trò', options: [{ value: 'editor', label: 'Có thể chỉnh sửa' }, { value: 'viewer', label: 'Chỉ xem' }] }] },
}

const valueLabels: Record<string, string> = {
  open: 'Đang mở', won: 'Thành công', lost: 'Không thành công', pending: 'Chờ xử lý',
  todo: 'Cần làm', in_progress: 'Đang thực hiện', done: 'Hoàn thành', completed: 'Hoàn thành', cancelled: 'Đã hủy',
  low: 'Thấp', medium: 'Trung bình', high: 'Cao', urgent: 'Khẩn cấp',
  offline: 'Trực tiếp', online: 'Trực tuyến', phone: 'Điện thoại',
  owner: 'Chủ sở hữu', editor: 'Có thể chỉnh sửa', viewer: 'Chỉ xem',
  customer: 'Khách hàng', partner: 'Đối tác', both: 'Khách hàng & đối tác',
}

const statusOptions: Record<string, { value: string; label: string }[]> = {
  tasks: [
    { value: 'todo', label: 'Cần làm' },
    { value: 'in_progress', label: 'Đang thực hiện' },
    { value: 'completed', label: 'Hoàn thành' },
    { value: 'cancelled', label: 'Đã hủy' },
  ],
  opportunities: [
    { value: 'open', label: 'Đang mở' },
    { value: 'won', label: 'Thành công' },
    { value: 'lost', label: 'Không thành công' },
  ],
}

function displayValue(key: string, value: RecordItem[string]) {
  if (value === null || value === undefined || value === '') return '—'
  if (key === 'expectedValue' && typeof value === 'number') return `${new Intl.NumberFormat('vi-VN').format(value)} đ`
  if (key === 'probability') return `${value}%`
  if (['startDate', 'dueDate', 'startTime', 'endTime', 'createdAt', 'updatedAt'].includes(key)) {
    const date = new Date(String(value))
    if (!Number.isNaN(date.getTime())) return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
  }
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—'
  if (['status', 'priority', 'eventType', 'role', 'companyType'].includes(key))
    return valueLabels[String(value)] ?? String(value)
  return String(value)
}

function RecordsPage({ workspaceId, userRole }: { workspaceId: string; userRole: WorkspaceRole }) {
  const { section = '' } = useParams()
  const config = sections[section]
  const [items, setItems] = useState<RecordItem[]>([])
  const [calendarInvitations, setCalendarInvitations] = useState<CalendarInvitation[]>([])
  const [calendarInvitationError, setCalendarInvitationError] = useState('')
  const [memberRevision, setMemberRevision] = useState(0)
  const [workspaceMembers, setWorkspaceMembers] = useState<{ workspaceId: string; revision: number; members: WorkspaceMemberOption[]; error: string } | null>(null)
  const currentWorkspaceMembers = workspaceMembers?.workspaceId === workspaceId && workspaceMembers.revision === memberRevision ? workspaceMembers : null
  const [opportunityRevision, setOpportunityRevision] = useState(0)
  const [opportunityReferences, setOpportunityReferences] = useState<{ workspaceId: string; revision: number; opportunities: OpportunityOption[]; error: string } | null>(null)
  const currentOpportunityReferences = opportunityReferences?.workspaceId === workspaceId && opportunityReferences.revision === opportunityRevision ? opportunityReferences : null
  const [companyReferences, setCompanyReferences] = useState<{ workspaceId: string; revision: number; companies: CompanyOption[]; error: string } | null>(null)
  const [companyRevision, setCompanyRevision] = useState(0)
  const currentCompanyReferences = companyReferences?.workspaceId === workspaceId && companyReferences.revision === companyRevision ? companyReferences : null
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState<RecordItem | null>(null)
  const [form, setForm] = useState<Record<string, string>>({})
  const [showForm, setShowForm] = useState(false)
  const [showInvitation, setShowInvitation] = useState(false)
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [stagesFor, setStagesFor] = useState<RecordItem | null>(null)
  const [stages, setStages] = useState<RecordItem[]>([])
  const [stageName, setStageName] = useState('')
  const [stageLoading, setStageLoading] = useState(false)
  const [stageRevision, setStageRevision] = useState(0)
  const [updatingStatusId, setUpdatingStatusId] = useState('')
  const requestId = useRef(0)
  const canEditData = userRole === 'owner' || userRole === 'editor'
  const canManageMembers = userRole === 'owner'
  const canWrite = section === 'members' ? canManageMembers : canEditData

  const load = useCallback(async () => {
    if (!config) return
    const request = ++requestId.current
    setLoading(true); setError('')
    try {
      const result = await listRecords(section, workspaceId, page)
      if (request !== requestId.current) return
      if (Array.isArray(result)) { setItems(result); setTotal(result.length) }
      else { setItems(result.items); setTotal(result.total) }
    } catch (e) { if (request === requestId.current) setError(e instanceof Error ? e.message : 'Không thể tải dữ liệu.') }
    finally { if (request === requestId.current) setLoading(false) }
  }, [config, section, workspaceId, page])

  useEffect(() => { void load(); return () => { requestId.current++ } }, [load])

  useEffect(() => {
    if (!['tasks', 'calendar'].includes(section)) return
    let active = true
    listWorkspaceMembers(workspaceId)
      .then(members => { if (active) setWorkspaceMembers({ workspaceId, revision: memberRevision, members, error: '' }) })
      .catch(e => { if (active) setWorkspaceMembers({ workspaceId, revision: memberRevision, members: [], error: e instanceof Error ? e.message : 'Không thể tải thành viên workspace.' }) })
    return () => { active = false }
  }, [section, workspaceId, memberRevision])

  useEffect(() => {
    if (!['tasks', 'calendar'].includes(section)) return
    let active = true
    listOpportunities(workspaceId)
      .then(opportunities => { if (active) setOpportunityReferences({ workspaceId, revision: opportunityRevision, opportunities, error: '' }) })
      .catch(e => {
        if (active) setOpportunityReferences({ workspaceId, revision: opportunityRevision, opportunities: [], error: e instanceof Error ? e.message : 'Không thể tải danh sách cơ hội.' })
      })
    return () => { active = false }
  }, [section, workspaceId, opportunityRevision])

  useEffect(() => {
    if (!['contacts', 'opportunities', 'calendar'].includes(section)) return
    let active = true
    listCompanies(workspaceId)
      .then(companies => { if (active) setCompanyReferences({ workspaceId, revision: companyRevision, companies, error: '' }) })
      .catch(e => {
        if (active) setCompanyReferences({ workspaceId, revision: companyRevision, companies: [], error: e instanceof Error ? e.message : 'Không thể tải danh sách công ty.' })
      })
    return () => { active = false }
  }, [section, workspaceId, companyRevision])

  useEffect(() => {
    let active = true
    if (section !== 'calendar') {
      setCalendarInvitations([])
      setCalendarInvitationError('')
      return () => { active = false }
    }
    setCalendarInvitationError('')
    listCalendarInvitations()
      .then(invitations => {
        if (active) setCalendarInvitations(invitations)
      })
      .catch(e => {
        if (active) setCalendarInvitationError(e instanceof Error ? e.message : 'Không thể tải lời mời lịch.')
      })
    return () => { active = false }
  }, [section])

  if (!config) return <p>Không tìm thấy trang.</p>

  function displayRecordValue(key: string, value: RecordItem[string]) {
    if (key === 'opportunityId' && typeof value === 'string') {
      if (!currentOpportunityReferences) return 'Đang tải tên cơ hội...'
      if (currentOpportunityReferences.error) return 'Không thể tải tên cơ hội.'
      return currentOpportunityReferences.opportunities.find(opportunity => opportunity.id === value)?.title ?? 'Cơ hội không còn trong workspace'
    }
    if (!((section === 'tasks' && key === 'assigneeUserIds') || (section === 'calendar' && key === 'attendeeUserIds')) || !Array.isArray(value) || value.length === 0)
      return displayValue(key, value)
    if (!currentWorkspaceMembers) return 'Đang tải thành viên...'
    if (currentWorkspaceMembers.error) return 'Không thể tải tên thành viên.'
    return value.map(id => currentWorkspaceMembers.members.find(member => member.userId === id)?.fullName ?? 'Thành viên không còn trong workspace').join(', ')
  }

  async function changeStatus(item: RecordItem, status: string) {
    if (!canEditData || updatingStatusId) return
    setUpdatingStatusId(item.id)
    setError(''); setMessage('')
    try {
      if (section === 'tasks') await updateTaskStatus(item.id, status)
      else if (section === 'opportunities') await updateOpportunityStatus(item.id, status)
      else return
      setItems(current => current.map(record => record.id === item.id ? { ...record, status } : record))
      setMessage('Đã cập nhật trạng thái.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể cập nhật trạng thái.')
    } finally {
      setUpdatingStatusId('')
    }
  }

  function openForm(item?: RecordItem) {
    if (section === 'members') {
      if (!canManageMembers || !item || item.isWorkspaceCreator === true || item.role === 'owner') return
    } else if (!canEditData) {
      return
    }
    setEditing(item ?? null)
    setForm(section === 'members'
      ? { role: item?.role?.toString() ?? 'viewer' }
      : Object.fromEntries(config.fields.map(field => [field.key, item?.[field.key]?.toString() ?? (field.key === 'companyType' ? 'customer' : '')])))
    setShowForm(true); setError(''); setMessage('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (section === 'contacts' && (!currentCompanyReferences || currentCompanyReferences.error)) return
    if (config.fields.some(field => field.required && !form[field.key]?.trim())) { setError('Vui lòng nhập các trường bắt buộc.'); return }
    setSaving(true); setError(''); setMessage('')
    try {
      if (section === 'members') {
        if (!editing) return
        const userId = String(editing.userId ?? editing.id)
        await updateWorkspaceMemberRole(workspaceId, userId, form.role as 'editor' | 'viewer')
        setShowForm(false)
        await load()
        setMessage('Đã cập nhật vai trò thành viên.')
        return
      }
      const body: Record<string, unknown> = { ...(editing ?? {}), workspaceId }
      for (const field of config.fields) body[field.key] = form[field.key]?.trim() || null
      if (section === 'pipelines') body.isDefault = editing?.isDefault ?? false
      await saveRecord(section, workspaceId, editing?.id, body)
      setShowForm(false)
      await load()
      setMessage('Đã lưu dữ liệu.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể lưu dữ liệu.') }
    finally { setSaving(false) }
  }

  async function remove(item: RecordItem) {
    if (section === 'members') {
      if (!canManageMembers || item.isWorkspaceCreator === true || item.role === 'owner') return
    } else if (!canEditData) {
      return
    }
    const message = section === 'members'
      ? 'Bạn có chắc muốn xóa thành viên này khỏi workspace?'
      : 'Bạn có chắc muốn xóa mục này?'
    if (!window.confirm(message)) return
    setError(''); setMessage('')
    try {
      if (section === 'members') await removeWorkspaceMember(workspaceId, String(item.userId ?? item.id))
      else await deleteRecord(section, workspaceId, String(item.id))
      await load()
      setMessage('Đã xóa thành công.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể xóa dữ liệu.') }
  }

  async function loadStages(pipeline: RecordItem) {
    setStageLoading(true); setError(''); setStagesFor(pipeline); setStages([])
    try { setStages(await listStages<RecordItem>(pipeline.id)); setStageRevision(current => current + 1) }
    catch (e) { setStagesFor(null); setError(e instanceof Error ? e.message : 'Không thể tải giai đoạn.') }
    finally { setStageLoading(false) }
  }

  async function changeStage(stage: RecordItem, action: 'rename' | 'delete' | 'up' | 'down') {
    if (!canEditData || !stagesFor || saving) return
    const index = stages.findIndex(item => item.id === stage.id)
    let update: () => Promise<void> = () => deleteStage(stage.id)
    if (action === 'delete' && !window.confirm('Bạn có chắc muốn xóa giai đoạn này?')) return
    if (action === 'rename') {
      const name = window.prompt('Tên giai đoạn', String(stage.name))
      if (name === null) return
      if (!name.trim()) { setError('Tên giai đoạn không được để trống.'); return }
      update = () => renameStage(stage, name.trim())
    }
    if (action === 'up' || action === 'down') {
      const other = index + (action === 'up' ? -1 : 1)
      if (other < 0 || other >= stages.length) return
      const ids = stages.map(item => item.id)
      ;[ids[index], ids[other]] = [ids[other], ids[index]]
      const pipelineId = stagesFor.id
      update = () => reorderStages(pipelineId, ids)
    }
    setSaving(true); setError(''); setMessage('')
    try { await update(); await loadStages(stagesFor); setMessage('Đã cập nhật giai đoạn.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể cập nhật giai đoạn.') }
    finally { setSaving(false) }
  }

  async function addStage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEditData || !stagesFor || !stageName.trim() || saving) return
    setSaving(true); setError(''); setMessage('')
    try {
      const position = stages.reduce((max, stage) => Math.max(max, Number(stage.position)), -1) + 1
      await addStageRequest(stagesFor.id, stageName.trim(), position)
      setStageName(''); await loadStages(stagesFor); setMessage('Đã thêm giai đoạn.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể thêm giai đoạn.') }
    finally { setSaving(false) }
  }

  return <section><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold tracking-[.15em] text-[#5268b0]">KHÔNG GIAN LÀM VIỆC</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#101c43]">{config.title}</h1><p className="mt-1 text-sm text-[#8998ae]">{config.description}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { void load(); setStageRevision(current => current + 1); if (section === 'tasks') setMemberRevision(current => current + 1) }}><RefreshCw /> Làm mới</Button>{section === 'members' && canManageMembers && <Button type="button" aria-expanded={showInvitation} aria-controls="workspace-invitation" onClick={() => setShowInvitation(current => !current)} className="bg-[#243d9a] text-white hover:bg-[#1c327f]"><MailPlus /> Mời thành viên</Button>}{canWrite && section !== 'members' && (config.editable || section === 'tasks' || section === 'calendar') && <Button onClick={() => config.editable ? openForm() : setShowForm(true)} className="bg-[#243d9a] text-white hover:bg-[#1c327f]"><Plus /> Thêm mới</Button>}</div></div>
    {!config.editable && section !== 'members' && <p className="mt-4 text-xs text-[#8493aa]">Hiện tại hỗ trợ xem và tạo mới; chỉnh sửa đang được phát triển.</p>}
    <ActionNotice error={error} message={message} onDismiss={() => { setError(''); setMessage('') }} />
    {section === 'members' && canManageMembers && <section id="workspace-invitation" hidden={!showInvitation} className="mt-5 rounded-2xl border border-[#e2e8f4] bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-[#17264a]">Mời thành viên vào workspace</h2>
      <p className="mt-1 text-sm text-[#718096]">Tạo lời mời bằng email và chia sẻ liên kết với thành viên.</p>
      <div className="mt-4 max-w-lg"><WorkspaceInvitationForm workspaceId={workspaceId} /></div>
    </section>}
    {['contacts', 'opportunities', 'calendar'].includes(section) && currentCompanyReferences?.error && <p role="alert" className="mt-4 text-sm text-red-700">Không thể tải danh sách công ty: {currentCompanyReferences.error} <button type="button" className="underline" onClick={() => setCompanyRevision(current => current + 1)}>Thử lại</button></p>}
    {['tasks', 'calendar'].includes(section) && currentWorkspaceMembers?.error && <p role="alert" className="mt-4 text-sm text-red-700">{currentWorkspaceMembers.error} <button type="button" className="underline" onClick={() => setMemberRevision(value => value + 1)}>Thử lại</button></p>}
    {['tasks', 'calendar'].includes(section) && currentOpportunityReferences?.error && <p role="alert" className="mt-4 text-sm text-red-700">{currentOpportunityReferences.error} <button type="button" className="underline" onClick={() => setOpportunityRevision(value => value + 1)}>Thử lại</button></p>}
    {section === 'calendar' && (calendarInvitationError || calendarInvitations.length > 0) && <section aria-label="Lịch được mời tham gia" className="mt-6 rounded-2xl border border-[#dce5fa] bg-white p-5">
      <h2 className="font-semibold text-[#1e2d58]">Lịch được mời tham gia</h2>
      {calendarInvitationError && <p role="alert" className="mt-3 text-sm text-red-700">{calendarInvitationError}</p>}
      {calendarInvitations.length > 0 && <ul className="mt-3 space-y-3">{calendarInvitations.map(invitation => <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f7f9fe] p-4">
        <div>
          <p className="font-medium text-[#253452]">{invitation.title}</p>
          <p className="mt-1 text-sm text-[#748198]">{invitation.invitedByName} mời bạn trong {invitation.workspaceName} · {new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(invitation.startTime))}</p>
        </div>
      </li>)}</ul>}
    </section>}
    {showForm && section === 'opportunities' && <OpportunityForm key={editing?.id ?? 'new'} workspaceId={workspaceId} item={editing} onSaved={() => { setShowForm(false); void load(); setMessage('Đã lưu cơ hội.') }} onCancel={() => setShowForm(false)} />}
    {showForm && section === 'members' && editing && canManageMembers && editing.isWorkspaceCreator !== true && editing.role !== 'owner' && <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#e2e8f4] bg-white p-6"><h2 className="mb-1 text-lg font-semibold">Chỉnh sửa vai trò thành viên</h2><p className="mb-5 text-sm text-[#8998ae]">{String(editing.fullName)} · {String(editing.email)}</p><div className="max-w-sm space-y-2"><Label htmlFor="member-role">Vai trò</Label><Select id="member-role" value={form.role ?? 'viewer'} onValueChange={value => setForm({ role: value })} options={[{ value: 'editor', label: 'Có thể chỉnh sửa' }, { value: 'viewer', label: 'Chỉ xem' }]} /></div><div className="mt-5 flex gap-2"><Button disabled={saving} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang lưu...' : 'Lưu vai trò'}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Hủy</Button></div></form>}
    {showForm && config.editable && section !== 'members' && section !== 'opportunities' && section !== 'tasks' && section !== 'calendar' && <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#e2e8f4] bg-white p-6"><h2 className="mb-5 text-lg font-semibold">{editing ? 'Chỉnh sửa' : 'Thêm mới'} {config.title.toLowerCase()}</h2><div className="grid gap-4 sm:grid-cols-2">{config.fields.map(field => <div key={field.key} className="space-y-2"><Label htmlFor={`field-${field.key}`}>{field.label}{field.required && ' *'}</Label>{field.key === 'companyId' && section === 'contacts' ? <Select id={`field-${field.key}`} value={form[field.key] ?? ''} onValueChange={value => setForm({ ...form, [field.key]: value })} disabled={!currentCompanyReferences || !!currentCompanyReferences.error} options={[{ value: '', label: currentCompanyReferences ? 'Không chọn công ty' : 'Đang tải công ty...' }, ...(form[field.key] && !currentCompanyReferences?.companies.some(company => company.id === form[field.key]) ? [{ value: form[field.key], label: 'Công ty hiện không còn trong danh sách', disabled: true }] : []), ...(currentCompanyReferences?.companies ?? []).map(company => ({ value: company.id, label: company.name, icon: <CompanyLogo website={company.website} sizeClass="size-7" /> }))]} /> : field.options ? <Select id={`field-${field.key}`} required={field.required} value={form[field.key] ?? ''} onValueChange={value => setForm({ ...form, [field.key]: value })} options={field.options} /> : <Input id={`field-${field.key}`} type={field.type ?? 'text'} required={field.required} value={form[field.key] ?? ''} onChange={e => setForm({ ...form, [field.key]: e.target.value })} />}</div>)}</div><div className="mt-5 flex gap-2"><Button disabled={saving || (section === 'contacts' && (!currentCompanyReferences || !!currentCompanyReferences.error))} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang lưu...' : 'Lưu'}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Hủy</Button></div></form>}
    {showForm && (section === 'tasks' || section === 'calendar') && <ActivityForm key={`${section}:${editing?.id ?? 'new'}`} workspaceId={workspaceId} kind={section} item={editing} onSaved={() => { setShowForm(false); void load(); setMessage(section === 'tasks' ? 'Đã lưu công việc.' : 'Đã lưu lịch hẹn.'); if (section === 'tasks') setMemberRevision(current => current + 1) }} onCancel={() => setShowForm(false)} />}
    {section !== 'pipelines' ? <RecordWorkspace title={config.title} description={config.description} fields={config.fields} columns={config.columns} companies={currentCompanyReferences?.companies} companiesLoading={['contacts', 'opportunities', 'calendar'].includes(section) && !currentCompanyReferences} companiesError={!!currentCompanyReferences?.error} avatarField={section === 'members' ? 'avatarUrl' : undefined} logoField={section === 'companies' ? 'website' : undefined} attachmentType={section === 'tasks' ? 'task' : section === 'opportunities' ? 'opportunity' : section === 'calendar' ? 'calendar_event' : undefined} statusOptions={canEditData ? statusOptions[section] : undefined} statusFilterOptions={statusOptions[section]} statusLoadingId={updatingStatusId} onStatusChange={changeStatus} items={items} total={total} loading={loading} editable={section === 'members' ? canManageMembers : config.editable && canEditData} canEditItem={item => item.isWorkspaceCreator !== true && item.role !== 'owner'} canDeleteItem={item => item.isWorkspaceCreator !== true && item.role !== 'owner'} paginated={config.paginated} displayValue={displayRecordValue} onEdit={openForm} onDelete={item => void remove(item)} /> :
    <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
      <div className="min-w-0">{!loading && <PipelineBoard workspaceId={workspaceId} pipelines={items} revision={stageRevision} editable={canEditData} />}</div>
      <div className="min-w-0 overflow-x-auto rounded-2xl bg-white"><div className="border-b border-[#edf1f8] px-5 py-4"><h2 className="font-semibold text-[#1e2d58]">Quản lý quy trình</h2><p className="mt-1 text-xs text-[#8998ae]">Tạo và sắp xếp các giai đoạn bán hàng</p></div><Table className="min-w-[600px] text-left"><TableHeader className="bg-[#f8faff]"><TableRow>{config.columns.map(key => <TableHead key={key} className="px-5 py-4 text-xs text-[#8998ae]">{config.fields.find(f => f.key === key)?.label ?? key}</TableHead>)}<TableHead className="px-5 py-4 text-xs text-[#8998ae]">Thao tác</TableHead></TableRow></TableHeader><TableBody>{!loading && items.map(item => <TableRow key={item.id}>{config.columns.map(key => <TableCell key={key} className="px-5 py-4 text-[#52627c]">{['status', 'priority', 'eventType', 'role', 'companyType'].includes(key) && item[key] ? <Badge className="bg-[#eaf1ff] text-[#243d9a]">{displayValue(key, item[key])}</Badge> : displayValue(key, item[key])}</TableCell>)}<TableCell className="px-5 py-4">{canEditData && <><Button variant="ghost" size="sm" onClick={() => openForm(item)}>Sửa</Button><Button variant="ghost" size="sm" onClick={() => void remove(item)} className="text-red-600">Xóa</Button><Button variant="ghost" size="sm" disabled={stageLoading || saving} onClick={() => void loadStages(item)}>Giai đoạn</Button></>}</TableCell></TableRow>)}</TableBody></Table>{loading ? <p className="p-8 text-center text-sm text-slate-500">Đang tải...</p> : items.length === 0 && !error ? <p className="p-8 text-center text-sm text-slate-500">Chưa có dữ liệu.</p> : null}</div>
    </div>}
    {config.paginated && <div className="mt-4 flex items-center justify-between text-sm text-slate-500"><span>{total} kết quả</span><div className="flex items-center gap-2"><Button variant="outline" size="sm" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Trước</Button><span>Trang {page}</span><Button variant="outline" size="sm" disabled={loading || page * 50 >= total} onClick={() => setPage(page + 1)}>Sau</Button></div></div>}
    {stagesFor && <div className="mt-6 rounded-2xl border border-[#e2e8f4] bg-white p-6"><div className="flex justify-between"><h2 className="font-semibold">Giai đoạn · {stagesFor.name}</h2><Button variant="ghost" size="sm" onClick={() => setStagesFor(null)}>Đóng</Button></div>{stageLoading ? <p className="mt-4 text-sm text-slate-500">Đang tải...</p> : <ol className="mt-4 space-y-2">{stages.map((stage, index) => <li key={stage.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#f3f6fc] px-4 py-3 text-sm"><span>{stage.name}</span><span className="flex gap-1"><Button variant="ghost" size="sm" disabled={saving || index === 0} onClick={() => void changeStage(stage, 'up')} aria-label={`Di chuyển ${stage.name} lên`}>↑</Button><Button variant="ghost" size="sm" disabled={saving || index === stages.length - 1} onClick={() => void changeStage(stage, 'down')} aria-label={`Di chuyển ${stage.name} xuống`}>↓</Button><Button variant="ghost" size="sm" disabled={saving} onClick={() => void changeStage(stage, 'rename')}>Đổi tên</Button><Button variant="ghost" size="sm" disabled={saving} className="text-red-600" onClick={() => void changeStage(stage, 'delete')}>Xóa</Button></span></li>)}</ol>}<form className="mt-4 flex gap-2" onSubmit={addStage}><Input aria-label="Tên giai đoạn" value={stageName} onChange={e => setStageName(e.target.value)} placeholder="Tên giai đoạn mới" required /><Button disabled={saving || stageLoading} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">Thêm giai đoạn</Button></form></div>}
  </section>
}

export default RecordsPage
