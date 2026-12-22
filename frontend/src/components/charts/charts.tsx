import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactMoney, formatMoney } from "../../lib/format";
import type { MonthBucket } from "../../lib/analytics";

const axisStroke = "rgb(100 116 139 / 0.9)";
const gridStroke = "rgb(100 116 139 / 0.15)";

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number | string; name?: string; color?: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-white/10 dark:bg-slate-900">
      <p className="mb-1 font-semibold text-slate-500 dark:text-slate-400">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="font-medium tabular-nums text-slate-900 dark:text-slate-100">
          <span className="mr-1.5 inline-block size-2 rounded-full" style={{ backgroundColor: entry.color }} aria-hidden="true" />
          {entry.name}: {formatMoney(Number(entry.value ?? 0))}
        </p>
      ))}
    </div>
  );
}

export function CashflowChart({ data }: { data: MonthBucket[] }) {
  return (
    <div className="h-56 w-full" role="img" aria-label="Bar chart of monthly income and expenses">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4}>
          <CartesianGrid vertical={false} stroke={gridStroke} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: axisStroke, fontSize: 12 }} />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: axisStroke, fontSize: 12 }}
            width={56}
            tickFormatter={(value: number) => formatCompactMoney(value)}
          />
          <Tooltip cursor={{ fill: "rgb(100 116 139 / 0.08)" }} content={<ChartTooltip />} />
          <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BalanceChart({ data }: { data: Array<{ label: string; balance: number }> }) {
  return (
    <div className="h-48 w-full" role="img" aria-label="Area chart of balance over recent months">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={gridStroke} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: axisStroke, fontSize: 12 }} />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: axisStroke, fontSize: 12 }}
            width={56}
            tickFormatter={(value: number) => formatCompactMoney(value)}
            domain={["auto", "auto"]}
          />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="balance"
            name="Balance"
            stroke="#10b981"
            strokeWidth={2.5}
            fill="url(#balanceFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}