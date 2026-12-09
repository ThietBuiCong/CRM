import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, BarChart3, Building2, CalendarDays, CheckSquare, ChevronDown, CreditCard, GitBranch, LogOut, PanelLeftClose, PanelLeftOpen, Target, UserRound, UsersRound } from 'lucide-react'
import { Tooltip } from 'radix-ui'
import BrandMark from '@/components/BrandMark'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import InvitationInbox from '@/components/InvitationInbox'
import OtpWarning from '@/components/OtpWarning'
import { ensurePersonalWorkspace, getStatistics, listWorkspaces } from '@/services/crm'
import { getBillingAccount, type BillingAccount } from '@/services/billing'
import type { AuthSession, AuthUser } from '@/types/auth'
import type { Statistics, Workspace } from '@/types/crm'
import UserAvatar from '@/components/UserAvatar'
import RecordsPage from './RecordsPage'
import ProfilePage from './ProfilePage'
import ReportsSection from './ReportsPage'

const links = [
  { to: '/dashboard', label: 'Tổng quan', icon: BarChart3, end: true },
  { to: '/dashboard/contacts', label: 'Khách hàng', icon: UsersRound },
  { to: '/dashboard/companies', label: 'Công ty', icon: Building2 },
  { to: '/dashboard/pipelines', label: 'Quy trình bán hàng', icon: GitBranch },
  { to: '/dashboard/opportunities', label: 'Cơ hội', icon: Target },
  { to: '/dashboard/tasks', label: 'Công việc', icon: CheckSquare },
  { to: '/dashboard/calendar', label: 'Lịch làm việc', icon: CalendarDays },
  { to: '/dashboard/members', label: 'Thành viên', icon: UsersRound },
]

function SidebarTooltip({ label, expanded, children }: { label: string; expanded: boolean; children: ReactElement }) {
  return <Tooltip.Root>
    <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
    {!expanded && <Tooltip.Portal>
      <Tooltip.Content side="right" sideOffset={12} collisionPadding={12} className="z-50 hidden rounded-xl border border-[#dce5f5] bg-white px-3.5 py-2 text-sm font-medium text-[#17264a] shadow-[0_8px_24px_rgba(16,28,67,0.16)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 lg:block">
        {label}
        <Tooltip.Arrow className="fill-white" />
      </Tooltip.Content>
    </Tooltip.Portal>}
  </Tooltip.Root>
}

