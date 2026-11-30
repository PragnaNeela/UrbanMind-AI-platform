'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle, Bell, CheckCircle2, ClipboardList, KeyRound, LoaderCircle,
  MapPinned, PlusCircle, Save, Send, ShieldCheck, TrendingUp, User as UserIcon,
} from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ReportDetailModal } from '@/components/ReportDetailModal';
import { ReportTable } from '@/components/ReportTable';
import { CityMap } from '@/components/CityMap';
import { DemoBadge, StatusBadge } from '@/components/Badge';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { StatCard } from '@/components/StatCard';
import { apiFetch, endpoints } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { STATUSES } from '@/lib/constants';
import type {
  AppNotification, MapConfig, MapMarker, MapResponse, PaginatedReports, ReportOut, ReportSummary,
} from '@/lib/types';
import { relativeTime } from '@/lib/utils';

const DEFAULT_CONFIG: MapConfig = {
  categories: [], statuses: [], tile_url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© OpenStreetMap contributors', default_center: [77.209, 28.6139], default_zoom: 12,
};

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function CitizenDashboard() {
  const { user, refresh } = useAuth();
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [mapData, setMapData] = useState<MapResponse | null>(null);
  const [config, setConfig] = useState<MapConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [profile, setProfile] = useState({ full_name: '', phone: '' });
  const [password, setPassword] = useState({ current_password: '', new_password: '' });
  const [profileBusy, setProfileBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reportPage, notes, markers, mapConfig] = await Promise.all([
        apiFetch<PaginatedReports>('/api/v1/reports?page_size=100'),
        apiFetch<AppNotification[]>(endpoints.notifications).catch(() => []),
        apiFetch<MapResponse>('/api/v1/map/reports?limit=500').catch(() => null),
        apiFetch<MapConfig>(endpoints.mapConfig).catch(() => DEFAULT_CONFIG),
      ]);
      setReports(reportPage.items);
      setNotifications(notes);
      setMapData(markers);
      setConfig(mapConfig);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (user) setProfile({ full_name: user.full_name, phone: user.phone ?? '' });
  }, [user]);

  const stats = useMemo(() => ({
    total: reports.length,
    resolved: reports.filter((item) => item.status === 'resolved').length,
    active: reports.filter((item) => ['verified', 'in_progress'].includes(item.status)).length,
    pending: reports.filter((item) => ['submitted', 'under_review'].includes(item.status)).length,
  }), [reports]);

  const nearby = useMemo(() => {
    const own = new Set(reports.map((item) => item.id));
    const reference = reports[0] ? [reports[0].longitude, reports[0].latitude] as [number, number] : config.default_center;
    return (mapData?.markers ?? [])
      .filter((marker) => !own.has(marker.id))
      .map((marker) => ({ marker, km: distanceKm(reference[1], reference[0], marker.latitude, marker.longitude) }))
      .filter((item) => item.km <= 5)
      .sort((a, b) => a.km - b.km)
      .slice(0, 8);
  }, [mapData, reports, config.default_center]);

  const nearbyMap: MapResponse = useMemo(() => ({
    markers: nearby.map((item) => item.marker),
    clusters: [],
    total: nearby.length,
    demo_data_present: nearby.some((item) => item.marker.is_demo_data),
  }), [nearby]);

  const filteredReports = statusFilter ? reports.filter((item) => item.status === statusFilter) : reports;

  const handleUpdated = (updated: ReportOut) => {
    setReports((current) => current.map((item) => item.id === updated.id ? {
      ...item,
      title: updated.title,
      category: updated.category,
      status: updated.status,
      priority: updated.priority,
      district: updated.location.district ?? null,
      latitude: updated.location.latitude,
      longitude: updated.location.longitude,
    } : item));
  };

  const markRead = async (id: string) => {
    await apiFetch(`${endpoints.notifications}/${id}/read`, { method: 'PATCH' }).catch(() => undefined);
    setNotifications((current) => current.map((item) => item.id === id ? { ...item, is_read: true } : item));
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileBusy(true);
    setMessage(null);
    try {
      await apiFetch(endpoints.me, { method: 'PATCH', body: JSON.stringify(profile) });
      await refresh();
      setMessage({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Unable to update profile' });
    } finally {
      setProfileBusy(false);
    }
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordBusy(true);
    setMessage(null);
    try {
      await apiFetch(endpoints.changePassword, { method: 'POST', body: JSON.stringify(password) });
      setPassword({ current_password: '', new_password: '' });
      setMessage({ type: 'success', text: 'Password changed successfully.' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Unable to change password' });
    } finally {
      setPasswordBusy(false);
    }
  };

  return (
    <ProtectedRoute>
      <DashboardShell
        title={`Welcome back, ${user?.full_name.split(' ')[0] ?? 'citizen'}`}
        subtitle="Track your reports, review updates and see what is happening near you."
        actions={<Link href="/report" className="btn-primary"><PlusCircle className="h-4 w-4" /> New report</Link>}
      >
        {error ? <ErrorState message={error} onRetry={() => void load()} /> : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="My reports" value={stats.total} icon={ClipboardList} hint="All submitted records" />
              <StatCard label="Resolved" value={stats.resolved} icon={CheckCircle2} tone="green" />
              <StatCard label="Being acted on" value={stats.active} icon={TrendingUp} tone="violet" hint="Verified or in progress" />
              <StatCard label="Awaiting review" value={stats.pending} icon={Bell} tone="amber" />
            </div>

            <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_340px]">
              <div className="space-y-5">
                <section id="reports" className="card scroll-mt-24 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-navy-900">My reports</h2>
                      <p className="mt-1 text-xs text-slate-500">Statuses update automatically when city teams review your report.</p>
                    </div>
                    <select className="input !w-auto !py-2" aria-label="Filter my reports by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                      <option value="">All statuses</option>
                      {STATUSES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                    </select>
                  </div>
                  <div className="mt-4">
                    {loading ? <LoadingState label="Loading your reports…" /> : (
                      <ReportTable reports={filteredReports} onSelect={setSelectedId} title="reports" />
                    )}
                  </div>
                </section>

                <section className="card p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-navy-900">Nearby reported problems</h2>
                      <p className="mt-1 text-xs text-slate-500">Within 5 km of your most recent report. Public data only.</p>
                    </div>
                    <MapPinned className="h-5 w-5 text-cyan-600" />
                  </div>
                  {nearby.length === 0 ? (
                    <div className="mt-4"><EmptyState title="No nearby reports found" description="Submit your first report to see nearby issues." /></div>
                  ) : (
                    <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                      <CityMap data={nearbyMap} config={config} height={280} />
                      <div className="space-y-2">
                        {nearby.slice(0, 6).map(({ marker, km }) => (
                          <button key={marker.id} className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-left hover:border-cyan-200" onClick={() => setSelectedId(marker.id)}>
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-semibold text-navy-900">{marker.title}</span>
                              <span className="text-[10px] text-slate-500">{marker.reference} · {km.toFixed(1)} km away</span>
                            </span>
                            <StatusBadge status={marker.status} small />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {nearbyMap.demo_data_present && <div className="mt-3"><DemoBadge /></div>}
                </section>
              </div>

              <div className="space-y-5">
                <section id="updates" className="card scroll-mt-24 p-5">
                  <h2 className="text-sm font-bold text-navy-900">Recent updates</h2>
                  <div className="mt-3 space-y-3">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500">No notifications yet. You will be notified when your report is submitted, reviewed or resolved.</p>
                    ) : notifications.slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        onClick={() => { if (!item.is_read) void markRead(item.id); }}
                        className={`block w-full rounded-xl border p-3 text-left transition ${item.is_read ? 'border-slate-100 bg-white' : 'border-cyan-200 bg-cyan-50/60'}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-navy-900">{item.title}</p>
                          {!item.is_read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-cyan-500" />}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{item.message}</p>
                        <p className="mt-1 text-[10px] text-slate-400">{relativeTime(item.created_at)}</p>
                      </button>
                    ))}
                  </div>
                </section>

                <section id="profile" className="card scroll-mt-24 p-5">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><UserIcon className="h-4 w-4 text-cyan-600" /> Profile settings</h2>
                  {message && (
                    <p className={`mt-3 flex gap-2 rounded-lg p-2 text-xs ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                      {message.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />} {message.text}
                    </p>
                  )}
                  <form onSubmit={(event) => void saveProfile(event)} className="mt-3 space-y-3">
                    <div>
                      <label className="label !text-xs" htmlFor="profile-name">Full name</label>
                      <input id="profile-name" className="input !py-2" minLength={2} maxLength={120} required value={profile.full_name} onChange={(event) => setProfile((p) => ({ ...p, full_name: event.target.value }))} />
                    </div>
                    <div>
                      <label className="label !text-xs" htmlFor="profile-email">Email</label>
                      <input id="profile-email" className="input !py-2 bg-slate-50" value={user?.email ?? ''} disabled />
                    </div>
                    <div>
                      <label className="label !text-xs" htmlFor="profile-phone">Phone</label>
                      <input id="profile-phone" className="input !py-2" maxLength={40} value={profile.phone} onChange={(event) => setProfile((p) => ({ ...p, phone: event.target.value }))} placeholder="Optional" />
                    </div>
                    <button type="submit" className="btn-navy w-full !py-2 !text-xs" disabled={profileBusy}>
                      {profileBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save profile
                    </button>
                  </form>

                  <form onSubmit={(event) => void changePassword(event)} className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                    <p className="flex items-center gap-2 text-xs font-bold text-navy-900"><KeyRound className="h-4 w-4 text-cyan-600" /> Change password</p>
                    <input type="password" className="input !py-2" placeholder="Current password" required value={password.current_password} onChange={(event) => setPassword((p) => ({ ...p, current_password: event.target.value }))} />
                    <input type="password" className="input !py-2" placeholder="New password (8+ characters)" required minLength={8} value={password.new_password} onChange={(event) => setPassword((p) => ({ ...p, new_password: event.target.value }))} />
                    <button type="submit" className="btn-outline w-full !py-2 !text-xs" disabled={passwordBusy}>
                      {passwordBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />} Update password
                    </button>
                  </form>
                </section>

                <div className="rounded-2xl bg-navy-900 p-5 text-white">
                  <Send className="h-5 w-5 text-cyan-300" />
                  <p className="mt-2 text-sm font-bold">See something that needs attention?</p>
                  <p className="mt-1 text-xs text-slate-300">Your report takes less than two minutes and helps detect city-wide patterns.</p>
                  <Link href="/report" className="btn-primary mt-4 w-full !py-2 !text-xs">Submit a report</Link>
                </div>
              </div>
            </div>

            <ReportDetailModal reportId={selectedId} onClose={() => setSelectedId(null)} onUpdated={handleUpdated} />
          </>
        )}
      </DashboardShell>
    </ProtectedRoute>
  );
}

export default function DashboardPage() {
  return <CitizenDashboard />;
}
