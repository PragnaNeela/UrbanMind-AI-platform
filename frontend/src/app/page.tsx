'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, BarChart3, BrainCircuit, Camera, CheckCircle2, ChevronRight,
  ClipboardList, Database, FileSearch, Gauge, Layers3, LockKeyhole, MapPinned,
  Radar, Send, ShieldCheck, Sparkles, TrendingUp, Users,
} from 'lucide-react';
import { CityAnimation } from '@/components/CityAnimation';
import { CityMap } from '@/components/CityMap';
import { LoadingState } from '@/components/StateViews';
import { apiFetch, endpoints } from '@/lib/api';
import type { AnalyticsResponse, MapConfig, MapResponse } from '@/lib/types';
import { formatNumber } from '@/lib/utils';

const defaultMapConfig: MapConfig = {
  categories: [], statuses: [], tile_url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© OpenStreetMap contributors', default_center: [77.209, 28.6139], default_zoom: 11,
};

const steps = [
  { icon: ClipboardList, title: 'Citizen reports an issue', text: 'Submit a photo, description and map location in under two minutes.' },
  { icon: BrainCircuit, title: 'AI analyses the report', text: 'Vision, NLP and similarity models classify, summarise and flag recurring complaints.' },
  { icon: Radar, title: 'Patterns become visible', text: 'Clusters, hotspots and trends turn scattered complaints into actionable intelligence.' },
  { icon: ShieldCheck, title: 'Authorities act & track', text: 'Verified reports move through a transparent status workflow with citizen updates.' },
];

const features = [
  { icon: Camera, title: 'Photo-based classification', text: 'Pretrained vision models suggest a civic category and confidence score; demo mode is clearly labelled.' },
  { icon: FileSearch, title: 'Complaint NLP', text: 'Keyword extraction, urgency detection, summaries and category classification from citizen text.' },
  { icon: Layers3, title: 'Duplicate clustering', text: 'TF-IDF text similarity combined with geographic distance surfaces recurring issues for review.' },
  { icon: TrendingUp, title: 'Predictive analytics', text: 'Trend forecasts and a Random Forest risk model highlight areas that may need attention.' },
  { icon: MapPinned, title: 'Interactive city map', text: 'OpenStreetMap-powered markers, filters and clusters with privacy-conscious public details.' },
  { icon: Gauge, title: 'Authority dashboard', text: 'Real-time KPIs, charts, report management and auditable administrative actions.' },
  { icon: LockKeyhole, title: 'Role-based security', text: 'JWT sessions, bcrypt hashing, validated uploads, rate limits and protected admin routes.' },
  { icon: Database, title: 'Real database records', text: 'PostgreSQL + PostGIS schema with Alembic migrations; SQLite available for local development.' },
];

