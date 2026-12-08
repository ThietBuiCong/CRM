export type Value = string | number | boolean | null
export type RecordItem = { id: string; [key: string]: Value | string[] }
export type WorkspaceRole = 'owner' | 'editor' | 'viewer'
export interface Workspace { id: string; name: string; description?: string | null; role: WorkspaceRole; isArchived: boolean }
export interface Invitation { id: string; workspaceId: string; email: string; status: string; expiresAt: string; token?: string | null }
export interface IncomingInvitation {
  id: string
  workspaceId: string
  workspaceName: string
  email: string
  invitedByName: string
  expiresAt: string
  createdAt: string | null
}
export interface WorkspaceMemberOption { userId: string; email: string; fullName: string }
export interface CalendarInvitation {
  id: string
  eventId: string
  workspaceId: string
  workspaceName: string
  title: string
  startTime: string
  endTime: string
  invitedByName: string
  invitedAt: string
}
export type Statistics = Record<'contacts' | 'companies' | 'opportunities' | 'tasks' | 'events' | 'members' | 'pipelines', number>
export interface WorkspaceReport {
  asOf: string
  opportunities: {
    total: number
    open: number
    won: number
    lost: number
    openExpectedValue: number
    wonExpectedValue: number
    conversionRate: number | null
  }
  tasks: { total: number; completed: number; overdue: number; unassigned: number }
  members: { userId: string; fullName: string; assigned: number; completed: number; overdue: number }[]
}
export interface Option { id: string; name: string }
export interface CompanyOption extends Option { website: string | null }
export interface PipelineStage extends Option {
  pipelineId: string
  position: number
  stageType: string
  createdAt: string
}
export interface OpportunityOption { id: string; title: string }
export interface PipelineOpportunity {
  id: string
  pipelineId: string
  stageId: string
  title: string
  description?: string | null
  expectedValue: number
  probability: number
  expectedCloseDate?: string | null
  status: string
  tasks: PipelineTaskDetail[]
  calendarEvents: PipelineCalendarEventDetail[]
}
export interface PipelineTaskDetail {
  id: string
  title: string
  description: string | null
  status: string
  priority: string
  dueDate: string | null
}
export interface PipelineCalendarEventDetail {
  id: string
  title: string
  description: string | null
  eventType: string
  startTime: string
  endTime: string
  location: string | null
}