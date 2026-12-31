'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { AdminSession, apiFetch, setStoredSession } from '@/lib/api';
import { PasswordInput } from '@/components/PasswordInput';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ accessToken: string; admin: AdminSession }>(
        '/v1/admin/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            totpCode: totpCode.trim() || undefined,
          }),
        },
      );
      setStoredSession(res.accessToken, res.admin);
      router.push('/overview');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 px-4">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        <Link
          href="/"
          aria-label="Close login and return home"
          title="Back to Home"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </Link>
        <div className="mb-6 flex items-center gap-3 pr-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">HomePulse Admin</h1>
            <p className="text-xs text-slate-500">RBAC · Family Ops · Finance Console</p>
          </div>
        </div>

        <div className="mb-5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-800">
          Privacy Guardrail Active: <strong>Zero live GPS access</strong> for all internal admin roles.
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Admin Email</label>
            <input
              type="email"
              required
              placeholder="admin@homepulse.app"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              TOTP MFA Code (6 digits)
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tracking-widest focus:border-teal-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {loading ? 'Signing in...' : 'Sign In Securely'}
          </button>
        </form>

        <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
          Looking for the mobile app?{' '}
          <a href="/downloads/homepulse-android.apk" download="HomePulse-Android.apk" className="font-semibold text-teal-700 hover:underline">
            Download Android APK
          </a>
        </div>
      </div>
    </div>
  );
}
