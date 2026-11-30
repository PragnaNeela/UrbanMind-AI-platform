import { AlertCircle, LoaderCircle } from 'lucide-react';

export function LoadingState({ label = 'Loading data…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-white/60 px-6 py-14 text-slate-500">
      <LoaderCircle className="h-7 w-7 animate-spin text-cyan-500" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-6 py-12 text-center">
      <AlertCircle className="h-7 w-7 text-red-500" />
      <div>
        <p className="font-semibold text-red-700">Unable to load data</p>
        <p className="mt-1 max-w-md text-sm text-red-600/80">{message}</p>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="btn-outline !py-1.5 !text-xs">Try again</button>
      )}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 px-6 py-12 text-center">
      <p className="font-semibold text-navy-900">{title}</p>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
    </div>
  );
}