export default function HomePage() {
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [mapData, setMapData] = useState<MapResponse | null>(null);
  const [mapConfig, setMapConfig] = useState<MapConfig>(defaultMapConfig);
  const [modelStatus, setModelStatus] = useState<{ image_mode: string; is_real_model: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<AnalyticsResponse>(endpoints.analytics).then(setAnalytics).catch((err: Error) => setError(err.message));
    void apiFetch<MapConfig>(endpoints.mapConfig).then(setMapConfig).catch(() => undefined);
    void apiFetch<MapResponse>(endpoints.mapReports + '?limit=120').then(setMapData).catch(() => undefined);
    void apiFetch<{ image_mode: string; is_real_model: boolean }>(endpoints.modelStatus).then(setModelStatus).catch(() => undefined);
  }, []);

  const stats = [
    { label: 'Reports analysed', value: formatNumber(analytics?.summary.total_reports ?? 0), icon: BarChart3 },
    { label: 'Verified issues', value: formatNumber(analytics?.summary.verified ?? 0), icon: CheckCircle2 },
    { label: 'Resolved', value: formatNumber(analytics?.summary.resolved ?? 0), icon: ShieldCheck },
    { label: 'Recurring clusters', value: formatNumber(analytics?.summary.duplicate_groups ?? 0), icon: Radar },
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="grid-pattern absolute inset-0 opacity-60" />
        <div className="absolute -left-32 top-10 h-96 w-96 rounded-full bg-cyan-500/20 blur-[120px]" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]" />
        <div className="container-page relative grid items-center gap-14 py-20 lg:grid-cols-2 lg:py-28">
          <div className="animate-fade-in">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-1.5 text-xs font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" /> Smart City Intelligence Platform
            </div>
            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Turning City Problems into{' '}
              <span className="bg-gradient-to-r from-cyan-300 to-cyan-500 bg-clip-text text-transparent">
                Intelligent Solutions.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
              UrbanMind AI connects citizen reports with artificial intelligence — detecting recurring
              issues, analysing photographs, forecasting trends and helping city teams act before
              small problems become big ones.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/report" className="btn-primary !px-6 !py-3 !text-base">
                Report an issue <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/map" className="btn !border !border-white/25 bg-white/10 !px-6 !py-3 !text-base text-white hover:bg-white/20">
                Explore city map <MapPinned className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-slate-400">
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-cyan-400" /> Real database analytics</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-cyan-400" /> Transparent AI modes</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-cyan-400" /> Privacy-conscious maps</span>
            </div>
          </div>
          <div className="animate-fade-in [animation-delay:150ms]">
            <CityAnimation />
          </div>
        </div>
      </section>

      {/* Live impact stats */}
      <section className="border-b border-slate-200 bg-white py-12">
        <div className="container-page">
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">Live from database</p>
              <h2 className="mt-1 text-2xl font-bold text-navy-900">Measured impact, not marketing numbers</h2>
            </div>
            {analytics && analytics.summary.demo_data_count > 0 && (
              <span className="badge border border-amber-300 bg-amber-50 text-amber-700">
                {formatNumber(analytics.summary.demo_data_count)} synthetic demonstration records included
              </span>
            )}
          </div>
          {error ? (
            <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">API unavailable: {error}</p>
          ) : !analytics ? (
            <LoadingState label="Reading live database statistics…" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-slate-100 bg-mist p-5">
                  <stat.icon className="h-5 w-5 text-cyan-600" />
                  <p className="mt-4 text-3xl font-extrabold text-navy-900">{stat.value}</p>
                  <p className="mt-1 text-sm text-slate-500">{stat.label}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="container-page py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">How it works</p>
          <h2 className="section-title mt-2">From a citizen photo to a city-wide insight</h2>
          <p className="mt-4 text-slate-600">Four connected stages turn individual observations into coordinated action.</p>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <div key={step.title} className="card relative p-6 transition hover:-translate-y-1 hover:shadow-glow">
              <span className="absolute right-5 top-4 text-4xl font-black text-slate-100">0{index + 1}</span>
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-800/10 text-navy-800">
                <step.icon className="h-6 w-6" />
              </span>
              <h3 className="mt-5 font-bold text-navy-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.text}</p>
              {index < steps.length - 1 && <ChevronRight className="absolute -right-3 top-1/2 hidden h-6 w-6 text-cyan-400 lg:block" />}
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="bg-mist py-20">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">Platform capabilities</p>
            <h2 className="section-title mt-2">One platform, the full intelligence loop</h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <div key={feature.title} className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-cyan-300 hover:shadow-card">
                <feature.icon className="h-7 w-7 text-cyan-600 transition group-hover:scale-110" />
                <h3 className="mt-4 font-bold text-navy-900">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feature.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Map preview */}
      <section className="container-page py-20">
        <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">City map</p>
            <h2 className="section-title mt-2">See where the city needs attention</h2>
            <p className="mt-4 leading-relaxed text-slate-600">
              Reports appear as category-coloured markers on an interactive OpenStreetMap. Nearby issues
              are grouped into clusters, and public details never include citizen identity or contact data.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              <li className="flex gap-2"><CheckCircle2 className="h-5 w-5 text-cyan-500" /> Filter by category, status, date and district</li>
              <li className="flex gap-2"><CheckCircle2 className="h-5 w-5 text-cyan-500" /> Click markers for sanitised issue details</li>
              <li className="flex gap-2"><CheckCircle2 className="h-5 w-5 text-cyan-500" /> Choose an exact location while submitting a report</li>
            </ul>
            <Link href="/map" className="btn-navy mt-7">Open full map <ArrowRight className="h-4 w-4" /></Link>
          </div>
          {mapData ? (
            <CityMap data={{ ...mapData, markers: mapData.markers.slice(0, 60), clusters: mapData.clusters.slice(0, 4) }} config={mapConfig} height={420} />
          ) : (
            <LoadingState label="Loading city map preview…" />
          )}
        </div>
      </section>

      {/* AI transparency */}
      <section className="bg-navy-900 py-16 text-white">
        <div className="container-page grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-300">
              <BrainCircuit className="h-4 w-4" /> AI transparency first
            </div>
            <h2 className="mt-4 text-3xl font-bold">We label what is real, statistical and demo</h2>
            <p className="mt-4 max-w-2xl leading-relaxed text-slate-300">
              NLP classification and duplicate detection are trained models running on this server.
              Image analysis uses a real pretrained CLIP or YOLO model only when one is configured;
              otherwise the platform reports a clearly marked demo result. Forecasts are estimates
              with confidence values and limitations — never claims about verified future events.
            </p>
          </div>
          <div className="glass rounded-2xl p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">Current model configuration</p>
            {modelStatus ? (
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4 border-b border-white/10 pb-3">
                  <span className="text-slate-400">Image analysis</span>
                  <span className="font-semibold">{modelStatus.is_real_model ? 'Real pretrained model' : 'Clearly labelled demo mode'}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-white/10 pb-3">
                  <span className="text-slate-400">Mode</span>
                  <span className="font-mono text-cyan-300">{modelStatus.image_mode}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">NLP & clustering</span>
                  <span className="font-semibold">Trained statistical models</span>
                </div>
              </div>
            ) : <LoadingState label="Checking model status…" />}
            <Link href="/about#ai" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-cyan-300 hover:text-cyan-200">
              Read the AI methodology <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page py-20">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 to-cyan-600 px-8 py-14 text-center text-white shadow-card">
          <div className="grid-pattern absolute inset-0 opacity-30" />
          <div className="relative">
            <Users className="mx-auto h-10 w-10 text-cyan-200" />
            <h2 className="mt-4 text-3xl font-bold">A cleaner city starts with one report</h2>
            <p className="mx-auto mt-3 max-w-xl text-slate-100/90">
              Your report helps detect patterns, prioritise repairs and measure real progress. It takes less than two minutes.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/report" className="btn bg-white !px-6 !py-3 !text-base text-navy-900 hover:bg-cyan-50">
                <Send className="h-4 w-4" /> Submit a report
              </Link>
              <Link href="/register" className="btn !border !border-white/60 !px-6 !py-3 !text-base text-white hover:bg-white/10">
                Create citizen account
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
