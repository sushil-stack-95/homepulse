import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export default function PrivacyPage() {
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
        <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
        <p className="text-xs text-slate-500">Last updated: December 20, 2026 · Applicable to HomePulse Android, iOS &amp; Web</p>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">1. Our Privacy Promise (Zero Ads, Zero Data Selling)</h2>
          <p>
            HomePulse is 100% ad-free and does <strong>not</strong> sell, rent, or broker your location, contacts, or
            health data to advertisers or third parties. Internal HomePulse staff and admins have <strong>zero access</strong> to
            your live GPS coordinates.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">2. Data We Collect</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Account Info:</strong> Name, email, optional phone number, country code, timezone &amp; language.</li>
            <li><strong>Location Data (Consent-Based):</strong> Collected only to power on-demand family check-in pings, Safe Zone alerts, Walk With Me trips, and Emergency SOS — including when the app is closed if you grant &ldquo;Always Allow&rdquo;. You can pause sharing anytime with a timer and reason.</li>
            <li><strong>Health / Medication Notes (GDPR Art. 9):</strong> Optional medicine reminders stored only with your explicit opt-in consent.</li>
            <li><strong>Device Readiness Metadata:</strong> OS version, permission states, and push token (used solely to deliver alerts and compute your Safety Readiness Score).</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">3. Security &amp; Retention</h2>
          <p>
            All data is encrypted in transit (TLS 1.3 / HTTPS) and encrypted at rest where supported. Location history is
            automatically purged based on your plan (Free: current pin only · Plus: 7 days · Pro: 30 days). Every
            family member ping is recorded in your immutable <em>&ldquo;Who Viewed My Location&rdquo;</em> transparency log.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">4. Your Rights (GDPR, CCPA &amp; India DPDP Act 2023)</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Export Your Data:</strong> Available in-app under Profile → Export My Data (GDPR Art. 20).</li>
            <li><strong>Delete Account &amp; All Data:</strong> Available in-app or at <Link href="/delete-account" className="font-semibold text-teal-700 underline">/delete-account</Link>.</li>
            <li><strong>Children&rsquo;s Privacy:</strong> Self-registration is restricted to 18+ adults during beta; verifiable parental consent is required for minors.</li>
            <li><strong>Grievance Officer (India DPDP Act):</strong> Contact <a href="mailto:privacy@homepulse.vibears.in" className="font-semibold text-teal-700 underline">privacy@homepulse.vibears.in</a>.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
