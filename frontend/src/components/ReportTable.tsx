'use client';

import { ChevronRight } from 'lucide-react';
import { DemoBadge, StatusBadge } from './Badge';
import { EmptyState } from './StateViews';
import { categoryColor, categoryLabel } from '@/lib/constants';
import type { ReportSummary } from '@/lib/types';
import { formatDate } from '@/lib/utils';

interface ReportTableProps {
  reports: ReportSummary[];
  onSelect: (id: string) => void;
  title?: string;
}

export function ReportTable({ reports, onSelect, title = 'Reports' }: ReportTableProps) {
  if (reports.length === 0) {
    return <EmptyState title={`No ${title.toLowerCase()} yet`} description="Reports will appear here once they are submitted." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <th className="py-3 pr-4 font-semibold">Reference</th>
            <th className="py-3 pr-4 font-semibold">Issue</th>
            <th className="py-3 pr-4 font-semibold">Category</th>
            <th className="py-3 pr-4 font-semibold">Status</th>
            <th className="py-3 pr-4 font-semibold">Area</th>
            <th className="py-3 pr-4 font-semibold">Submitted</th>
            <th className="py-3 text-right font-semibold">Details</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((report) => (
            <tr key={report.id} className="border-b border-slate-100 transition hover:bg-slate-50/70">
              <td className="py-3 pr-4 font-mono text-xs font-semibold text-cyan-700">{report.reference}</td>
              <td className="max-w-[240px] py-3 pr-4">
                <button onClick={() => onSelect(report.id)} className="block max-w-full truncate text-left font-semibold text-navy-900 hover:text-cyan-600">
                  {report.title}
                </button>
                {report.is_demo_data && <span className="mt-1 block"><DemoBadge /></span>}
              </td>
              <td className="py-3 pr-4">
                <span className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: categoryColor(report.category) }} />
                  {categoryLabel(report.category)}
                </span>
              </td>
              <td className="py-3 pr-4"><StatusBadge status={report.status} small /></td>
              <td className="py-3 pr-4 text-xs text-slate-500">{report.district ?? '—'}</td>
              <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(report.created_at)}</td>
              <td className="py-3 text-right">
                <button onClick={() => onSelect(report.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-cyan-50 hover:text-cyan-600" aria-label={`Open ${report.reference}`}>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
