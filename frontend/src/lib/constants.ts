export const CATEGORIES = [
  { key: 'road_damage', label: 'Road potholes & damage', color: '#f59e0b', icon: 'road' },
  { key: 'garbage', label: 'Garbage accumulation', color: '#10b981', icon: 'trash' },
  { key: 'water_leak', label: 'Water leakage', color: '#38bdf8', icon: 'droplet' },
  { key: 'drainage', label: 'Drainage & sewage', color: '#8b5cf6', icon: 'waves' },
  { key: 'streetlight', label: 'Broken streetlights', color: '#eab308', icon: 'lightbulb' },
  { key: 'traffic', label: 'Traffic congestion', color: '#ef4444', icon: 'car' },
  { key: 'public_infrastructure', label: 'Damaged public infrastructure', color: '#6366f1', icon: 'building' },
  { key: 'other', label: 'Other civic problem', color: '#94a3b8', icon: 'circle' },
] as const;

export const STATUSES = [
  { key: 'submitted', label: 'Submitted', color: '#64748b' },
  { key: 'under_review', label: 'Under Review', color: '#0ea5e9' },
  { key: 'verified', label: 'Verified', color: '#8b5cf6' },
  { key: 'in_progress', label: 'In Progress', color: '#f59e0b' },
  { key: 'resolved', label: 'Resolved', color: '#10b981' },
  { key: 'rejected', label: 'Rejected', color: '#ef4444' },
] as const;

export function categoryLabel(key: string): string {
  return CATEGORIES.find((item) => item.key === key)?.label ?? key.replaceAll('_', ' ');
}

export function categoryColor(key: string): string {
  return CATEGORIES.find((item) => item.key === key)?.color ?? '#94a3b8';
}

export function statusLabel(key: string): string {
  return STATUSES.find((item) => item.key === key)?.label ?? key.replaceAll('_', ' ');
}

export function statusColor(key: string): string {
  return STATUSES.find((item) => item.key === key)?.color ?? '#64748b';
}