function WorkspacePage({ session, onLogout, onProfileUpdated }: { session: AuthSession; onLogout: () => void; onProfileUpdated: (user: Pick<AuthUser, 'fullName' | 'avatarUrl' | 'isOtpConfigured'>) => void }) {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [workspaceId, setWorkspaceId] = useState(() => searchParams.get('workspaceId') ?? '')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [billingAccount, setBillingAccount] = useState<BillingAccount | null>(null)
  const [billingError, setBillingError] = useState('')
  const [sidebarExpanded, setSidebarExpanded] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)

  const loadWorkspaces = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      let items = await listWorkspaces()
      if (items.length === 0) items = [await ensurePersonalWorkspace()]
      setWorkspaces(items)
      setWorkspaceId(current => items.some(item => item.id === current) ? current : items[0]?.id ?? '')
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể tải workspace.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { void loadWorkspaces() }, [loadWorkspaces])
  useEffect(() => {
    let active = true
    getBillingAccount()
      .then(account => { if (active) setBillingAccount(account) })
      .catch(e => { if (active) setBillingError(e instanceof Error ? e.message : 'Không thể tải gói tài khoản.') })
    return () => { active = false }
  }, [])
  useEffect(() => {
    if (!profileMenuOpen) return
    function closeOnOutside(event: PointerEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node))
        setProfileMenuOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setProfileMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [profileMenuOpen])
  const currentPage = location.pathname === '/dashboard/profile'
    ? 'Hồ sơ'
    : links.find(link => link.to === location.pathname)?.label ?? 'Workspace'
  const currentWorkspaceRole = workspaces.find(workspace => workspace.id === workspaceId)?.role ?? 'viewer'
  return <div className={`min-h-screen bg-[#eef2f8] text-[#17264a] motion-safe:transition-[padding] ${sidebarExpanded ? 'lg:pl-60' : 'lg:pl-16'}`}>
    <Tooltip.Provider delayDuration={250}>
    <aside className={`bg-[#1d337f] lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:flex-col lg:items-center lg:overflow-hidden motion-safe:transition-[width] ${sidebarExpanded ? 'lg:w-60' : 'lg:w-16'}`}>
      <SidebarTooltip label="Chọn workspace" expanded={sidebarExpanded}><Link to="/workspaces" aria-label="Chọn workspace" className={`hidden items-center gap-3 lg:flex ${sidebarExpanded ? 'w-full px-3 py-2' : 'm-2'}`}><BrandMark className="size-11 shadow-sm" />{sidebarExpanded && <span className="whitespace-nowrap text-sm font-semibold text-white">Workspace</span>}</Link></SidebarTooltip>
      <nav id="crm-sidebar-navigation" className={`flex items-center gap-1 overflow-x-auto px-2 py-2 lg:mt-4 lg:min-h-0 lg:w-full lg:flex-col lg:gap-2 lg:overflow-x-hidden lg:overflow-y-auto ${sidebarExpanded ? 'lg:items-stretch' : 'lg:items-center'}`} aria-label="CRM">{links.map(({ to, label, icon: Icon, end }) => <SidebarTooltip key={to} label={label} expanded={sidebarExpanded}><NavLink to={to} end={end} aria-label={label} className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${sidebarExpanded ? 'lg:h-10 lg:w-full' : 'lg:size-10 lg:justify-center lg:p-0'} ${(end ? location.pathname === to : location.pathname === to || location.pathname.startsWith(`${to}/`)) ? 'bg-white/20 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}><Icon className="size-[18px] shrink-0" /><span className={`whitespace-nowrap ${sidebarExpanded ? '' : 'lg:sr-only'}`}>{label}</span></NavLink></SidebarTooltip>)}</nav>
      <div className="mt-auto hidden w-full flex-col gap-1 px-2 pb-4 lg:flex">
        <SidebarTooltip label="Mở rộng sidebar" expanded={sidebarExpanded}><button type="button" aria-label={sidebarExpanded ? 'Thu gọn sidebar' : 'Mở rộng sidebar'} aria-expanded={sidebarExpanded} aria-controls="crm-sidebar-navigation" onClick={() => setSidebarExpanded(expanded => !expanded)} className={`flex h-10 items-center gap-3 rounded-xl text-sm text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${sidebarExpanded ? 'w-full px-3' : 'w-10 justify-center self-center'}`}>
          {sidebarExpanded ? <PanelLeftClose className="size-[18px] shrink-0" /> : <PanelLeftOpen className="size-[18px] shrink-0" />}
          {sidebarExpanded && <span className="whitespace-nowrap">Thu gọn</span>}
        </button></SidebarTooltip>
        {/* <SidebarTooltip label="Đăng xuất" expanded={sidebarExpanded}><Button variant="ghost" aria-label="Đăng xuất" onClick={onLogout} className={`h-10 text-white/75 hover:bg-white/10 hover:text-white ${sidebarExpanded ? 'w-full justify-start gap-3 px-3' : 'w-10 self-center p-0'}`}><LogOut className="size-[18px]" />{sidebarExpanded && <span>Đăng xuất</span>}</Button></SidebarTooltip> */}
      </div>
    </aside>
    </Tooltip.Provider>
    <header className="flex min-h-16 flex-wrap items-center gap-3 border-b border-[#e1e8f2] bg-white px-4 py-3 sm:px-7">
      {/* <Link to="/workspaces" className="mr-1 flex items-center gap-2 text-lg font-bold tracking-tight text-[#101c43]"><BrandMark /><span>CloudCRM<span className="text-[#5268b0]">.</span></span></Link>
      <label className="sr-only" htmlFor="workspace-select">Chọn workspace</label><Select id="workspace-select" value={workspaceId} onValueChange={value => { setWorkspaceId(value); setSearchParams({ workspaceId: value }) }} options={workspaces.length === 0 ? [{ value: '', label: 'Đang tải workspace' }] : workspaces.map(w => ({ value: w.id, label: w.name }))} className="h-9 w-auto max-w-48 rounded-full text-xs font-medium text-[#243d9a]" />
      <span className="hidden text-sm text-[#9aa8bb] md:inline">/</span><span className="hidden text-sm text-[#718096] md:inline">{currentPage}</span> */}
      <div className="ml-auto flex items-center gap-2">
        <InvitationInbox onAccepted={() => void loadWorkspaces()} />
        <Link to="/billing" aria-label={`Loại tài khoản hiện tại: ${billingAccount?.planName ?? 'đang tải'}`} title={billingError || 'Xem gói dịch vụ'} className="inline-flex items-center gap-1.5 rounded-full border border-[#dce5f5] bg-[#f7f9ff] px-2.5 py-1.5 text-xs font-medium text-[#243d9a] hover:bg-[#eef3ff]">
          <CreditCard className="size-3.5" />{billingAccount?.planName ?? (billingError ? 'Lỗi gói' : 'Đang tải gói')}
        </Link>
        <div ref={profileMenuRef} className="relative">
          <Button type="button" variant="ghost" aria-haspopup="menu" aria-expanded={profileMenuOpen} aria-label="Mở menu người dùng" onClick={() => setProfileMenuOpen(open => !open)} className="h-10 gap-2 px-2 text-[#52627c]">
            <UserAvatar fullName={session.user.fullName} avatarUrl={session.user.avatarUrl} />
            <span className="hidden max-w-36 truncate text-sm font-semibold sm:inline">{session.user.fullName}</span>
            <ChevronDown className="size-4" />
          </Button>
          {profileMenuOpen && <div role="menu" aria-label="Menu người dùng" className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-[#e1e8f2] bg-white py-1 shadow-lg">
            <div className="border-b border-[#edf1f7] px-4 py-3"><p className="truncate text-sm font-semibold text-[#17264a]">{session.user.fullName}</p><p className="mt-0.5 text-xs text-[#8998ae]">Tài khoản CloudCRM</p></div>
            <Link to="/dashboard/profile" role="menuitem" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-2 px-4 py-3 text-sm text-[#42536e] hover:bg-[#f4f6fb]">
              <UserRound className="size-4" /> Hồ sơ và bảo mật
            </Link>
            <button type="button" role="menuitem" onClick={onLogout} className="flex w-full items-center gap-2 px-4 py-3 text-sm text-[#ff0505] hover:bg-[#f4f6fb]">
              <LogOut className="size-4" /> Đăng xuất
            </button>
          </div>}
        </div>
        <Button variant="ghost" size="icon" aria-label="Đăng xuất" onClick={onLogout} className="text-[#718096] lg:hidden"><LogOut className="size-4" /></Button>
      </div>
    </header>
    <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6">
      <div className="mb-5"><OtpWarning isOtpConfigured={session.user.isOtpConfigured} /></div>
      {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => void loadWorkspaces()}>Thử lại</button></div>}
      {loading ? <p className="p-6 text-sm text-slate-500">Đang tải workspace...</p> : <Routes><Route index element={workspaceId ? <Overview workspaceId={workspaceId} userName={session.user.fullName} /> : null} /><Route path="profile" element={<ProfilePage onProfileUpdated={onProfileUpdated} />} /><Route path="reports" element={<Navigate to={`/dashboard${location.search}`} replace />} /><Route path=":section" element={workspaceId ? <RecordsPage key={`${workspaceId}:${location.pathname}`} workspaceId={workspaceId} userRole={currentWorkspaceRole} /> : null} /></Routes>}
    </main>
  </div>
}

function Overview({ workspaceId, userName }: { workspaceId: string; userName: string }) {
  const [stats, setStats] = useState<Statistics | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setStats(null); setError('')
    getStatistics(workspaceId).then(data => { if (active) setStats(data) }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Không thể tải báo cáo.') })
    return () => { active = false }
  }, [workspaceId])
  const metrics = [
    { key: 'contacts', label: 'Khách hàng', icon: UsersRound, to: '/dashboard/contacts' },
    { key: 'companies', label: 'Công ty', icon: Building2, to: '/dashboard/companies' },
    { key: 'opportunities', label: 'Cơ hội', icon: Target, to: '/dashboard/opportunities' },
    { key: 'tasks', label: 'Công việc', icon: CheckSquare, to: '/dashboard/tasks' },
    { key: 'events', label: 'Lịch hẹn', icon: CalendarDays, to: '/dashboard/calendar' },
  ] as const
  return <>
    <div className="mb-5"><p className="text-xs font-semibold tracking-[.15em] text-[#5268b0]">KHÔNG GIAN LÀM VIỆC</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#101c43]">Xin chào, {userName}</h1><p className="mt-1 text-sm text-[#8493aa]">Tổng quan hoạt động của bạn, tất cả ở một nơi.</p></div>
    <ReportsSection workspaceId={workspaceId} />
    {error ? <p role="alert" className="rounded-2xl bg-white p-6 text-sm text-red-700">{error}</p> : !stats ? <p className="rounded-2xl bg-white p-6 text-sm text-[#718096]">Đang tải báo cáo...</p> : <>
      <div className="grid gap-4 lg:grid-cols-[190px_minmax(0,1fr)_250px]">
        <section className="rounded-2xl bg-white p-5"><h2 className="text-sm font-semibold">Không gian</h2><p className="mt-1 text-xs text-[#9aa8bb]">Truy cập nhanh</p><div className="mt-5 space-y-1">{metrics.map(({ key, label, to }) => <Link key={key} to={to} className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-[#52627c] hover:bg-[#eff4ff] hover:text-[#243d9a]"><span>{label}</span><span className="text-xs text-[#9baac0]">{stats[key]}</span></Link>)}</div></section>
        <section className="rounded-2xl bg-white p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold tracking-widest text-[#7d8faa]">HOẠT ĐỘNG CRM</p><h2 className="mt-2 text-lg font-semibold">Tổng quan workspace</h2><p className="mt-1 text-sm text-[#8998ae]">Số liệu hiện tại từ không gian làm việc của bạn.</p></div><span className="rounded-full bg-[#edf3ff] px-3 py-1 text-xs font-medium text-[#243d9a]">Đang hoạt động</span></div><div className="mt-7 space-y-5">{metrics.map(({ key, label, icon: Icon, to }) => <Link key={key} to={to} className="group flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f1f5ff] text-[#5268b0]"><Icon className="size-4" /></span><span className="min-w-0 flex-1 border-b border-[#edf1f7] pb-3"><span className="block text-sm font-medium">{label}</span><span className="mt-1 block text-xs text-[#9aa8bb]">Xem danh sách</span></span><span className="font-semibold text-[#243d9a]">{stats[key]}</span><ArrowUpRight className="size-4 text-[#bcc7d7] group-hover:text-[#243d9a]" /></Link>)}</div></section>
        <section className="rounded-2xl bg-white p-5"><h2 className="text-sm font-semibold">Bắt đầu từ đây</h2><p className="mt-2 text-xs leading-5 text-[#8998ae]">Tập trung thông tin và theo dõi các cơ hội của bạn.</p><div className="mt-5 space-y-3"><Link to="/dashboard/contacts" className="block rounded-xl border border-[#e8edf5] p-4 hover:border-[#c5d5f3]"><UsersRound className="size-4 text-[#5268b0]" /><p className="mt-3 text-sm font-semibold">Khách hàng</p><p className="mt-1 text-xs text-[#8998ae]">Quản lý liên hệ</p></Link><Link to="/dashboard/pipelines" className="block rounded-xl border border-[#e8edf5] p-4 hover:border-[#c5d5f3]"><GitBranch className="size-4 text-[#5268b0]" /><p className="mt-3 text-sm font-semibold">Lộ trình bán hàng</p><p className="mt-1 text-xs text-[#8998ae]">Theo dõi từng giai đoạn</p></Link></div></section>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">{metrics.map(({ key, label, icon: Icon }) => <div key={key} className="flex items-center gap-3 rounded-2xl bg-white p-4"><span className="grid size-10 place-items-center rounded-xl bg-[#eef4ff] text-[#5268b0]"><Icon className="size-4" /></span><div><p className="text-xs text-[#8998ae]">{label}</p><p className="mt-0.5 text-lg font-semibold">{stats[key]}</p></div></div>)}</div>
    </>}
  </>
}

export default WorkspacePage
