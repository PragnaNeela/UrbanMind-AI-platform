'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle, BrainCircuit, Camera, CheckCircle2, Clock3, MapPin, RefreshCw,
  Save, ShieldCheck, X,
} from 'lucide-react';
import { apiFetch, apiUrl } from '@/lib/api';
import { CATEGORIES, STATUSES, categoryLabel } from '@/lib/constants';
import type { ReportOut } from '@/lib/types';
import { formatDateTime, formatNumber } from '@/lib/utils';
import { DemoBadge, StatusBadge } from './Badge';
import { ErrorState, LoadingState } from './StateViews';

interface ReportDetailModalProps {
  reportId: string | null;
  admin?: boolean;
  onClose: () => void;
  onUpdated?: (report: ReportOut) => void;
}

export function ReportDetailModal({ reportId, admin = false, onClose, onUpdated }: ReportDetailModalProps) {
  const [report, setReport] = useState<ReportOut | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState('submitted');
  const [statusNote, setStatusNote] = useState('');
  const [correction, setCorrection] = useState('other');
  const [correctionNote, setCorrectionNote] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');

  const load = useCallback(async () => {
    if (!reportId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<ReportOut>(`/api/v1/reports/${reportId}`);
      setReport(data);
      setStatus(data.status);
      setCorrection(data.category === 'other' ? 'road_damage' : data.category);
      setResolutionNotes(data.resolution_notes ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load this report');
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    if (reportId) void load();
    else setReport(null);
  }, [reportId, load]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!reportId) return null;

  const runAction = async (
    path: string,
    method: 'PATCH' | 'POST',
    body: Record<string, unknown>,
    successMessage: string,
  ) => {
    setWorking(true);
    setActionError(null);
    try {
      const updated = await apiFetch<ReportOut>(path, { method, body: JSON.stringify(body) });
      setReport(updated);
      setStatus(updated.status);
      setResolutionNotes(updated.resolution_notes ?? '');
      onUpdated?.(updated);
      window.alert(successMessage);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setWorking(false);
    }
  };

  const imageAnalysis = report?.analyses.find((item) => item.analysis_type === 'image');
  const nlpAnalysis = report?.analyses.find((item) => item.analysis_type === 'nlp');
  const duplicateAnalysis = report?.analyses.find((item) => item.analysis_type === 'duplicate');

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-navy-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" role="dialog" aria-modal="true" aria-label={`Report ${report?.reference ?? 'detail'}`}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold tracking-wide text-cyan-600">{report?.reference ?? 'Loading report…'}</p>
              {report && <StatusBadge status={report.status} small />}
              {report?.is_demo_data && <DemoBadge />}
            </div>
            <h2 className="mt-1 truncate text-xl font-bold text-navy-900">{report?.title ?? 'Report details'}</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-900" aria-label="Close report details">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {loading ? (
            <LoadingState label="Loading report, images and AI analysis…" />
          ) : error || !report ? (
            <ErrorState message={error ?? 'Report not found'} onRetry={() => void load()} />
          ) : (
            <div className="space-y-6">
              <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
                <div className="space-y-5">
                  <section>
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Description</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{report.description}</p>
                  </section>

                  <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900"><MapPin className="h-4 w-4 text-cyan-600" /> Location</h3>
                    <p className="mt-2 text-sm text-slate-700">
                      {[report.location.address, report.location.district, report.location.city].filter(Boolean).join(', ') || 'Address not provided'}
                    </p>
                    <p className="mt-1 font-mono text-xs text-slate-500">
                      {report.location.latitude.toFixed(5)}, {report.location.longitude.toFixed(5)}
                    </p>
                    {report.location.landmark && <p className="mt-1 text-xs text-slate-500">Landmark: {report.location.landmark}</p>}
                  </section>

                  {report.images.length > 0 && (
                    <section>
                      <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900"><Camera className="h-4 w-4 text-cyan-600" /> Photographs ({report.images.length})</h3>
                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {report.images.map((image) => (
                          <a key={image.id} href={apiUrl(image.url ?? '')} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={apiUrl(image.url ?? '')} alt={image.original_filename} className="h-28 w-full object-cover transition group-hover:scale-105" />
                            <p className="truncate px-2 py-1.5 text-[10px] text-slate-500">{image.original_filename}</p>
                          </a>
                        ))}
                      </div>
                    </section>
                  )}

                  <section>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900"><BrainCircuit className="h-4 w-4 text-cyan-600" /> AI analysis</h3>
                    <div className="mt-3 space-y-3">
                      {imageAnalysis && (
                        <AnalysisCard
                          title="Image classification"
                          mode={imageAnalysis.model_mode}
                          model={imageAnalysis.model_name}
                        >
                          <p>
                            Suggested category: <strong className="text-navy-900">{categoryLabel(imageAnalysis.predicted_category ?? 'other')}</strong>
                            {imageAnalysis.confidence !== null && imageAnalysis.confidence !== undefined && (
                              <span className="ml-2 text-slate-500">confidence {(imageAnalysis.confidence * 100).toFixed(0)}%</span>
                            )}
                            {imageAnalysis.is_corrected && <span className="ml-2 text-xs font-semibold text-emerald-600">Human corrected</span>}
                          </p>
                          {imageAnalysis.model_mode === 'demo' && (
                            <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-700">DEMO RESULT — no vision model was loaded. Do not treat this as an AI prediction.</p>
                          )}
                        </AnalysisCard>
                      )}
                      {nlpAnalysis && (
                        <AnalysisCard title="Text analysis (NLP)" mode={nlpAnalysis.model_mode} model={nlpAnalysis.model_name}>
                          {nlpAnalysis.summary && <p className="text-slate-700">{nlpAnalysis.summary}</p>}
                          {nlpAnalysis.keywords && nlpAnalysis.keywords.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {nlpAnalysis.keywords.map((keyword) => (
                                <span key={keyword} className="rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] font-medium text-cyan-700">{keyword}</span>
                              ))}
                            </div>
                          )}
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-xs text-slate-500">
                              <span>Urgency signal</span>
                              <span>{formatNumber(Math.round((nlpAnalysis.urgency_score ?? 0) * 100))}%</span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                              <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-red-500" style={{ width: `${Math.round((nlpAnalysis.urgency_score ?? 0) * 100)}%` }} />
                            </div>
                          </div>
                        </AnalysisCard>
                      )}
                      {duplicateAnalysis && (
                        <AnalysisCard title="Duplicate / recurrence check" mode={duplicateAnalysis.model_mode} model={duplicateAnalysis.model_name}>
                          <p>{duplicateAnalysis.summary ?? 'No duplicate summary available.'}</p>
                          <p className="mt-1 text-xs text-slate-500">Similarity is a review hint, never an automatic deletion.</p>
                        </AnalysisCard>
                      )}
                    </div>
                  </section>

                  <section>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900"><Clock3 className="h-4 w-4 text-cyan-600" /> Status history</h3>
                    <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                      {[...report.status_history].reverse().map((event) => (
                        <li key={event.id} className="relative">
                          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-cyan-500 ring-1 ring-cyan-200" />
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={event.to_status} small />
                            <span className="text-xs text-slate-400">{formatDateTime(event.created_at)}</span>
                          </div>
                          {event.note && <p className="mt-1 text-xs text-slate-600">{event.note}</p>}
                        </li>
                      ))}
                    </ol>
                  </section>

                  {report.resolution_notes && (
                    <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Resolution notes</h3>
                      <p className="mt-2 text-sm text-emerald-900/80">{report.resolution_notes}</p>
                    </section>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Report metadata</p>
                    <dl className="mt-3 space-y-2">
                      <Row label="Category" value={categoryLabel(report.category)} />
                      <Row label="Submitted" value={formatDateTime(report.created_at)} />
                      <Row label="Occurred" value={formatDateTime(report.occurred_at)} />
                      <Row label="Last updated" value={formatDateTime(report.updated_at)} />
                      <Row label="Priority" value={report.priority} />
                      {report.citizen_name && <Row label="Submitted by" value={report.citizen_name} />}
                    </dl>
                  </div>

                  {admin && (
                    <div className="space-y-4 rounded-xl border border-cyan-200 bg-cyan-50/50 p-4">
                      <p className="flex items-center gap-2 text-sm font-bold text-navy-900"><ShieldCheck className="h-4 w-4 text-cyan-600" /> Admin review</p>

                      <div>
                        <label className="label !text-xs" htmlFor="detail-status">Status</label>
                        <select id="detail-status" className="input !py-2" value={status} onChange={(event) => setStatus(event.target.value)}>
                          {STATUSES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                        </select>
                        <textarea className="input mt-2 !py-2" rows={2} placeholder="Review note (optional)" value={statusNote} onChange={(event) => setStatusNote(event.target.value)} />
                        <button
                          className="btn-navy mt-2 w-full !py-2 !text-xs"
                          disabled={working || status === report.status}
                          onClick={() => void runAction(`/api/v1/reports/${report.id}/status`, 'PATCH', { status, note: statusNote || null }, 'Status updated and citizen notified.')}
                        >
                          <Save className="h-3.5 w-3.5" /> Update status
                        </button>
                      </div>

                      {imageAnalysis && (
                        <div className="border-t border-cyan-200 pt-4">
                          <label className="label !text-xs" htmlFor="detail-correction">Correct AI category</label>
                          <select id="detail-correction" className="input !py-2" value={correction} onChange={(event) => setCorrection(event.target.value)}>
                            {CATEGORIES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                          </select>
                          <input className="input mt-2 !py-2" placeholder="Reason (optional)" value={correctionNote} onChange={(event) => setCorrectionNote(event.target.value)} />
                          <button
                            className="btn-outline mt-2 w-full !py-2 !text-xs"
                            disabled={working}
                            onClick={() => void runAction(`/api/v1/reports/${report.id}/ai-correction`, 'POST', { predicted_category: correction, note: correctionNote || null }, 'AI prediction corrected and audited.')}
                          >
                            <RefreshCw className="h-3.5 w-3.5" /> Save correction
                          </button>
                        </div>
                      )}

                      <div className="border-t border-cyan-200 pt-4">
                        <label className="label !text-xs" htmlFor="detail-resolution">Resolution notes</label>
                        <textarea id="detail-resolution" className="input !py-2" rows={3} placeholder="What action was taken?" value={resolutionNotes} onChange={(event) => setResolutionNotes(event.target.value)} />
                        <button
                          className="btn-outline mt-2 w-full !py-2 !text-xs"
                          disabled={working || resolutionNotes.trim().length < 5}
                          onClick={() => void runAction(`/api/v1/reports/${report.id}/resolution`, 'PATCH', { resolution_notes: resolutionNotes }, 'Resolution notes saved.')}
                        >
                          Save resolution notes
                        </button>
                      </div>

                      {actionError && (
                        <p className="flex gap-2 rounded-lg bg-red-50 p-2 text-xs text-red-700"><AlertCircle className="h-4 w-4 shrink-0" /> {actionError}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AnalysisCard({ title, mode, model, children }: { title: string; mode: string; model: string; children: React.ReactNode }) {
  const tone = mode === 'demo' ? 'bg-amber-50 text-amber-700' : mode === 'real' ? 'bg-emerald-50 text-emerald-700' : 'bg-violet-50 text-violet-700';
  return (
    <div className="rounded-xl border border-slate-200 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-navy-900">{title}</p>
        <span className={`badge !px-2 !py-0.5 !text-[10px] ${tone}`}>{mode === 'real' ? 'Real model' : mode === 'demo' ? 'Demo mode' : 'Statistical'}</span>
      </div>
      <p className="mt-0.5 font-mono text-[10px] text-slate-400">{model}</p>
      <div className="mt-2 text-xs leading-relaxed text-slate-600">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 pb-2 last:border-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-right text-xs font-semibold text-navy-800">{value}</dd>
    </div>
  );
}
