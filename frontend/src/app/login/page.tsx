'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from 'lucide-react';
import { LogoMark } from '@/components/Logo';
import { useAuth } from '@/lib/auth';
import { ApiError } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const { login, user, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [nextPath, setNextPath] = useState('/dashboard');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNextPath(params.get('next') || '/dashboard');
  }, []);

  useEffect(() => {
    if (!authLoading && user) router.replace(user.role === 'admin' && nextPath === '/dashboard' ? '/admin' : nextPath);
  }, [authLoading, user, router, nextPath]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      router.replace(loggedIn.role === 'admin' && nextPath === '/dashboard' ? '/admin' : nextPath);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <div className="flex items-center justify-center bg-mist px-4 py-14">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3">
            <LogoMark className="h-12 w-12" />
            <div>
              <h1 className="text-2xl font-extrabold text-navy-900">Welcome back</h1>
              <p className="text-sm text-slate-500">Sign in to your UrbanMind AI account</p>
            </div>
          </div>

          <form onSubmit={submit} className="card space-y-5 p-7">
            {error && (
              <div className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
              </div>
            )}
            <div>
              <label className="label" htmlFor="email">Email address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input id="email" type="email" required autoComplete="email" className="input !pl-11" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="label !mb-0" htmlFor="password">Password</label>
              </div>
              <div className="relative">
                <LockKeyhole className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input id="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" className="input !pl-11 !pr-11" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-3 text-slate-400 hover:text-navy-800" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <button type="submit" className="btn-primary w-full !py-3" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
            <p className="text-center text-sm text-slate-600">
              New here? <Link href="/register" className="font-semibold text-cyan-600 hover:underline">Create an account</Link>
            </p>
          </form>

          <div className="mt-5 rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-xs leading-relaxed text-cyan-900">
            <p className="flex items-center gap-1.5 font-bold"><Sparkles className="h-4 w-4" /> Demonstration accounts</p>
            <p className="mt-2">Admin: <code className="font-semibold">admin@urbanmind.demo</code> · Citizen: <code className="font-semibold">citizen1@urbanmind.demo</code></p>
            <p>Password for both: <code className="font-semibold">DemoPass123!</code> (available after demo data is seeded)</p>
          </div>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-navy-950 lg:block">
        <div className="grid-pattern absolute inset-0" />
        <div className="absolute -right-32 top-1/4 h-96 w-96 rounded-full bg-cyan-500/25 blur-[120px]" />
        <div className="relative flex h-full flex-col justify-center px-16 text-white">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">UrbanMind AI</p>
          <h2 className="mt-5 max-w-lg text-4xl font-bold leading-tight">Intelligence that turns complaints into city improvements.</h2>
          <p className="mt-5 max-w-md text-slate-300">Track every report, review AI predictions and watch trends emerge across neighbourhoods.</p>
          <div className="mt-12 grid max-w-lg grid-cols-3 gap-4 text-center">
            {[['AI', 'Assisted'], ['Map', 'Based'], ['Real', 'Database']].map(([a, b]) => (
              <div key={a} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-lg font-bold text-cyan-300">{a}</p>
                <p className="text-xs text-slate-400">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
