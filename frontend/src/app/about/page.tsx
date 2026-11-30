'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, BrainCircuit, CheckCircle2, Database, FileSearch, Fingerprint,
  Layers3, LockKeyhole, MapPinned, Radar, ShieldCheck, TrendingUp,
} from 'lucide-react';
import { ErrorState, LoadingState } from '@/components/StateViews';
import { apiFetch } from '@/lib/api';
import { CATEGORIES, STATUSES } from '@/lib/constants';
import type { AnalyticsResponse } from '@/lib/types';
import { formatNumber } from '@/lib/utils';

interface ModelStatus {
  image_mode: string;
  image_model: string;
  is_real_model: boolean;
  nlp_model: string;
}

const techniques = [
  {
    icon: FileSearch,
    title: 'Natural language processing',
    status: 'Trained local model',
    detail: 'TF-IDF features and logistic regression are trained on curated synthetic civic complaints to suggest a category, keywords, urgency and a short summary. The original text is stored separately from the analysis.',
  },
  {
    icon: BrainCircuit,
    title: 'Photo classification',
    status: 'Configurable: demo / CLIP / YOLO',
    detail: 'Demo mode returns a labelled heuristic sample and is never presented as a real prediction. Installing the optional AI requirements and selecting CLIP or YOLO loads a genuine pretrained model for zero-shot classification or object detection.',
  },
  {
    icon: Layers3,
    title: 'Duplicate and recurrence hints',
    status: 'Statistical model',
    detail: 'TF-IDF description similarity is combined with haversine geographic distance. Groups are surfaced for human review; reports are never deleted automatically by this process.',
  },
  {
    icon: TrendingUp,
    title: 'Forecasting and area attention',
    status: 'Statistical forecast',
    detail: 'Historical monthly counts are extended with a trend and seasonal adjustment. A Random Forest model estimates weekly area risk using history, recency and volume. Confidence and training-sample counts are displayed alongside every estimate.',
  },
];

