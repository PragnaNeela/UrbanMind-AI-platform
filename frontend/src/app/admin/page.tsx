'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle, BarChart3, BrainCircuit, CheckCircle2, ClipboardList, Download,
  FileSpreadsheet, FileText, LoaderCircle, RefreshCw, ScrollText, ShieldCheck,
  Sparkles, TrendingUp, Users,
} from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ReportDetailModal } from '@/components/ReportDetailModal';
import { ReportTable } from '@/components/ReportTable';
import { CategoryBarChart, MonthlyTrendChart, StatusPieChart } from '@/components/Charts';
import { DemoBadge } from '@/components/Badge';
import { ErrorState, LoadingState } from '@/components/StateViews';
import { StatCard } from '@/components/StatCard';
import { apiFetch, apiUrl, endpoints } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { CATEGORIES, STATUSES, categoryLabel } from '@/lib/constants';
import type {
  AdminAction, AnalyticsResponse, PaginatedReports, ReportOut, User,
} from '@/lib/types';
import { formatDateTime, formatNumber, titleCase } from '@/lib/utils';

interface ModelStatus {
  image_mode: string;
  image_model: string;
  is_real_model: boolean;
  nlp_model: string;
}

interface Notice {
  type: 'success' | 'error';
  text: string;
}

function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [reports, setReports] = useState<PaginatedReports | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [actions, setActions] = useState<AdminAction[]>([]);
  const [modelStatus, setModelStatus] = useState<ModelStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const [busyUser, setBusyUser] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsData, reportData, userData, actionData, model] = await Promise.all([
        apiFetch<AnalyticsResponse>(endpoints.analytics),
        apiFetch<PaginatedReports>(`${endpoints.adminReports}?page_size=100`),
        apiFetch<User[]>(endpoints.adminUsers),
        apiFetch<AdminAction[]>(endpoints.adminActions),
        apiFetch<ModelStatus>(endpoints.modelStatus).catch(() => null),
      ]);
      setAnalytics(analyticsData);
      setReports(reportData);
      setUsers(userData);
      setActions(actionData);
      setModelStatus(model);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filteredReports = useMemo(() => {
    const items = reports?.items ?? [];
    return items.filter((report) => (
      (!statusFilter || report.status === statusFilter) && (!categoryFilter || report.category === categoryFilter)
    ));
  }, [reports, statusFilter, categoryFilter]);

  const handleUpdated = (updated: ReportOut) => {
    setReports((current) => current ? {
      ...current,
      items: current.items.map((item) => item.id === updated.id ? {
        ...item,
        title: updated.title,
        category: updated.category,
        status: updated.status,
        priority: updated.priority,
        district: updated.location.district ?? null,
        latitude: updated.location.latitude,
        longitude: updated.location.longitude,
      } : item),
    } : current);
    void load();
  };

  const regenerate = async () => {
    setRegenerating(true);
    setNotice(null);
    try {
      const result = await apiFetch<{ message: string; records: number }>(endpoints.predictionsGenerate, { method: 'POST' });
      setNotice({ type: 'success', text: `${result.message} Predictions are stored with confidence and training-sample metadata.` });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Unable to generate predictions' });
    } finally {
      setRegenerating(false);
    }
  };

  const patchUser = async (target: User, payload: { role?: string; is_active?: boolean }) => {
    setBusyUser(target.id);
    setNotice(null);
    try {
      const updated = await apiFetch<User>(`${endpoints.adminUsers}/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice({ type: 'success', text: `${updated.full_name} updated. The change is recorded in the audit log.` });
      void load();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Unable to update user' });
    } finally {
      setBusyUser(null);
    }
  };

  return (
    <ProtectedRoute adminOnly>
      <DashboardShell
        title="Authority command centre"
        subtitle="Review reports, verify AI suggestions, manage users and monitor city-wide patterns."
        actions={
          <>
            <a href={apiUrl(endpoints.exportCsv)} className="btn-outline !py-2 !text-xs"><FileSpreadsheet className="h-4 w-4" /> CSV</a>
            <a href={apiUrl(endpoints.exportPdf)} className="btn-outline !py-2 !text-xs"><FileText className="h-4 w-4" /> PDF</a>
            <button onClick={() => void regenerate()} className="btn-primary !py-2 !text-xs" disabled={regenerating}>
              {regenerating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Generate predictions
            </button>
          </>
        }
      >
        {notice && (
          <div className={`mb-5 flex items-start gap-2 rounded-xl border p-3 text-sm ${notice.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'}`}>
            {notice.type === 'success' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            {notice.text}
          </div>
        )}

        {error ? <ErrorState message={error} onRetry={() => void load()} /> : loading || !analytics || !reports ? (
          <LoadingState label="Loading authoritative dashboard data…" />
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Total reports" value={formatNumber(analytics.summary.total_reports)} icon={ClipboardList} hint={`${formatNumber(analytics.summary.real_data_count)} real records`} />
              <StatCard label="Awaiting review" value={formatNumber(analytics.summary.submitted + analytics.summary.under_review)} icon={ShieldCheck} tone="amber" />
              <StatCard label="Resolved" value={formatNumber(analytics.summary.resolved)} icon={CheckCircle2} tone="green" />
              <StatCard label="Recurring groups" value={formatNumber(analytics.summary.duplicate_groups)} icon={TrendingUp} tone="violet" />
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
              <div className="card p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-navy-900">Reports by category</h2>
                    <p className="mt-1 text-xs text-slate-500">Computed from the database, including labelled demo records.</p>
                  </div>
                  <BarChart3 className="h-5 w-5 text-cyan-600" />
                </div>
                <div className="mt-4"><CategoryBarChart data={analytics.by_category} height={260} /></div>
              </div>
              <div className="card p-6">
                <h2 className="font-bold text-navy-900">Status distribution</h2>
                <div className="mt-3"><StatusPieChart data={analytics.by_status} height={260} /></div>
              </div>
            </div>

            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-navy-900">Trend and forecast</h2>
                  <p className="mt-1 text-xs text-slate-500">Dashed values are estimates. Always verify before operational decisions.</p>
                </div>
                <span className="badge bg-amber-50 text-amber-700">Forecast · estimated</span>
              </div>
              <div className="mt-4"><MonthlyTrendChart actual={analytics.monthly} forecast={analytics.forecasts} height={300} /></div>
            </div>

            <section id="reports" className="card scroll-mt-24 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">Report review queue</h2>
                  <p className="mt-1 text-xs text-slate-500">Open a report to change status, correct AI predictions or record resolution notes.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select className="input !w-auto !py-2" aria-label="Filter reports by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                    <option value="">All statuses</option>
                    {STATUSES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                  </select>
                  <select className="input !w-auto !py-2" aria-label="Filter reports by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                    <option value="">All categories</option>
                    {CATEGORIES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                  </select>
                </div>
              </div>
              <div className="mt-4">
                <ReportTable reports={filteredReports} onSelect={setSelectedId} title="reports" />
              </div>
              <p className="mt-3 text-xs text-slate-400">Showing {filteredReports.length} of {formatNumber(reports.total)} stored reports.</p>
            </section>

            <div className="grid gap-5 lg:grid-cols-2">
              <section id="recurring" className="card scroll-mt-24 p-6">
                <h2 className="flex items-center gap-2 font-bold text-navy-900"><TrendingUp className="h-4 w-4 text-cyan-600" /> AI-detected recurring issues</h2>
                <p className="mt-1 text-xs text-slate-500">Similarity and distance hints for human review. Reports are never auto-deleted.</p>
                <div className="mt-4 space-y-2">
                  {analytics.duplicate_groups.length === 0 ? (
                    <p className="text-sm text-slate-500">No recurring groups detected yet.</p>
                  ) : analytics.duplicate_groups.slice(0, 8).map((group, index) => (
                    <div key={index} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-navy-900">{group.count} similar reports · {group.district ?? 'Area not set'}</p>
                        <span className="badge bg-white text-violet-700">{Math.round(group.score * 100)}% match</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">{group.reason}</p>
                      <p className="mt-1 font-mono text-[10px] text-slate-400">{group.references.slice(0, 5).join(' · ')}</p>
                      {group.is_demo_based && <div className="mt-2"><DemoBadge /></div>}
                    </div>
                  ))}
                </div>
              </section>

              <div className="card p-6">
                <h2 className="flex items-center gap-2 font-bold text-navy-900"><BrainCircuit className="h-4 w-4 text-cyan-600" /> Prediction results</h2>
                <p className="mt-1 text-xs text-slate-500">Persisted forecasts with model metadata and confidence.</p>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-2">Scope</th><th>Area</th><th>Estimate</th><th>Confidence</th><th>Samples</th></tr></thead>
                    <tbody>
                      {analytics.predictions.length === 0 ? (
                        <tr><td colSpan={5} className="py-4 text-center text-slate-500">No predictions stored yet. Use “Generate predictions”.</td></tr>
                      ) : analytics.predictions.slice(0, 10).map((prediction, index) => (
                        <tr key={index} className="border-b border-slate-100">
                          <td className="py-2 font-semibold text-navy-900">{titleCase(prediction.scope)}</td>
                          <td>{categoryLabel(prediction.key) === prediction.key ? prediction.key : categoryLabel(prediction.key)}</td>
                          <td>{formatNumber(Math.round(prediction.predicted_count))}</td>
                          <td>{prediction.confidence === null || prediction.confidence === undefined ? '—' : `${Math.round(prediction.confidence * 100)}%`}</td>
                          <td>{formatNumber(prediction.training_samples)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-bold text-navy-900">Model configuration</p>
                  {modelStatus ? (
                    <p className="mt-1 text-[11px] text-slate-600">
                      Image: <strong>{modelStatus.is_real_model ? 'real pretrained model' : 'clearly labelled demo mode'}</strong> ({modelStatus.image_mode}) · NLP: {modelStatus.nlp_model}
                    </p>
                  ) : <p className="mt-1 text-[11px] text-slate-500">Model status endpoint unavailable.</p>}
                </div>
              </div>
            </div>

            <section id="users" className="card scroll-mt-24 p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">User management</h2>
                  <p className="mt-1 text-xs text-slate-500">Role and activation changes are written to the audit log.</p>
                </div>
                <Users className="h-5 w-5 text-cyan-600" />
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Email</th><th className="py-2 pr-4">Role</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Joined</th><th className="py-2 text-right">Actions</th></tr></thead>
                  <tbody>
                    {users.map((item) => (
                      <tr key={item.id} className="border-b border-slate-100">
                        <td className="py-3 pr-4 font-semibold text-navy-900">{item.full_name}{item.id === currentUser?.id && <span className="ml-1 text-[10px] font-normal text-slate-400">(you)</span>}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600">{item.email}</td>
                        <td className="py-3 pr-4">
                          <select
                            className="input !w-auto !py-1 !text-xs"
                            value={item.role}
                            disabled={busyUser === item.id}
                            aria-label={`Role for ${item.full_name}`}
                            onChange={(event) => void patchUser(item, { role: event.target.value })}
                          >
                            <option value="citizen">Citizen</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="py-3 pr-4">
                          <span className={`badge ${item.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{item.is_active ? 'Active' : 'Disabled'}</span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-500">{formatDateTime(item.created_at)}</td>
                        <td className="py-3 text-right">
                          <button
                            className="btn-outline !px-2.5 !py-1 !text-[11px]"
                            disabled={busyUser === item.id || (item.id === currentUser?.id && item.is_active)}
                            onClick={() => void patchUser(item, { is_active: !item.is_active })}
                            title={item.id === currentUser?.id ? 'You cannot deactivate your own account' : undefined}
                          >
                            {busyUser === item.id ? <LoaderCircle className="h-3 w-3 animate-spin" /> : item.is_active ? 'Disable' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="audit" className="card scroll-mt-24 p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">Administrative audit log</h2>
                  <p className="mt-1 text-xs text-slate-500">Every status change, AI correction and user update is recorded.</p>
                </div>
                <ScrollText className="h-5 w-5 text-cyan-600" />
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-xs">
                  <thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-2 pr-4">When</th><th className="py-2 pr-4">Admin</th><th className="py-2 pr-4">Action</th><th className="py-2 pr-4">Details</th></tr></thead>
                  <tbody>
                    {actions.length === 0 ? (
                      <tr><td colSpan={4} className="py-5 text-center text-slate-500">No administrative actions recorded yet.</td></tr>
                    ) : actions.slice(0, 30).map((action) => (
                      <tr key={action.id} className="border-b border-slate-100">
                        <td className="py-2 pr-4 whitespace-nowrap text-slate-500">{formatDateTime(action.created_at)}</td>
                        <td className="py-2 pr-4 font-semibold text-navy-900">{action.admin_name ?? 'Unknown admin'}</td>
                        <td className="py-2 pr-4"><span className="badge bg-cyan-50 text-cyan-700">{titleCase(action.action)}</span></td>
                        <td className="max-w-[320px] truncate py-2 pr-4 font-mono text-[10px] text-slate-500">{JSON.stringify(action.details ?? {})}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-navy-900 p-5 text-white">
              <div>
                <p className="flex items-center gap-2 font-bold"><Download className="h-5 w-5 text-cyan-300" /> Export authoritative data</p>
                <p className="mt-1 text-xs text-slate-300">CSV includes report records and demo flags; PDF summarises database analytics and limitations.</p>
              </div>
              <div className="flex gap-2">
                <a href={apiUrl(endpoints.exportCsv)} className="btn bg-white text-navy-900 hover:bg-cyan-50"><FileSpreadsheet className="h-4 w-4" /> Download CSV</a>
                <a href={apiUrl(endpoints.exportPdf)} className="btn border border-white/30 text-white hover:bg-white/10"><FileText className="h-4 w-4" /> Download PDF</a>
              </div>
            </div>

            <p className="text-center text-xs text-slate-500">
              Need to submit a test report? <Link href="/report" className="font-semibold text-cyan-600 hover:underline">Use the citizen form</Link>.
            </p>
          </div>
        )}

        <ReportDetailModal reportId={selectedId} admin onClose={() => setSelectedId(null)} onUpdated={handleUpdated} />
      </DashboardShell>
    </ProtectedRoute>
  );
}

export default function AdminPage() {
  return <AdminDashboard />;
}
