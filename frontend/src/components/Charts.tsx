'use client';

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CountPoint, TimePoint } from '@/lib/types';
import { categoryColor } from '@/lib/constants';

const tooltipStyle = {
  borderRadius: 12,
  border: '1px solid #e2e8f0',
  boxShadow: '0 12px 30px -12px rgba(10,31,60,0.3)',
  fontSize: 12,
};

export function CategoryBarChart({ data, height = 280 }: { data: CountPoint[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8eef5" />
        <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} interval={0} angle={-18} textAnchor="end" height={58} />
        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f1f5f9' }} />
        <Bar dataKey="count" name="Reports" radius={[6, 6, 0, 0]}>
          {data.map((item) => (
            <Cell key={item.key} fill={categoryColor(item.key)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StatusPieChart({ data, height = 260 }: { data: CountPoint[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="count" nameKey="label" innerRadius={55} outerRadius={90} paddingAngle={3}>
          {data.map((item) => (
            <Cell key={item.key} fill={item.key === 'resolved' ? '#10b981' : item.key === 'rejected' ? '#ef4444' : item.key === 'in_progress' ? '#f59e0b' : item.key === 'verified' ? '#8b5cf6' : item.key === 'under_review' ? '#0ea5e9' : '#64748b'} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function MonthlyTrendChart({ actual, forecast, height = 300 }: { actual: TimePoint[]; forecast: TimePoint[]; height?: number }) {
  const data = [...actual, ...forecast].map((item) => ({
    ...item,
    label: item.period,
    actualValue: item.predicted ? null : item.count,
    forecastValue: item.predicted ? item.count : null,
  }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0891b2" stopOpacity={0.32} />
            <stop offset="100%" stopColor="#0891b2" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="forecastFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8eef5" />
        <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} interval="preserveStartEnd" />
        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {actual.length > 0 && <ReferenceLine x={actual[actual.length - 1].period} stroke="#94a3b8" strokeDasharray="4 4" />}
        <Area type="monotone" dataKey="actualValue" name="Actual reports" stroke="#0891b2" strokeWidth={2.5} fill="url(#actualFill)" connectNulls />
        <Area type="monotone" dataKey="forecastValue" name="Forecast (estimate)" stroke="#f59e0b" strokeWidth={2.5} strokeDasharray="6 4" fill="url(#forecastFill)" connectNulls />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function DistrictBarChart({ data, height = 280 }: { data: CountPoint[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 24, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e8eef5" />
        <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
        <YAxis type="category" dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} width={90} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f1f5f9' }} />
        <Bar dataKey="count" name="Reports" fill="#173c63" radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PredictionChart({ forecast, height = 220 }: { forecast: TimePoint[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={forecast} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8eef5" />
        <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} />
        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} reports (forecast)`, 'Estimate']} />
        <Bar dataKey="count" fill="#f59e0b" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MiniLineChart({ data, height = 120 }: { data: TimePoint[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="miniFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="period" hide />
        <YAxis hide />
        <Tooltip contentStyle={tooltipStyle} />
        <Area type="monotone" dataKey="count" stroke="#0891b2" strokeWidth={2} fill="url(#miniFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
