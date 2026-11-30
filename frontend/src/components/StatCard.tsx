import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: 'cyan' | 'navy' | 'green' | 'amber' | 'violet' | 'red';
  hint?: string;
}

const tones: Record<NonNullable<StatCardProps['tone']>, string> = {
  cyan: 'bg-cyan-50 text-cyan-600',
  navy: 'bg-navy-800/10 text-navy-800',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  violet: 'bg-violet-50 text-violet-600',
  red: 'bg-red-50 text-red-600',
};

export function StatCard({ label, value, icon: Icon, tone = 'cyan', hint }: StatCardProps) {
  return (
    <div className="card p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-glow">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-navy-900">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
        </div>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}
