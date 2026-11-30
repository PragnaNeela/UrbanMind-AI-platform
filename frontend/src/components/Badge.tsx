import { statusColor, statusLabel } from '@/lib/constants';

export function StatusBadge({ status, small = false }: { status: string; small?: boolean }) {
  const color = statusColor(status);
  return (
    <span
      className={`badge ${small ? '!px-2 !py-0.5 !text-[10px]' : ''}`}
      style={{ backgroundColor: `${color}1a`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {statusLabel(status)}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span className="badge border border-amber-300 bg-amber-50 text-amber-700" title="Synthetic demonstration record">
      Demo data
    </span>
  );
}
