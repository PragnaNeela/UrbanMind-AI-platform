'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth';

export function ProtectedRoute({
  children,
  adminOnly = false,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    else if (!loading && user && adminOnly && user.role !== 'admin') router.replace('/dashboard');
  }, [loading, user, router, adminOnly]);

  if (loading) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-slate-500">
        <LoaderCircle className="h-8 w-8 animate-spin text-cyan-500" />
        <p className="text-sm">Checking your session…</p>
      </div>
    );
  }

  if (!user || (adminOnly && user.role !== 'admin')) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-center">
        <ShieldAlert className="h-10 w-10 text-amber-500" />
        <p className="font-semibold text-navy-900">Access restricted</p>
        <p className="text-sm text-slate-500">Redirecting you to an allowed page…</p>
      </div>
    );
  }

  return <>{children}</>;
}
