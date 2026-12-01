import { useEffect, useState } from 'react'
import { BarChart3, CircleDollarSign, Clock3, RefreshCw, Target } from 'lucide-react'
import ReportCharts from '@/components/ReportCharts'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getWorkspaceReport } from '@/services/crm'
import type { WorkspaceReport } from '@/types/crm'

const number = new Intl.NumberFormat('vi-VN')
const percent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function ReportsSection({ workspaceId }: { workspaceId: string }) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{ workspaceId: string; revision: number; data: WorkspaceReport | null; error: string } | null>(null)
  const current = result?.workspaceId === workspaceId && result.revision === revision ? result : null

  useEffect(() => {
    let active = true
    getWorkspaceReport(workspaceId)
      .then(data => { if (active) setResult({ workspaceId, revision, data, error: '' }) })
      .catch(error => { if (active) setResult({ workspaceId, revision, data: null, error: error instanceof Error ? error.message : 'Không thể tải báo cáo.' }) })
    return () => { active = false }
  }, [workspaceId, revision])

  const report = current?.data
  const metrics = report ? [
    { label: 'Cơ hội thành công', value: number.format(report.opportunities.won), icon: Target },
    { label: 'Cơ hội thất bại', value: number.format(report.opportunities.lost), icon: BarChart3 },
    { label: 'Tỷ lệ chuyển đổi', value: report.opportunities.conversionRate === null ? 'Chưa có dữ liệu' : `${percent.format(report.opportunities.conversionRate)}%`, icon: BarChart3 },
    { label: 'Công việc quá hạn', value: number.format(report.tasks.overdue), icon: Clock3 },
  ] : []

  return <section aria-labelledby="overview-reports-heading" className="mb-5">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h2 id="overview-reports-heading" className="text-lg font-semibold text-[#101c43]">Thống kê bán hàng và công việc</h2><p className="mt-1 text-sm text-[#8998ae]">Theo dõi hoạt động trong workspace.</p></div>
      <Button variant="outline" disabled={!current} onClick={() => setRevision(value => value + 1)}><RefreshCw /> Làm mới</Button>
    </div>
    {!current ? <p role="status" className="mt-5 rounded-2xl bg-white p-6 text-sm text-[#718096]">Đang tải báo cáo...</p> : current.error ? <div role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{current.error} <button type="button" className="underline" onClick={() => setRevision(value => value + 1)}>Thử lại</button></div> : report && <>
      <p className="mt-5 text-xs text-[#718096]">Số liệu hiện tại, không lọc theo thời gian · Cập nhật: {new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(report.asOf))}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl border border-[#e7edf7] bg-white p-5"><div className="flex items-center justify-between gap-3"><p className="text-sm text-[#718096]">{label}</p><span className="grid size-9 place-items-center rounded-xl bg-[#eef3ff] text-[#5268b0]"><Icon className="size-4" /></span></div><p className="mt-3 text-2xl font-semibold text-[#101c43]">{value}</p></div>)}</div>
      <ReportCharts report={report} />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#e7edf7] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2"><CircleDollarSign className="size-5 text-[#5268b0]" /><h3 className="font-semibold text-[#1e2d58]">Bán hàng</h3></div>
          <dl className="mt-4 space-y-3 text-sm text-[#52627c]">
            <div className="flex justify-between gap-4"><dt>Tổng cơ hội / đang mở</dt><dd className="font-semibold text-[#253452]">{number.format(report.opportunities.total)} / {number.format(report.opportunities.open)}</dd></div>
            <div className="flex justify-between gap-4"><dt>Giá trị dự kiến cơ hội đang mở</dt><dd className="text-right font-semibold text-[#243d9a]">{number.format(report.opportunities.openExpectedValue)} đ</dd></div>
            <div className="flex justify-between gap-4"><dt>Giá trị dự kiến cơ hội thành công</dt><dd className="text-right font-semibold text-[#243d9a]">{number.format(report.opportunities.wonExpectedValue)} đ</dd></div>
          </dl>
          <p className="mt-5 rounded-xl bg-[#f5f8ff] p-3 text-xs leading-5 text-[#718096]">Tỷ lệ chuyển đổi = thành công / (thành công + thất bại). Giá trị dự kiến không phải doanh thu thực tế.</p>
        </section>
        <section className="rounded-2xl border border-[#e7edf7] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2"><Clock3 className="size-5 text-[#5268b0]" /><h3 className="font-semibold text-[#1e2d58]">Công việc</h3></div>
          <dl className="mt-4 space-y-3 text-sm text-[#52627c]">
            <div className="flex justify-between gap-4"><dt>Tổng công việc</dt><dd className="font-semibold text-[#253452]">{number.format(report.tasks.total)}</dd></div>
            <div className="flex justify-between gap-4"><dt>Đã hoàn thành</dt><dd className="font-semibold text-[#253452]">{number.format(report.tasks.completed)}</dd></div>
            <div className="flex justify-between gap-4"><dt>Quá hạn</dt><dd className="font-semibold text-[#253452]">{number.format(report.tasks.overdue)}</dd></div>
            <div className="flex justify-between gap-4"><dt>Chưa có người được giao</dt><dd className="font-semibold text-[#253452]">{number.format(report.tasks.unassigned)}</dd></div>
          </dl>
          <p className="mt-5 rounded-xl bg-[#f5f8ff] p-3 text-xs leading-5 text-[#718096]">Quá hạn là công việc cần làm hoặc đang thực hiện có hạn hoàn thành trước thời điểm báo cáo.</p>
        </section>
      </div>
      <section className="mt-4 rounded-2xl border border-[#e7edf7] bg-white p-5 sm:p-6">
        <h3 className="font-semibold text-[#1e2d58]">Công việc theo thành viên</h3>
        <p className="mt-1 text-xs leading-5 text-[#8998ae]">Dựa trên người được giao hiện tại. Công việc giao cho nhiều người được tính cho từng người; chỉ hiển thị thành viên hiện tại.</p>
        <div className="mt-4 overflow-x-auto"><Table className="min-w-[540px]"><TableHeader><TableRow><TableHead>Thành viên</TableHead><TableHead className="text-right">Được giao</TableHead><TableHead className="text-right">Hoàn thành</TableHead><TableHead className="text-right">Quá hạn</TableHead></TableRow></TableHeader><TableBody>{report.members.map(member => <TableRow key={member.userId}><TableCell className="font-medium text-[#253452]">{member.fullName}</TableCell><TableCell className="text-right">{number.format(member.assigned)}</TableCell><TableCell className="text-right">{number.format(member.completed)}</TableCell><TableCell className="text-right">{number.format(member.overdue)}</TableCell></TableRow>)}</TableBody></Table></div>
        {report.members.length === 0 && <p className="pt-4 text-sm text-[#8998ae]">Chưa có thành viên.</p>}
      </section>
    </>}
  </section>
}

export default ReportsSection