export default function AboutPage() {
  const [model, setModel] = useState<ModelStatus | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<ModelStatus>('/api/v1/system/model-status').then(setModel).catch((err: Error) => setError(err.message));
    void apiFetch<AnalyticsResponse>('/api/v1/analytics/dashboard').then(setAnalytics).catch(() => undefined);
  }, []);

  return (
    <>
      <section className="bg-navy-950 py-16 text-white">
        <div className="container-page grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-400">About UrbanMind AI</p>
            <h1 className="mt-3 text-4xl font-bold leading-tight">Turning City Problems into Intelligent Solutions.</h1>
            <p className="mt-5 max-w-2xl leading-relaxed text-slate-300">
              UrbanMind AI is a full-stack civic intelligence platform. It connects citizen observations, transparent AI assistance and interactive maps so city teams can see recurring problems and track real progress.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/report" className="btn-primary">Report an issue <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/analytics" className="btn border border-white/25 bg-white/10 text-white hover:bg-white/20">Explore analytics</Link>
            </div>
          </div>
          <div className="glass rounded-2xl p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">Live database snapshot</p>
            {error ? <div className="mt-3"><ErrorState message={error} /></div> : !analytics ? <div className="mt-3"><LoadingState label="Reading live statistics…" /></div> : (
              <div className="mt-4 space-y-3 text-sm">
                <Row label="Stored reports" value={formatNumber(analytics.summary.total_reports)} />
                <Row label="Real citizen records" value={formatNumber(analytics.summary.real_data_count)} />
                <Row label="Synthetic demo records" value={formatNumber(analytics.summary.demo_data_count)} />
                <Row label="Resolved reports" value={formatNumber(analytics.summary.resolved)} />
                <p className="pt-2 text-xs leading-relaxed text-slate-400">
                  Synthetic records are generated for demonstration and clearly flagged in the database and interface. They are not official city statistics.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="container-page py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">The intelligence loop</p>
          <h2 className="section-title mt-2">How the platform works</h2>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            { icon: MapPinned, title: 'Observe', text: 'Citizens submit a description, category, timestamp, photo and map location. Each report receives a unique reference and a status history.' },
            { icon: Radar, title: 'Detect', text: 'Text and image analysis suggest categories and urgency. Geographic and textual similarity surfaces recurring issues for review.' },
            { icon: ShieldCheck, title: 'Act', text: 'Authorities verify reports, update statuses, correct AI suggestions and record resolution notes. Citizens are notified of every change.' },
          ].map((item) => (
            <div key={item.title} className="card p-6">
              <item.icon className="h-7 w-7 text-cyan-600" />
              <h3 className="mt-4 text-lg font-bold text-navy-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="ai" className="scroll-mt-24 bg-mist py-16">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">AI methodology & honesty</p>
            <h2 className="section-title mt-2">What is real, what is statistical and what is a demo</h2>
            <p className="mt-4 text-slate-600">The platform labels every analysis result with its mode. A demo result is never silently presented as an AI prediction.</p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {techniques.map((item) => (
              <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900/10 text-navy-800"><item.icon className="h-5 w-5" /></span>
                  <div>
                    <h3 className="font-bold text-navy-900">{item.title}</h3>
                    <p className="mt-1 text-xs font-semibold text-cyan-600">{item.status}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">{item.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-cyan-200 bg-white p-6">
            <h3 className="font-bold text-navy-900">Current deployment configuration</h3>
            {!model ? <div className="mt-3"><LoadingState label="Checking configured models…" /></div> : (
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">Image analysis</p>
                  <p className="mt-1 font-semibold text-navy-900">{model.is_real_model ? 'Real pretrained model enabled' : 'Demo mode — clearly labelled'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Mode / model</p>
                  <p className="mt-1 font-mono text-xs text-navy-900">{model.image_mode} · {model.image_model}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">NLP</p>
                  <p className="mt-1 text-xs font-semibold text-navy-900">{model.nlp_model}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="container-page py-16">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">Architecture & security</p>
            <h2 className="section-title mt-2">Built as a real full-stack system</h2>
            <div className="mt-6 space-y-4">
              {[
                { icon: Database, title: 'PostgreSQL + PostGIS', text: 'Nine normalized tables with foreign keys, indexes, timestamps and a geography column for spatial queries. Alembic migrations manage schema changes; SQLite is supported for lightweight local testing.' },
                { icon: LockKeyhole, title: 'Secure access control', text: 'Bcrypt password hashing, JWT sessions in httpOnly cookies, role-based protection, validated uploads, rate limiting and an audit log of administrative actions.' },
                { icon: Fingerprint, title: 'Privacy-conscious maps', text: 'Public map endpoints return only issue metadata and coordinates. Citizen identity, email addresses and phone numbers are never exposed in public responses.' },
              ].map((item) => (
                <div key={item.title} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5">
                  <item.icon className="h-6 w-6 shrink-0 text-cyan-600" />
                  <div><h3 className="font-bold text-navy-900">{item.title}</h3><p className="mt-1 text-sm text-slate-600">{item.text}</p></div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">Shared vocabulary</p>
            <h2 className="section-title mt-2">Categories and statuses</h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="font-bold text-navy-900">Issue categories</h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-600">
                  {CATEGORIES.map((item) => (
                    <li key={item.key} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} /> {item.label}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="font-bold text-navy-900">Workflow statuses</h3>
                <ol className="mt-3 space-y-2 text-sm text-slate-600">
                  {STATUSES.map((item, index) => (
                    <li key={item.key} className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">{index + 1}</span> {item.label}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Every status change is stored in a report history table and, for administrative actions, in a separate auditable log.</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-white/10 pb-2">
      <span className="text-slate-400">{label}</span>
      <span className="font-semibold text-white">{value}</span>
    </div>
  );
}
