import Link from 'next/link';
import {
  Apple,
  BellRing,
  Download,
  Lock,
  MapPin,
  ShieldCheck,
  Smartphone,
  Siren,
} from 'lucide-react';
import ShareAppButton from '@/components/ShareAppButton';

const APK_URL = '/downloads/homepulse-android.apk';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-teal-950 to-slate-900 text-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-base font-bold leading-tight">HomePulse</div>
            <div className="text-[11px] text-teal-200">Family Safety &amp; SOS</div>
          </div>
        </div>
        <Link
          href="/login"
          className="rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-medium text-white/90 transition hover:bg-white/10"
        >
          Admin Console →
        </Link>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-16 pt-10 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3.5 py-1 text-xs font-medium text-teal-200">
          <Lock className="h-3.5 w-3.5" /> 100% Ad-Free · Zero Data Selling · Privacy-First
        </div>

        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
          Jasoosi nahi, <span className="text-teal-400">Parivaar ki Dekhbhaal</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm text-slate-300 sm:text-base">
          Private family check-ins, shared family alarms, Safe Zones, Senior Simple Mode &amp;
          one-tap SOS — built to protect your battery and your privacy.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a
            href={APK_URL}
            download="HomePulse-Android.apk"
            className="inline-flex items-center gap-2.5 rounded-xl bg-teal-500 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-teal-500/25 transition hover:bg-teal-400"
          >
            <Download className="h-5 w-5" />
            Download Android (APK)
          </a>
          <Link
            href="/ios"
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <Apple className="h-5 w-5" />
            Download for iOS (Beta)
          </Link>
          <ShareAppButton />
        </div>

        <div className="mt-3 text-xs text-slate-400">
          Version <strong className="text-slate-200">v0.1.0 Beta</strong> · Android (arm64-v8a) &amp; iOS (CI IPA/TestFlight) · Live API:{' '}
          <code className="text-teal-300">homepulse.vibears.in</code>
        </div>

        <div className="mt-14 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: MapPin, title: 'On-Demand Ping', desc: 'Zero 24/7 spy tracking. Pause anytime with reason & see who viewed your pin.' },
            { icon: BellRing, title: 'Shared Alarms', desc: 'Send family reminders like heading home, meal time & medicine alerts.' },
            { icon: Siren, title: 'One-Tap SOS', desc: '3s countdown override, live FCM alerts, 112 dialer & offline SMS fallback.' },
            { icon: Smartphone, title: 'Senior Mode', desc: 'Oversized, high-contrast 3-button safety screen in English & Hindi.' },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur"
              >
                <Icon className="h-5 w-5 text-teal-400" />
                <h2 className="mt-3 text-sm font-bold text-white">{f.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{f.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mx-auto mt-12 max-w-2xl rounded-2xl border border-white/10 bg-slate-900/60 p-6 text-left">
          <h3 className="text-sm font-bold text-white">Quick Install Steps (Android Beta)</h3>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs text-slate-300">
            <li>Tap <strong>Download Android App (APK)</strong> above on your Android phone.</li>
            <li>When prompted, tap <strong>Settings → Allow from this source</strong> (required for beta APKs outside Play Store).</li>
            <li>Install <strong>HomePulse</strong>, sign in, and follow the 3-step permission setup.</li>
          </ol>
          <p className="mt-3 text-[11px] text-slate-400">
            Disclaimer: HomePulse does not replace 112 / 911 / 999 emergency services.
          </p>
        </div>
      </main>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-slate-400">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-5 px-6">
          <Link href="/privacy" className="hover:text-teal-300">Privacy Policy</Link>
          <Link href="/terms" className="hover:text-teal-300">Terms of Service</Link>
          <Link href="/delete-account" className="hover:text-teal-300">Delete Account &amp; Data</Link>
          <Link href="/ios" className="hover:text-teal-300">iOS Beta</Link>
          <Link href="/login" className="hover:text-teal-300">Admin Console</Link>
        </div>
      </footer>
    </div>
  );
}
