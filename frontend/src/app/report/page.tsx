'use client';

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ReportForm } from '@/components/ReportForm';

export default function ReportPage() {
  return (
    <ProtectedRoute>
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-600">Citizen reporting</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-navy-900">Report a city problem</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Your report becomes a structured database record with a unique reference, a map location and transparent AI-assisted analysis.
          </p>
        </div>
      </div>
      <div className="container-page py-8">
        <ReportForm />
      </div>
    </ProtectedRoute>
  );
}
