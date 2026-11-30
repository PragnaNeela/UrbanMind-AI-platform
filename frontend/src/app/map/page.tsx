'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays, ChevronRight, Filter, Layers3, MapPinned, Radar,
  RotateCcw, ShieldCheck, X,
} from 'lucide-react';
import { CityMap } from '@/components/CityMap';
import { DemoBadge, StatusBadge } from '@/components/Badge';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { StatCard } from '@/components/StatCard';
import { apiFetch } from '@/lib/api';
import { CATEGORIES, STATUSES, categoryColor, categoryLabel } from '@/lib/constants';
import type { MapConfig, MapMarker, MapResponse } from '@/lib/types';
import { formatDate, formatNumber } from '@/lib/utils';

const DEFAULT_CONFIG: MapConfig = {
  categories: CATEGORIES.map(({ key, label, color }) => ({ key, label, color })),
  statuses: STATUSES.map(({ key, label }) => ({ key, label })),
  tile_url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© OpenStreetMap contributors',
  default_center: [77.209, 28.6139],
  default_zoom: 11,
};

interface PublicDetail {
  reference: string;
  title: string;
  category: string;
  category_label: string;
  status: string;
  created_at: string;
  area: string;
  latitude: number;
  longitude: number;
  is_demo_data: boolean;
  resolution_notes: string | null;
}

