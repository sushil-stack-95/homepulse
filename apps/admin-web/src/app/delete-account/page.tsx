import Link from 'next/link';
import { ShieldCheck, Trash2 } from 'lucide-react';

export default function DeleteAccountPage() {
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
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 text-red-700">
            <Trash2 className="h-5 w-5" />
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900">Delete Account &amp; Data</h1>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">Option 1: Delete Directly Inside the App (Instant)</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Open the <strong>HomePulse</strong> mobile app and sign in.</li>
            <li>Go to <strong>Profile → Delete My Account (30d Grace)</strong>.</li>
            <li>Your active sessions are revoked immediately and your profile is removed from all family circles.</li>
          </ol>
          <p className="text-xs text-slate-500">
            Note: If you own an active family circle with other members, transfer ownership first before deleting.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">Option 2: Request Deletion via Email</h2>
          <p>
            If you no longer have access to the app, email{' '}
            <a href="mailto:privacy@homepulse.vibears.in?subject=Delete%20My%20HomePulse%20Account" className="font-semibold text-teal-700 underline">
              privacy@homepulse.vibears.in
            </a>{' '}
            from your registered email address with subject <strong>&ldquo;Delete My HomePulse Account&rdquo;</strong>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">What Gets Deleted &amp; Retention</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Immediately:</strong> Login sessions, push tokens, sharing status, and family memberships.</li>
            <li><strong>After 30-day recovery window (or earlier on GDPR/DPDP purge request):</strong> Permanently erased/anonymized profile, device metadata, location history, alarms, medicine reminders, and transparency logs.</li>
            <li><strong>Legally retained (anonymized):</strong> Financial tax/invoice ledger rows required by accounting laws without personal contact details.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
