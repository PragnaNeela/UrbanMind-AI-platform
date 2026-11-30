'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle, ArrowRight, BarChart3, BrainCircuit, CheckCircle2, MapPinned,
  Radar, RefreshCw, TrendingUp, Users,
} from 'lucide-react';
import {
  CategoryBarChart, DistrictBarChart, MonthlyTrendChart, PredictionChart, StatusPieChart,
} from '@/components/Charts';
import { CityMap } from '@/components/CityMap';
import { DemoBadge } from '@/components/Badge';
import { ErrorState, LoadingState } from '@/components/StateViews';
import { StatCard } from '@/components/StatCard';
import { apiFetch } from '@/lib/api';
import { categoryLabel } from '@/lib/constants';
import type { AnalyticsResponse, MapConfig, MapResponse } from '@/lib/types';
import { formatDate, formatDateTime, formatNumber } from '@/lib/utils';

const DEFAULT_CONFIG: MapConfig = {
  categories: [], statuses: [], tile_url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© OpenStreetMap contributors', default_center: [77.209, 28.6139], default_zoom: 11,
};

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [mapData, setMapData] = useState<MapResponse | null>(null);
  const [config, setConfig] = useState<MapConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [analytics, markers, mapConfig] = await Promise.all([
        apiFetch<AnalyticsResponse>('/api/v1/analytics/dashboard'),
        apiFetch<MapResponse>('/api/v1/map/reports?limit=250').catch(() => null),
        apiFetch<MapConfig>('/api/v1/map/config').catch(() => DEFAULT_CONFIG),
      ]);
      setData(analytics);
      setMapData(markers);
      setConfig(mapConfig);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <>
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">Predictive analytics</p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-navy-900">City intelligence dashboard</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">
                Aggregates are computed from database records. Forecasts and risk scores are estimates with confidence values — not confirmed future events.
              </p>
            </div>
            <button onClick={() => void load()} className="btn-outline"><RefreshCw className="h-4 w-4" /> Refresh data</button>
          </div>
        </div>
      </div>

      <div className="container-page py-8">
        {loading ? (
          <LoadingState label="Computing analytics from live database records…" />
        ) : error || !data ? (
          <ErrorState message={error ?? 'Analytics unavailable'} onRetry={() => void load()} />
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {formatNumber(data.summary.demo_data_count)} of {formatNumber(data.summary.total_reports)} records are labelled synthetic demonstration data.
                Forecasts rely on historical patterns and should not be read as verified city statistics.
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Total reports" value={formatNumber(data.summary.total_reports)} icon={BarChart3} hint={`${formatNumber(data.summary.real_data_count)} real records`} />
              <StatCard label="Resolved" value={formatNumber(data.summary.resolved)} icon={CheckCircle2} tone="green" />
              <StatCard label="Avg. resolution" value={data.summary.avg_resolution_hours === null ? '—' : `${Math.round(data.summary.avg_resolution_hours)}h`} icon={TrendingUp} tone="violet" />
              <StatCard label="Recurring groups" value={formatNumber(data.summary.duplicate_groups)} icon={Radar} tone="amber" hint="Similarity review hints" />
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.4fr_0.6fr]">
              <div className="card p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-navy-900">Reports by category</h2>
                    <p className="mt-1 text-xs text-slate-500">Confirmed submitted records.</p>
                  </div>
                  <BarChart3 className="h-5 w-5 text-cyan-600" />
                </div>
                <div className="mt-4"><CategoryBarChart data={data.by_category} /></div>
              </div>
              <div className="card p-6">
                <h2 className="font-bold text-navy-900">Status distribution</h2>
                <p className="mt-1 text-xs text-slate-500">Current workflow state.</p>
                <div className="mt-3"><StatusPieChart data={data.by_status} /></div>
              </div>
            </div>

            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-navy-900">Monthly trend and forecast</h2>
                  <p className="mt-1 text-xs text-slate-500">Solid line = observed reports. Dashed line = statistical estimate with confidence.</p>
                </div>
                <span className="badge bg-amber-50 text-amber-700">Forecast is not confirmed data</span>
              </div>
              <div className="mt-4"><MonthlyTrendChart actual={data.monthly} forecast={data.forecasts} height={340} /></div>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {data.forecasts.slice(0, 3).map((point) => (
                  <div key={point.period} className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                    <p className="text-xs font-semibold text-amber-800">{point.period} estimate</p>
                    <p className="mt-1 text-2xl font-extrabold text-navy-900">{formatNumber(point.count)}</p>
                    <p className="text-[11px] text-slate-500">Confidence {point.confidence === null || point.confidence === undefined ? 'n/a' : `${Math.round(point.confidence * 100)}%`}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="card p-6">
                <h2 className="font-bold text-navy-900">Reports by district</h2>
                <p className="mt-1 text-xs text-slate-500">Area attention based on submitted reports.</p>
                <div className="mt-4"><DistrictBarChart data={data.by_district} /></div>
              </div>
              <div className="card p-6">
                <h2 className="font-bold text-navy-900">Short-term demand estimate</h2>
                <p className="mt-1 text-xs text-slate-500">Trend-based forecast horizon.</p>
                <div className="mt-4"><PredictionChart forecast={data.forecasts} height={280} /></div>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
              <div className="card p-6">
                <h2 className="flex items-center gap-2 font-bold text-navy-900"><MapPinned className="h-4 w-4 text-cyan-600" /> Geographic hotspots</h2>
                <p className="mt-1 text-xs text-slate-500">Clusters of nearby reports; every marker is privacy-sanitised.</p>
                {mapData ? (
                  <div className="mt-4"><CityMap data={mapData} config={config} height={300} /></div>
                ) : <div className="mt-4"><LoadingState label="Loading map clusters…" /></div>}
                <div className="mt-3 space-y-2">
                  {data.hotspots.slice(0, 5).map((hotspot, index) => (
                    <div key={index} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-semibold text-navy-900">{hotspot.district ?? 'Unspecified area'}</span>
                      <span className="text-slate-500">{hotspot.count} reports · {Object.keys(hotspot.categories).map(categoryLabel).slice(0, 2).join(', ')}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-5">
                <div className="card p-6">
                  <h2 className="flex items-center gap-2 font-bold text-navy-900"><Radar className="h-4 w-4 text-cyan-600" /> Recurring issue groups</h2>
                  <p className="mt-1 text-xs text-slate-500">Text similarity plus geographic distance. Nothing is deleted automatically.</p>
                  <div className="mt-4 space-y-2">
                    {data.duplicate_groups.length === 0 ? (
                      <p className="text-sm text-slate-500">No recurring groups detected yet.</p>
                    ) : data.duplicate_groups.slice(0, 6).map((group, index) => (
                      <div key={index} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-navy-900">{group.count} similar reports</p>
                          <span className="badge bg-white text-violet-700">{Math.round(group.score * 100)}% match</span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">{group.reason}</p>
                        <p className="mt-1 font-mono text-[10px] text-slate-400">{group.references.slice(0, 4).join(' · ')}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card p-6">
                  <h2 className="flex items-center gap-2 font-bold text-navy-900"><BrainCircuit className="h-4 w-4 text-cyan-600" /> Area attention estimates</h2>
                  <p className="mt-1 text-xs text-slate-500">Model outputs with training size and confidence.</p>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-2">Scope</th><th>Area</th><th>Estimate</th><th>Confidence</th></tr></thead>
                      <tbody>
                        {data.predictions.length === 0 ? (
                          <tr><td colSpan={4} className="py-4 text-center text-slate-500">No predictions generated yet.</td></tr>
                        ) : data.predictions.slice(0, 8).map((prediction, index) => (
                          <tr key={index} className="border-b border-slate-100">
                            <td className="py-2 font-semibold text-navy-900">{prediction.scope}</td>
                            <td>{prediction.key}</td>
                            <td>{formatNumber(prediction.predicted_count)}</td>
                            <td>{prediction.confidence === null || prediction.confidence === undefined ? '—' : `${Math.round(prediction.confidence * 100)}%`}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            <div className="card p-6">
              <h2 className="font-bold text-navy-900">Methodology and limitations</h2>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {data.caveats.map((caveat, index) => (
                  <div key={index} className="flex gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /> {caveat}
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-slate-500">Generated {formatDateTime(data.generated_at)} from database records.</p>
              <Link href="/about#ai" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-cyan-600 hover:text-cyan-500">Read the full AI methodology <ArrowRight className="h-4 w-4" /></Link>
            </div>

            <div className="rounded-2xl bg-navy-900 p-6 text-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 text-lg font-bold"><Users className="h-5 w-5 text-cyan-300" /> Help improve the data</p>
                  <p className="mt-1 text-sm text-slate-300">Each verified citizen report makes patterns and estimates more reliable. Last public snapshot: {formatDate(data.generated_at)}.</p>
                </div>
                <Link href="/report" className="btn-primary">Submit a report <ArrowRight className="h-4 w-4" /></Link>
              </div>
              {data.summary.demo_data_count > 0 && <div className="mt-3"><DemoBadge /></div>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