export default function MapPage() {
  const [config, setConfig] = useState<MapConfig>(DEFAULT_CONFIG);
  const [data, setData] = useState<MapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({ category: '', status: '', district: '', date_from: '', date_to: '' });
  const [selected, setSelected] = useState<MapMarker | null>(null);
  const [detail, setDetail] = useState<PublicDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
    params.set('limit', '1000');
    try {
      const [result, mapConfig] = await Promise.all([
        apiFetch<MapResponse>(`/api/v1/map/reports?${params.toString()}`),
        apiFetch<MapConfig>('/api/v1/map/config').catch(() => DEFAULT_CONFIG),
      ]);
      setData(result);
      setConfig(mapConfig);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load map data');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { void load(); }, [load]);

  const openMarker = async (marker: MapMarker) => {
    setSelected(marker);
    setDetail(null);
    setDetailLoading(true);
    try {
      const result = await apiFetch<PublicDetail>(`/api/v1/map/reports/${marker.id}`);
      setDetail(result);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const reset = () => setFilters({ category: '', status: '', district: '', date_from: '', date_to: '' });
  const hasFilters = Object.values(filters).some(Boolean);

  const demoCount = useMemo(() => data?.markers.filter((marker) => marker.is_demo_data).length ?? 0, [data]);

  return (
    <>
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">Interactive city map</p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-navy-900">See reported problems near you</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">OpenStreetMap markers are grouped into nearby clusters. Public details never include citizen names or contact information.</p>
            </div>
            <Link href="/report" className="btn-primary">Report an issue <ChevronRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </div>

      <div className="container-page py-8">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Issues shown" value={formatNumber(data?.total ?? 0)} icon={MapPinned} hint="Matches current filters" />
          <StatCard label="Nearby clusters" value={formatNumber(data?.clusters.length ?? 0)} icon={Radar} tone="violet" hint="2+ reports within 300 m" />
          <StatCard label="Categories" value={CATEGORIES.length} icon={Layers3} tone="cyan" />
          <StatCard label="Synthetic records" value={formatNumber(demoCount)} icon={ShieldCheck} tone="amber" hint="Clearly labelled demo data" />
        </div>

        <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_340px]">
          <div className="space-y-5">
            <div className="card p-4">
              <div className="flex flex-wrap items-center gap-3">
                <p className="flex items-center gap-2 text-sm font-bold text-navy-900"><Filter className="h-4 w-4 text-cyan-600" /> Filters</p>
                {hasFilters && <button onClick={reset} className="flex items-center gap-1 text-xs font-semibold text-cyan-600 hover:text-cyan-500"><RotateCcw className="h-3.5 w-3.5" /> Reset</button>}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <select className="input !py-2" aria-label="Filter by category" value={filters.category} onChange={(event) => setFilters((f) => ({ ...f, category: event.target.value }))}>
                  <option value="">All categories</option>
                  {CATEGORIES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                </select>
                <select className="input !py-2" aria-label="Filter by status" value={filters.status} onChange={(event) => setFilters((f) => ({ ...f, status: event.target.value }))}>
                  <option value="">All statuses</option>
                  {STATUSES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                </select>
                <input className="input !py-2" aria-label="Filter by district" placeholder="District / area" value={filters.district} onChange={(event) => setFilters((f) => ({ ...f, district: event.target.value }))} />
                <label className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input type="date" className="input !py-2 !pl-9" aria-label="From date" value={filters.date_from} onChange={(event) => setFilters((f) => ({ ...f, date_from: event.target.value }))} />
                </label>
                <label className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input type="date" className="input !py-2 !pl-9" aria-label="To date" value={filters.date_to} onChange={(event) => setFilters((f) => ({ ...f, date_to: event.target.value }))} />
                </label>
              </div>
            </div>

            {loading ? <LoadingState label="Loading map markers…" /> : error ? <ErrorState message={error} onRetry={() => void load()} /> : (
              <CityMap data={data ?? undefined} config={config} height={560} onMarkerClick={(marker) => void openMarker(marker)} />
            )}

            {data?.demo_data_present && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Some markers are synthetic demonstration records, labelled “Demo data”. They are not official city statistics.
              </p>
            )}
          </div>

          <div className="space-y-5">
            <div className="card p-5">
              <h2 className="text-sm font-bold text-navy-900">Marker details</h2>
              {!selected ? (
                <EmptyState title="Select a marker" description="Click any map marker to see sanitised public details." />
              ) : detailLoading ? (
                <div className="py-6"><LoadingState label="Loading public details…" /></div>
              ) : detail ? (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono text-xs font-bold text-cyan-600">{detail.reference}</p>
                    <StatusBadge status={detail.status} small />
                    {detail.is_demo_data && <DemoBadge />}
                  </div>
                  <p className="font-semibold text-navy-900">{detail.title}</p>
                  <p className="text-xs text-slate-600">{detail.category_label} · {detail.area}</p>
                  <p className="text-xs text-slate-400">Reported {formatDate(detail.created_at)}</p>
                  <div className="rounded-lg bg-slate-50 p-2 font-mono text-[11px] text-slate-500">
                    {detail.latitude.toFixed(5)}, {detail.longitude.toFixed(5)}
                  </div>
                  {detail.resolution_notes && (
                    <p className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">{detail.resolution_notes}</p>
                  )}
                  <button onClick={() => setSelected(null)} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-navy-900"><X className="h-3.5 w-3.5" /> Clear selection</button>
                </div>
              ) : (
                <p className="mt-3 text-sm text-red-600">Details could not be loaded.</p>
              )}
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900">Recurring clusters</h2>
                <Radar className="h-4 w-4 text-cyan-600" />
              </div>
              <div className="mt-3 space-y-2">
                {(data?.clusters ?? []).length === 0 ? (
                  <p className="text-xs text-slate-500">No clusters detected with the current filters.</p>
                ) : data?.clusters.map((cluster, index) => (
                  <div key={index} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-navy-900">{cluster.count} nearby reports</p>
                      <p className="truncate text-slate-500">{Object.keys(cluster.categories).map(categoryLabel).join(', ')}</p>
                    </div>
                    <span className="badge bg-white text-cyan-700">{cluster.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card max-h-[420px] overflow-y-auto p-5">
              <h2 className="text-sm font-bold text-navy-900">Markers ({data?.markers.length ?? 0})</h2>
              <div className="mt-3 space-y-1.5">
                {(data?.markers ?? []).length === 0 ? (
                  <p className="text-xs text-slate-500">No reports match these filters.</p>
                ) : data?.markers.slice(0, 80).map((marker) => (
                  <button
                    key={marker.id}
                    onClick={() => void openMarker(marker)}
                    className={`flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition hover:bg-slate-50 ${selected?.id === marker.id ? 'bg-cyan-50' : ''}`}
                  >
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white" style={{ backgroundColor: categoryColor(marker.category) }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-navy-900">{marker.title}</span>
                      <span className="block text-[10px] text-slate-500">{marker.reference} · {categoryLabel(marker.category)}</span>
                    </span>
                    <StatusBadge status={marker.status} small />
                  </button>
                ))}
                {(data?.markers.length ?? 0) > 80 && <p className="pt-2 text-center text-[11px] text-slate-400">Showing first 80 of {data?.markers.length} markers. Use filters to narrow the list.</p>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
