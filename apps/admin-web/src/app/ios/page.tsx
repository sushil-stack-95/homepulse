import Link from 'next/link';
import { Apple, Clock, ShieldCheck } from 'lucide-react';

export default function IosDownloadPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-teal-950 to-slate-900 text-white">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2 font-bold">
          <ShieldCheck className="h-5 w-5 text-teal-400" /> HomePulse
        </Link>
        <Link href="/" className="text-xs text-teal-200 hover:underline">← Back to Download</Link>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-12">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs">
          <Apple className="h-4 w-4" /> HomePulse for iOS (iPhone &amp; iPad)
        </div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">iOS Beta Coming Soon</h1>
        <p className="text-sm leading-relaxed text-slate-300">
          Our Android Beta is live and ready to test today. The iPhone &amp; iPad version will launch
          via <strong>Apple TestFlight</strong> once our iOS beta release opens.
        </p>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-6 space-y-3 text-sm text-slate-200">
          <h2 className="font-bold text-white flex items-center gap-2">
            <Clock className="h-4 w-4 text-teal-400" /> Why iPhone Takes a Little Longer
          </h2>
          <p className="text-xs leading-relaxed text-slate-300">
            Unlike Android, Apple only allows direct beta installs through <strong>TestFlight</strong>{' '}
            or the App Store after review. We&apos;re focused on making the Android beta rock-solid with
            families first before opening iOS TestFlight invites.
          </p>
          <p className="text-xs text-slate-400">
            Have an Android phone in the family? Download it today and help us shape HomePulse.
            Questions? Write to{' '}
            <a href="mailto:support@sushilkumar.tech" className="text-teal-300 hover:underline">
              support@sushilkumar.tech
            </a>.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            href="/downloads/homepulse-android.apk"
            download="HomePulse-Android.apk"
            className="rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-teal-400"
          >
            Download Android (APK)
          </a>
          <Link
            href="/"
            className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
          >
            Back to Home
          </Link>
        </div>
      </main>
    </div>
  );
}
