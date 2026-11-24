import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';

export interface MonthlyAnalyticsPoint {
  monthKey: string;
  label: string;
  cakesAndJoint: number;
  baked: number;
  totalRevenue: number;
  orderVolume: number;
  completedVolume: number;
}

export interface OrderStatusDistributionPoint {
  name: 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';
  count: number;
  totalValue: number;
  color: string;
}

interface OrderStatusDistributionChartProps {
  data: OrderStatusDistributionPoint[];
  totalOrders: number;
  compact?: boolean;
}

export const OrderStatusDistributionChart: React.FC<OrderStatusDistributionChartProps> = ({
  data,
  totalOrders,
  compact = false
}) => {
  const nonZeroData = data.filter((d) => d.count > 0);

  return (
    <div className="p-5 sm:p-6 rounded-2xl border border-[#D8C4AC] bg-white space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <strong className="text-sm font-serif text-[#2D161A] block">
            Order Status Distribution (Pending · In Progress · Completed · Cancelled)
          </strong>
          <span className="text-[11px] text-[#735659]">
            High-level fulfillment breakdown across all {totalOrders} studio order(s)
          </span>
        </div>
        <span className="font-mono text-[11px] font-semibold text-[#4D0E13] bg-[#F6EFEA] border border-[#C8A49F] px-2.5 py-1 rounded-lg">
          Live Status Mix
        </span>
      </div>

      {/* Summary KPI Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        {data.map((bucket) => {
          const pct = totalOrders > 0 ? Math.round((bucket.count / totalOrders) * 100) : 0;
          return (
            <div
              key={bucket.name}
              className="p-3 rounded-xl bg-[#EEE4DA]/55 border border-[#D8C4AC] flex items-center justify-between gap-2"
            >
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2D161A]">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: bucket.color }}
                  />
                  {bucket.name}
                </span>
                <span className="block text-[10px] font-mono text-[#735659] mt-0.5 tabular-nums">
                  ₦{bucket.totalValue.toLocaleString()}
                </span>
              </div>
              <div className="text-right">
                <strong className="font-serif text-lg font-bold text-[#2D161A] tabular-nums block leading-none">
                  {bucket.count}
                </strong>
                <span className="text-[10px] font-mono text-[#4D0E13]">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>

      {totalOrders === 0 ? (
        <p className="text-xs text-[#735659] italic py-6 text-center">
          No orders recorded yet. Status distribution charts will populate automatically as orders arrive.
        </p>
      ) : (
        <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-2' : 'lg:grid-cols-2'} gap-5 pt-1`}>
          {/* Donut Chart */}
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {nonZeroData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#C8A49F',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#2D161A'
                  }}
                  formatter={(value, name) => [`${Number(value || 0)} order(s)`, String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Bar Chart Comparison Across All 4 Status Categories */}
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D8C4AC" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#52393B' }}
                  axisLine={{ stroke: '#D8C4AC' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#735659' }}
                  axisLine={false}
                  tickLine={false}
                  width={34}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#C8A49F',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#2D161A'
                  }}
                  formatter={(value) => [`${Number(value || 0)} order(s)`, 'Orders']}
                />
                <Bar dataKey="count" name="Orders" radius={[8, 8, 0, 0]} maxBarSize={48}>
                  {data.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};

interface AdminAnalyticsChartsProps {
  monthlyData: MonthlyAnalyticsPoint[];
  statusDistribution: OrderStatusDistributionPoint[];
  totalOrders: number;
  cakesSharePct: number;
  bakedSharePct: number;
}

const formatNairaAxis = (value: number): string => {
  if (value >= 1_000_000) return `₦${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₦${Math.round(value / 1_000)}k`;
  return `₦${value}`;
};

export const AdminAnalyticsCharts: React.FC<AdminAnalyticsChartsProps> = ({
  monthlyData,
  statusDistribution,
  totalOrders,
  cakesSharePct,
  bakedSharePct
}) => {
  return (
    <div className="space-y-6">
      <OrderStatusDistributionChart data={statusDistribution} totalOrders={totalOrders} />

      {monthlyData.length === 0 ? (
        <div className="p-6 rounded-2xl border border-[#D8C4AC] bg-white text-center space-y-2">
          <strong className="text-sm font-serif text-[#2D161A] block">
            Monthly Sales Revenue &amp; Order Volume Trends
          </strong>
          <p className="text-xs text-[#735659] italic py-6">
            No orders recorded yet. Monthly revenue and order volume charts will populate automatically as orders are placed.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Chart 1: Monthly Sales Revenue (Stacked Category Bars + Total Trendline) */}
          <div className="p-5 sm:p-6 rounded-2xl border border-[#D8C4AC] bg-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <strong className="text-sm font-serif text-[#2D161A] block">
                  Monthly Sales Revenue Breakdown
                </strong>
                <span className="text-[11px] text-[#735659]">
                  Custom &amp; Joint ({cakesSharePct}%) vs Baked Goods ({bakedSharePct}%)
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#4D0E13] bg-[#F6EFEA] border border-[#C8A49F] px-2.5 py-1 rounded-lg">
                NGN Revenue
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlyData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D8C4AC" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#735659' }}
                    axisLine={{ stroke: '#D8C4AC' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatNairaAxis}
                    tick={{ fontSize: 11, fill: '#735659' }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#C8A49F',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#2D161A'
                    }}
                    formatter={(value, name) => [
                      `₦${Number(value || 0).toLocaleString()}`,
                      String(name)
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Bar
                    dataKey="cakesAndJoint"
                    name="Custom & Joint Cakes"
                    stackId="rev"
                    fill="#4D0E13"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={44}
                  />
                  <Bar
                    dataKey="baked"
                    name="Baked Goods"
                    stackId="rev"
                    fill="#C8A49F"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                  <Line
                    type="monotone"
                    dataKey="totalRevenue"
                    name="Total Revenue"
                    stroke="#2D161A"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#2D161A' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Monthly Order Volume & Completed Fulfillment Trend */}
          <div className="p-5 sm:p-6 rounded-2xl border border-[#D8C4AC] bg-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <strong className="text-sm font-serif text-[#2D161A] block">
                  Monthly Order Volume Trend
                </strong>
                <span className="text-[11px] text-[#735659]">
                  Total orders received vs completed orders per month
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#4D0E13] bg-[#EEE4DA]/60 border border-[#D8C4AC] px-2.5 py-1 rounded-lg">
                Order Count
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="mimaOrderVolGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4D0E13" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#4D0E13" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="mimaCompletedVolGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D8C4AC" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#735659' }}
                    axisLine={{ stroke: '#D8C4AC' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#735659' }}
                    axisLine={false}
                    tickLine={false}
                    width={38}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#C8A49F',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#2D161A'
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Area
                    type="monotone"
                    dataKey="orderVolume"
                    name="Total Orders"
                    stroke="#4D0E13"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#mimaOrderVolGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="completedVolume"
                    name="Completed Orders"
                    stroke="#059669"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#mimaCompletedVolGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
