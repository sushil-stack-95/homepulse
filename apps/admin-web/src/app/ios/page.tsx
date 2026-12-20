import Link from 'next/link';
import { Apple, CheckCircle2, ShieldCheck } from 'lucide-react';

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
        <h1 className="text-3xl font-extrabold sm:text-4xl">iOS Beta Build &amp; Installation</h1>
        <p className="text-sm text-slate-300">
          Bundle ID: <code className="text-teal-300">com.homepulse.family</code> · Live API:{' '}
          <code className="text-teal-300">https://homepulse.vibears.in</code>
        </p>

        <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-5 text-sm text-amber-100">
          <strong>Apple Signing Requirement:</strong> Unlike Android APKs, iPhones block direct browser installs unless
          the <code className="text-amber-200">.ipa</code> is signed via <strong>Apple TestFlight / App Store</strong>{' '}
          (requires Apple Developer Program, $99/yr) or sideloaded via AltStore/Sideloadly on your own device.
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-6 space-y-3 text-sm text-slate-200">
          <h2 className="font-bold text-white flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-teal-400" /> Automated macOS Build Ready
          </h2>
          <p className="text-xs leading-relaxed text-slate-300">
            Our GitHub Actions macOS workflow (<code>.github/workflows/mobile-release.yml</code>) automatically compiles
            both:
          </p>
          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-300">
            <li><strong>iOS Unsigned <code>HomePulse-iOS.ipa</code></strong> (built on <code>macos-latest</code> with Xcode)</li>
            <li><strong>Android Release <code>arm64-v8a</code> APK (~20–25 MB)</strong> (built on <code>ubuntu-latest</code>)</li>
          </ul>
          <p className="text-xs text-slate-400">
            Once signed with Apple TestFlight or placed at <code>/downloads/homepulse-ios.ipa</code>, iPhone users can
            install directly from here.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            href="/downloads/homepulse-android.apk"
            download="HomePulse-Android.apk"
            className="rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-teal-400"
          >
            Download Android APK Instead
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
