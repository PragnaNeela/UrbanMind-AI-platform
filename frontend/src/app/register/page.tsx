'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, User as UserIcon } from 'lucide-react';
import { LogoMark } from '@/components/Logo';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function RegisterPage() {
  const router = useRouter();
  const { register, user, loading: authLoading } = useAuth();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && user) router.replace(user.role === 'admin' ? '/admin' : '/dashboard');
  }, [authLoading, user, router]);

  const update = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (form.password !== form.confirm) {
      setError('Passwords do not match');
      return;
    }
    if (!/[A-Z]/.test(form.password) || !/[a-z]/.test(form.password) || !/\d/.test(form.password)) {
      setError('Password must include upper and lower case letters and a number');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        full_name: form.full_name,
        email: form.email,
        password: form.password,
        phone: form.phone || undefined,
      });
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account');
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
              <h1 className="text-2xl font-extrabold text-navy-900">Create your account</h1>
              <p className="text-sm text-slate-500">Join citizens building a smarter city</p>
            </div>
          </div>

          <form onSubmit={submit} className="card space-y-4 p-7">
            {error && (
              <div className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
              </div>
            )}
            <div>
              <label className="label" htmlFor="full_name">Full name</label>
              <div className="relative">
                <UserIcon className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input id="full_name" required minLength={2} className="input !pl-11" value={form.full_name} onChange={update('full_name')} placeholder="Your name" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="email">Email address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input id="email" type="email" required className="input !pl-11" value={form.email} onChange={update('email')} placeholder="you@example.com" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="phone">Phone <span className="font-normal text-slate-400">(optional)</span></label>
              <input id="phone" className="input" value={form.phone} onChange={update('phone')} placeholder="+91 98765 43210" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="password">Password</label>
                <div className="relative">
                  <LockKeyhole className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                  <input id="password" type={showPassword ? 'text' : 'password'} required minLength={8} className="input !pl-11 !pr-10" value={form.password} onChange={update('password')} placeholder="8+ characters" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-3 text-slate-400" aria-label="Toggle password visibility">
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="confirm">Confirm password</label>
                <input id="confirm" type={showPassword ? 'text' : 'password'} required minLength={8} className="input" value={form.confirm} onChange={update('confirm')} placeholder="Repeat password" />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full !py-3" disabled={submitting}>
              {submitting ? 'Creating account…' : 'Create account'}
            </button>
            <p className="text-center text-sm text-slate-600">
              Already registered? <Link href="/login" className="font-semibold text-cyan-600 hover:underline">Sign in</Link>
            </p>
          </form>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-navy-950 lg:flex lg:flex-col lg:justify-center lg:px-16">
        <div className="grid-pattern absolute inset-0" />
        <div className="absolute -left-32 bottom-0 h-96 w-96 rounded-full bg-cyan-500/25 blur-[120px]" />
        <div className="relative text-white">
          <h2 className="max-w-lg text-4xl font-bold leading-tight">Your voice becomes city intelligence.</h2>
          <p className="mt-5 max-w-md text-slate-300">Register to submit reports, follow their status and receive updates when city teams take action.</p>
          <div className="mt-10 space-y-4">
            {['Report issues with photos and GPS', 'Track status from submission to resolution', 'See nearby reported problems on the city map'].map((text) => (
              <div key={text} className="flex items-center gap-3 text-sm text-slate-200">
                <CheckCircle2 className="h-5 w-5 text-cyan-400" /> {text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
