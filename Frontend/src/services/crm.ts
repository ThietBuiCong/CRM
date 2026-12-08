import type { CalendarInvitation, CompanyOption, IncomingInvitation, Invitation, OpportunityOption, Option, PipelineOpportunity, RecordItem, Statistics, Workspace, WorkspaceMemberOption, WorkspaceReport } from '@/types/crm'
import { api } from './api'

const endpoints: Record<string, { path: string; paginated?: boolean; queryOnItem?: boolean }> = {
  contacts: { path: '/contacts', paginated: true, queryOnItem: true },
  companies: { path: '/companies', queryOnItem: true },
  pipelines: { path: '/pipelines' },
  opportunities: { path: '/opportunities' },
  tasks: { path: '/tasks', paginated: true },
  calendar: { path: '/calendar-events', paginated: true },
  members: { path: '/workspaces/{workspaceId}/members' },
}

function endpoint(section: string) {
  const config = endpoints[section]
  if (!config) throw new Error('Không tìm thấy mục dữ liệu.')
  return config
}

export function listWorkspaces() { return api<Workspace[]>('/workspaces') }
export function listArchivedWorkspaces() { return api<Workspace[]>('/workspaces/archived') }
export function createWorkspace(name: string, description: string) {
  return api<Workspace>('/workspaces', { method: 'POST', body: JSON.stringify({ name, description: description || null }) })
}
export function updateWorkspace(id: string, name: string, description: string) {
  return api<Workspace>(`/workspaces/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name, description: description || null }),
  })
}
export function archiveWorkspace(id: string) {
  return api<void>(`/workspaces/${id}`, { method: 'DELETE' })
}
export function restoreWorkspace(id: string) {
  return api<Workspace>(`/workspaces/${id}/restore`, { method: 'POST' })
}
export function ensurePersonalWorkspace() {
  return api<Workspace>('/workspaces/personal', { method: 'POST' })
}
export function createWorkspaceInvitation(workspaceId: string, email: string) {
  return api<Invitation>(`/workspaces/${workspaceId}/invitations`, { method: 'POST', body: JSON.stringify({ email }) })
}
export function acceptWorkspaceInvitation(token: string) {
  return api<{ invitationId: string; status: string }>(`/invitations/${encodeURIComponent(token)}/accept`, { method: 'POST' })
}
export function listIncomingInvitations() {
  return api<IncomingInvitation[]>('/invitations')
}
export function listCalendarInvitations() {
  return api<CalendarInvitation[]>('/calendar-events/invitations')
}
export function respondToInvitation(id: string, response: 'accept' | 'reject') {
  return api<{ invitationId: string; status: string }>(`/invitations/${id}/${response}`, { method: 'POST' })
}
export function listWorkspaceMembers(workspaceId: string) {
  return api<WorkspaceMemberOption[]>(`/workspaces/${workspaceId}/members`)
}
export function getStatistics(workspaceId: string) {
  return api<Statistics>(`/workspaces/${workspaceId}/statistics`)
}
export function getWorkspaceReport(workspaceId: string) {
  return api<WorkspaceReport>(`/workspaces/${encodeURIComponent(workspaceId)}/report`)
}
export function listRecords(section: string, workspaceId: string, page: number) {
  const config = endpoint(section)
  const path = config.path.replace('{workspaceId}', workspaceId)
  const query = path.includes('/workspaces/') ? '' : `?workspaceId=${encodeURIComponent(workspaceId)}${config.paginated ? `&page=${page}&pageSize=50` : ''}`
  return api<RecordItem[] | { items: RecordItem[]; total: number }>(path + query)
}
export function saveRecord(section: string, workspaceId: string, id: string | undefined, body: object) {
  const config = endpoint(section)
  const path = config.path + (id ? `/${id}` : '') + (id && config.queryOnItem ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '')
  return api<{ id: string }>(path, { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) })
}
export function deleteRecord(section: string, workspaceId: string, id: string) {
  const config = endpoint(section)
  const path = config.path.replace('{workspaceId}', workspaceId)
  return api<void>(`${path}/${id}${config.queryOnItem ? `?workspaceId=${encodeURIComponent(workspaceId)}` : ''}`, { method: 'DELETE' })
}
export function updateWorkspaceMemberRole(workspaceId: string, userId: string, role: 'editor' | 'viewer') {
  return api<void>(`/workspaces/${workspaceId}/members/${userId}/role`, {
    method: 'PUT',
    body: JSON.stringify({ role }),
  })
}
export function removeWorkspaceMember(workspaceId: string, userId: string) {
  return api<void>(`/workspaces/${workspaceId}/members/${userId}`, { method: 'DELETE' })
}
export function listPipelines(workspaceId: string) {
  return api<Option[]>(`/pipelines?workspaceId=${encodeURIComponent(workspaceId)}`)
}
export async function listOpportunityContacts(workspaceId: string) {
  const contacts = new Map<string, { id: string; fullName: string; email: string | null }>()
  let page = 1
  let received = 0
  let total: number
  do {
    const query = new URLSearchParams({ workspaceId, page: String(page), pageSize: '200' })
    const result = await api<{ items: { id: string; fullName: string; email: string | null }[]; total: number }>(`/contacts?${query}`)
    if (result.items.length === 0 && received < result.total)
      throw new Error('Không thể tải đầy đủ danh sách khách hàng. Vui lòng thử lại.')
    result.items.forEach(contact => contacts.set(contact.id, contact))
    received += result.items.length
    total = result.total
    page++
  } while (received < total)
  return [...contacts.values()]
}
export function listCompanies(workspaceId: string) {
  return api<CompanyOption[]>(`/companies?workspaceId=${encodeURIComponent(workspaceId)}`)
}
export function listStages<T extends Option | RecordItem>(pipelineId: string) {
  return api<T[]>(`/pipelines/${pipelineId}/stages`)
}
export function addStage(pipelineId: string, name: string, position: number) {
  return api<void>(`/pipelines/${pipelineId}/stages`, { method: 'POST', body: JSON.stringify({ name, position, stageType: 'open' }) })
}
export function deleteStage(stageId: string) {
  return api<void>(`/pipeline-stages/${stageId}`, { method: 'DELETE' })
}
export function renameStage(stage: RecordItem, name: string) {
  return api<void>(`/pipeline-stages/${stage.id}`, { method: 'PUT', body: JSON.stringify({ name, position: stage.position, stageType: stage.stageType }) })
}
export function reorderStages(pipelineId: string, stageIds: string[]) {
  return api<void>(`/pipelines/${pipelineId}/stages/reorder`, { method: 'PATCH', body: JSON.stringify({ stageIds }) })
}
export function listOpportunities(workspaceId: string) {
  return api<OpportunityOption[]>(`/opportunities?workspaceId=${encodeURIComponent(workspaceId)}`)
}
export function listPipelineOpportunityDetails(workspaceId: string, pipelineId: string) {
  const query = new URLSearchParams({ workspaceId, pipelineId })
  return api<PipelineOpportunity[]>(`/opportunities/pipeline-details?${query}`)
}
export function moveOpportunity(id: string, stageId: string) {
  return api<Partial<PipelineOpportunity>>(`/opportunities/${id}/stage`, { method: 'PATCH', body: JSON.stringify({ stageId }) })
}
export function updateTaskStatus(id: string, status: string) {
  return api<{ id: string; workspaceId: string; status: string; updatedAt: string }>(`/tasks/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}
export function updateOpportunityStatus(id: string, status: string) {
  return api<Partial<PipelineOpportunity>>(`/opportunities/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}
export function saveActivity(kind: 'tasks' | 'calendar', id: string | undefined, body: object) {
  const path = kind === 'tasks' ? '/tasks' : '/calendar-events'
  return api<{ id: string }>(`${path}${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) })
}

export interface FileAttachment {
  id: string
  fileName: string
  contentType: string
  size: number
  url: string
  createdAt: string
}

export function listFileAttachments(entityType: string, entityId: string) {
  return api<FileAttachment[]>(`/files/${entityType}/${entityId}`)
}

export function uploadFileAttachment(entityType: string, entityId: string, file: File) {
  const body = new FormData()
  body.append('file', file)
  return api<FileAttachment>(`/files/${entityType}/${entityId}`, { method: 'POST', body })
}
