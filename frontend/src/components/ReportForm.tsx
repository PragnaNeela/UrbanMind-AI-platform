'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle, ArrowRight, BrainCircuit, Camera, CheckCircle2, ClipboardCheck,
  Crosshair, ImagePlus, Info, LoaderCircle, MapPinned, Send, Trash2, X,
} from 'lucide-react';
import { apiFetch, endpoints } from '@/lib/api';
import { CATEGORIES, categoryLabel } from '@/lib/constants';
import { useAuth } from '@/lib/auth';
import type { MapConfig, ReportOut } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';
import { DemoBadge, StatusBadge } from './Badge';
import { CityMap } from './CityMap';
import { ErrorState } from './StateViews';

const DEFAULT_CONFIG: MapConfig = {
  categories: CATEGORIES.map(({ key, label, color }) => ({ key, label, color })),
  statuses: [],
  tile_url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© OpenStreetMap contributors',
  default_center: [77.209, 28.6139],
  default_zoom: 11,
};

const MAX_PHOTOS = 5;
const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

function localDateTime(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

interface ModelStatus {
  image_mode: string;
  image_model: string;
  is_real_model: boolean;
  nlp_model: string;
}

export function ReportForm() {
  const { user } = useAuth();
  const [config, setConfig] = useState<MapConfig>(DEFAULT_CONFIG);
  const [modelStatus, setModelStatus] = useState<ModelStatus | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'road_damage',
    address: '',
    city: 'Sample City',
    district: '',
    landmark: '',
    occurred_at: localDateTime(new Date()),
  });
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [gpsUsed, setGpsUsed] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<ReportOut | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<MapConfig>(endpoints.mapConfig).then(setConfig).catch(() => setConfig(DEFAULT_CONFIG));
    void apiFetch<ModelStatus>(endpoints.modelStatus).then(setModelStatus).catch(() => setMetaError('Model status could not be loaded. Image results will be labelled by the API.'));
  }, []);

  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const handlePick = useCallback((longitude: number, latitude: number) => {
    setCoords([longitude, latitude]);
    setGpsUsed(false);
    setErrors([]);
  }, []);

  const update = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors([]);
  };

  const setFilesList = (incoming: FileList | null) => {
    if (!incoming) return;
    const next = Array.from(incoming).slice(0, MAX_PHOTOS - files.length);
    const invalid = next.find((file) => !ALLOWED.includes(file.type) || file.size > MAX_BYTES);
    if (invalid) {
      setErrors(['Each photo must be JPEG, PNG or WebP and no larger than 8 MB.']);
      return;
    }
    setFiles((current) => [...current, ...next].slice(0, MAX_PHOTOS));
    setPreviews((current) => [...current, ...next.map((file) => URL.createObjectURL(file))].slice(0, MAX_PHOTOS));
    setErrors([]);
  };

  const removePhoto = (index: number) => {
    const url = previews[index];
    if (url) URL.revokeObjectURL(url);
    setFiles((current) => current.filter((_, i) => i !== index));
    setPreviews((current) => current.filter((_, i) => i !== index));
  };

  const validate = (): string[] => {
    const found: string[] = [];
    if (form.title.trim().length < 5) found.push('Title must be at least 5 characters.');
    if (form.description.trim().length < 10) found.push('Description must be at least 10 characters.');
    if (!coords) found.push('Place the issue on the map or enter exact coordinates.');
    if (!form.city.trim()) found.push('City is required.');
    if (!form.occurred_at) found.push('Date and time of the issue is required.');
    return found;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found = validate();
    if (found.length) {
      setErrors(found);
      document.getElementById('report-form-top')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!coords) return;

    setSubmitting(true);
    setErrors([]);
    const payload = new FormData();
    payload.append('title', form.title.trim());
    payload.append('description', form.description.trim());
    payload.append('category', form.category);
    payload.append('latitude', String(coords[1]));
    payload.append('longitude', String(coords[0]));
    payload.append('address', form.address.trim());
    payload.append('city', form.city.trim());
    payload.append('district', form.district.trim());
    payload.append('landmark', form.landmark.trim());
    payload.append('occurred_at', new Date(form.occurred_at).toISOString());
    payload.append('gps_used', String(gpsUsed));
    files.forEach((file) => payload.append('files', file));

    try {
      const created = await apiFetch<ReportOut>(endpoints.reports, { method: 'POST', body: payload });
      setSuccess(created);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Unable to submit your report']);
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setSuccess(null);
    setForm({
      title: '', description: '', category: 'road_damage', address: '', city: 'Sample City',
      district: '', landmark: '', occurred_at: localDateTime(new Date()),
    });
    setCoords(null);
    setGpsUsed(false);
    files.forEach((file, index) => { const url = previews[index]; if (url) URL.revokeObjectURL(url); return file; });
    setFiles([]);
    setPreviews([]);
    setErrors([]);
  };

  const imageAnalysis = useMemo(() => success?.analyses.find((item) => item.analysis_type === 'image'), [success]);

  if (success) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-500 to-cyan-500 px-7 py-8 text-white">
            <CheckCircle2 className="h-10 w-10" />
            <h2 className="mt-3 text-2xl font-bold">Report submitted successfully</h2>
            <p className="mt-2 text-sm text-white/90">Your report is stored in the database and queued for review.</p>
          </div>
          <div className="space-y-5 p-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-navy-900 px-3 py-1.5 font-mono text-sm font-bold text-cyan-300">{success.reference}</span>
              <StatusBadge status={success.status} />
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Category</dt><dd className="mt-1 text-sm font-semibold text-navy-900">{categoryLabel(success.category)}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submitted</dt><dd className="mt-1 text-sm font-semibold text-navy-900">{formatDateTime(success.created_at)}</dd></div>
            </dl>
            {imageAnalysis && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-navy-900"><BrainCircuit className="h-4 w-4 text-cyan-600" /> Analysis received</p>
                <p className="mt-2 text-xs text-slate-600">
                  Image mode: <strong>{imageAnalysis.model_mode}</strong> · Suggested category: <strong>{categoryLabel(imageAnalysis.predicted_category ?? 'other')}</strong>
                  {imageAnalysis.confidence !== null && imageAnalysis.confidence !== undefined && ` · Confidence ${Math.round(imageAnalysis.confidence * 100)}%`}
                </p>
                {imageAnalysis.model_mode === 'demo' && (
                  <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-700">The photo prediction above is a clearly labelled demo result; a human reviewer must confirm the category.</p>
                )}
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <Link href="/dashboard" className="btn-primary">Track my reports <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/map" className="btn-outline">View on city map</Link>
              <button onClick={reset} className="btn-outline">Submit another</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="report-form-top" className="mx-auto max-w-6xl space-y-5">
      <div className="rounded-2xl border border-cyan-200 bg-cyan-50 p-4 text-sm text-cyan-900">
        <p className="flex items-center gap-2 font-bold"><ClipboardCheck className="h-4 w-4" /> Reporting as {user?.full_name ?? 'citizen'}</p>
        <p className="mt-1 text-xs leading-relaxed text-cyan-800/80">Provide a clear photo and exact location. AI suggestions are review hints only — a human confirms every status and correction.</p>
      </div>

      {metaError && (
        <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><Info className="mt-0.5 h-4 w-4 shrink-0" /> {metaError}</div>
      )}

      {errors.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle className="h-4 w-4" /> Please fix the following:</p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-red-600">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
        </div>
      )}

      <form onSubmit={(event) => void submit(event)} className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="card space-y-5 p-6">
          <div>
            <h2 className="text-lg font-bold text-navy-900">Issue details</h2>
            <p className="mt-1 text-xs text-slate-500">Fields marked * are required.</p>
          </div>

          <div>
            <label className="label" htmlFor="title">Title *</label>
            <input id="title" className="input" maxLength={180} minLength={5} required value={form.title} onChange={update('title')} placeholder="e.g. Deep pothole near the market" />
          </div>

          <div>
            <label className="label" htmlFor="description">Description *</label>
            <textarea id="description" className="input min-h-[120px] resize-y" maxLength={5000} minLength={10} required value={form.description} onChange={update('description')} placeholder="Describe what you observed, how long it has been there and any safety risk…" />
            <p className="mt-1 text-right text-[11px] text-slate-400">{form.description.length}/5000</p>
          </div>

          <div>
            <label className="label" htmlFor="category">Category *</label>
            <select id="category" className="input" value={form.category} onChange={update('category')}>
              {CATEGORIES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="city">City *</label>
              <input id="city" className="input" required maxLength={120} value={form.city} onChange={update('city')} />
            </div>
            <div>
              <label className="label" htmlFor="district">District / area</label>
              <input id="district" className="input" maxLength={120} value={form.district} onChange={update('district')} placeholder="e.g. Central" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="address">Street address</label>
              <input id="address" className="input" maxLength={300} value={form.address} onChange={update('address')} placeholder="House / street number" />
            </div>
            <div>
              <label className="label" htmlFor="landmark">Nearest landmark</label>
              <input id="landmark" className="input" maxLength={180} value={form.landmark} onChange={update('landmark')} placeholder="e.g. Opposite City Hospital" />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="occurred_at">When did you notice it? *</label>
            <input id="occurred_at" type="datetime-local" className="input" required value={form.occurred_at} onChange={update('occurred_at')} />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="label !mb-0" htmlFor="photos">Photographs</label>
              <span className="text-xs text-slate-400">{files.length}/{MAX_PHOTOS}</span>
            </div>
            <label htmlFor="photos" className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition hover:border-cyan-400 hover:bg-cyan-50/50">
              <ImagePlus className="h-7 w-7 text-cyan-600" />
              <span className="text-sm font-semibold text-navy-800">Click to add photos</span>
              <span className="text-xs text-slate-500">JPEG, PNG or WebP · up to 8 MB each · maximum 5</span>
              <input id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(event) => setFilesList(event.target.files)} />
            </label>
            {previews.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
                {previews.map((url, index) => (
                  <div key={url} className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Preview ${index + 1}`} className="h-20 w-full object-cover" />
                    <button type="button" onClick={() => removePhoto(index)} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-red-600 shadow" aria-label={`Remove photo ${index + 1}`}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-navy-900">Location *</h2>
                <p className="mt-1 text-xs text-slate-500">Click the map to place an approximate issue location, or use GPS.</p>
              </div>
              <span className="flex items-center gap-1.5 rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-700"><MapPinned className="h-3.5 w-3.5" /> Privacy-conscious</span>
            </div>

            <div className="mt-4">
              <CityMap config={config} height={340} selectable selected={coords} onPickLocation={handlePick} />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label !text-xs" htmlFor="longitude">Longitude</label>
                <input
                  id="longitude" type="number" step="any" className="input !py-2 font-mono text-xs"
                  value={coords?.[0] ?? ''} placeholder="77.2090"
                  onChange={(event) => setCoords([Number(event.target.value), coords?.[1] ?? 0])}
                />
              </div>
              <div>
                <label className="label !text-xs" htmlFor="latitude">Latitude</label>
                <input
                  id="latitude" type="number" step="any" className="input !py-2 font-mono text-xs"
                  value={coords?.[1] ?? ''} placeholder="28.6139"
                  onChange={(event) => setCoords([coords?.[0] ?? 0, Number(event.target.value)])}
                />
              </div>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <Crosshair className="h-3.5 w-3.5 text-cyan-600" />
              {gpsUsed ? 'GPS coordinates captured.' : coords ? 'Map location selected.' : 'No location selected yet.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-navy-900"><BrainCircuit className="h-4 w-4 text-cyan-600" /> What happens next</p>
            <ol className="mt-3 space-y-2 text-xs text-slate-600">
              <li>1. Text is analysed locally for keywords, urgency and category.</li>
              <li>2. Photos are classified by {modelStatus?.is_real_model ? 'a configured pretrained model' : 'a clearly labelled demo mode'}.</li>
              <li>3. Similar nearby reports are flagged for human review.</li>
              <li>4. You receive in-app updates as the status changes.</li>
            </ol>
            {modelStatus && !modelStatus.is_real_model && (
              <p className="mt-3 flex gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-700"><DemoBadge /> Image predictions are demo values, not real AI results.</p>
            )}
          </div>

          <button type="submit" className="btn-primary w-full !py-3.5 !text-base" disabled={submitting}>
            {submitting ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Submitting report…</> : <><Send className="h-4 w-4" /> Submit report</>}
          </button>
          <p className="text-center text-[11px] leading-relaxed text-slate-500">
            By submitting, you confirm the information is accurate to the best of your knowledge. Public map details never include your name or contact information.
          </p>
        </div>
      </form>
    </div>
  );
}
