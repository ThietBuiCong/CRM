import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import type { WorkspaceReport } from '@/types/crm'

const chartConfig = {
  count: { label: 'Số lượng', color: '#5268b0' },
} satisfies ChartConfig

const number = new Intl.NumberFormat('vi-VN')

function SummaryChart({ title, description, data, emptyMessage }: {
  title: string
  description: string
  data: { label: string; count: number }[]
  emptyMessage: string
}) {
  const hasData = data.some(item => item.count > 0)

  return <section className="min-w-0 rounded-2xl border border-[#e7edf7] bg-white p-5 sm:p-6">
    <h3 className="font-semibold text-[#1e2d58]">{title}</h3>
    <p className="mt-1 text-xs leading-5 text-[#8998ae]">{description}</p>
    {hasData ? <>
      <ChartContainer config={chartConfig} className="mt-4 h-48 w-full aspect-auto">
        <BarChart accessibilityLayer data={data} layout="vertical" margin={{ left: 0, right: 40 }}>
          <CartesianGrid horizontal={false} strokeDasharray="3 3" />
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
          <YAxis dataKey="label" type="category" width={95} tickLine={false} axisLine={false} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
          <Bar dataKey="count" fill="var(--color-count)" radius={[0, 5, 5, 0]} maxBarSize={28}>
            <LabelList dataKey="count" position="right" fill="#243d9a" fontSize={12} formatter={(value: unknown) => typeof value === 'number' ? number.format(value) : ''} />
          </Bar>
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">{data.map(item => <li key={item.label}>{item.label}: {number.format(item.count)}</li>)}</ul>
    </> : <p className="mt-4 flex h-48 items-center justify-center rounded-xl bg-[#f7f9fe] px-4 text-center text-sm text-[#8491a5]">{emptyMessage}</p>}
  </section>
}

export default function ReportCharts({ report }: { report: WorkspaceReport }) {
  return <div className="mt-4 grid gap-4 lg:grid-cols-2">
    <SummaryChart
      title="Cơ hội theo trạng thái"
      description="Số lượng cơ hội hiện tại trong workspace."
      data={[
        { label: 'Đang mở', count: report.opportunities.open },
        { label: 'Thành công', count: report.opportunities.won },
        { label: 'Thất bại', count: report.opportunities.lost },
      ]}
      emptyMessage="Chưa có cơ hội ở các trạng thái này."
    />
    <SummaryChart
      title="Tình hình công việc"
      description="Các chỉ số có thể trùng nhau; không cộng các cột thành tổng."
      data={[
        { label: 'Hoàn thành', count: report.tasks.completed },
        { label: 'Quá hạn', count: report.tasks.overdue },
        { label: 'Chưa giao', count: report.tasks.unassigned },
      ]}
      emptyMessage="Chưa có công việc hoàn thành, quá hạn hoặc chưa giao."
    />
  </div>
}
