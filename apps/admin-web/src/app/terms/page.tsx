import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-teal-700" /> HomePulse
          </Link>
          <Link href="/" className="text-xs font-medium text-teal-700 hover:underline">← Back Home</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-10 text-sm leading-relaxed">
        <h1 className="text-3xl font-extrabold text-slate-900">Terms of Service</h1>
        <p className="text-xs text-slate-500">Last updated: December 20, 2026</p>

        <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <strong>Important Emergency Disclaimer:</strong> HomePulse is a family coordination and personal check-in
          tool. It does <strong>NOT</strong> replace official emergency services (<strong>112</strong> India/EU ·{' '}
          <strong>911</strong> US/Canada · <strong>999</strong> UK). In life-threatening emergencies, always call local
          emergency services directly.
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">1. Mutual Consent &amp; Anti-Stalking Policy</h2>
          <p>
            HomePulse may only be used with the knowledge and mutual consent of every adult member in your family circle.
            Covert installation, stalking, harassment, or abuse of loud alarms will result in immediate account
            suspension. Any adult member may leave a circle at any time.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">2. Medicine Reminders</h2>
          <p>
            Medicine reminders are provided strictly for convenience and do <strong>not</strong> constitute medical advice,
            diagnosis, or treatment. Always consult a qualified healthcare professional.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">3. Plans, Fair-Use SMS Quotas &amp; Billing</h2>
          <p>
            Free, Plus, Pro, and Care Pass subscriptions include clear fair-use Cloud SMS/Call quotas to prevent network
            abuse. Store subscriptions (Google Play / Apple App Store) renew automatically until cancelled in your store
            account settings.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">4. Service Limitations</h2>
          <p>
            Location pings, Safe Zone alerts, and push notifications depend on OS battery policies (e.g., Xiaomi/Samsung
            Android OEM restrictions and iOS silent-push throttling), GPS signal, and mobile connectivity.
          </p>
        </section>
      </main>
    </div>
  );
}
