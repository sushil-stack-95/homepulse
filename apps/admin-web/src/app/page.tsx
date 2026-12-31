import Link from 'next/link';
import {
  Activity,
  Apple,
  BatteryCharging,
  BellRing,
  Check,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileHeart,
  Globe,
  HeartHandshake,
  Home,
  Lock,
  MapPin,
  Minus,
  PauseCircle,
  Pill,
  ShieldCheck,
  Siren,
  Smartphone,
  UserCheck,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import ShareAppButton from '@/components/ShareAppButton';
import { FaqAccordion, HeroPhoneShowcase } from '@/components/LandingShowcase';

const APK_URL = '/downloads/homepulse-android.apk';

const FEATURES = [
  {
    icon: MapPin,
    accent: 'from-teal-500/20 to-emerald-500/10 text-teal-300 border-teal-400/20',
    title: 'On-Demand Check-In Ping',
    desc: 'Skip creepy 24/7 tracking. Request a quick check-in when you need peace of mind, and pause sharing anytime with a clear reason.',
  },
  {
    icon: Home,
    accent: 'from-cyan-500/20 to-sky-500/10 text-cyan-300 border-cyan-400/20',
    title: 'Smart Safe Zones',
    desc: 'Set circles around Home, School, or Office. Get gentle arrival & departure alerts powered by open, privacy-friendly maps.',
  },
  {
    icon: Pill,
    accent: 'from-indigo-500/20 to-violet-500/10 text-indigo-300 border-indigo-400/20',
    title: 'Medicine & Meal Alarms',
    desc: 'Send shared family reminders with custom times and dosage notes — perfect for daily tablets, school pickup, or heading home.',
  },
  {
    icon: Volume2,
    accent: 'from-amber-500/20 to-orange-500/10 text-amber-300 border-amber-400/20',
    title: 'Ring Family Phone',
    desc: 'Can’t reach someone whose phone is on silent at home? Trigger a respectful ring alert with per-member consent settings.',
  },
  {
    icon: Siren,
    accent: 'from-rose-500/20 to-red-500/10 text-rose-300 border-rose-400/20',
    title: 'One-Tap SOS Guard',
    desc: '3-second countdown prevents accidental triggers, fires high-priority push alerts to active members, and dials 112 / 911 / 999.',
  },
  {
    icon: Smartphone,
    accent: 'from-emerald-500/20 to-green-500/10 text-emerald-300 border-emerald-400/20',
    title: 'Senior Simple Mode',
    desc: 'An oversized, high-contrast 3-button screen in English & हिन्दी built specially for parents and grandparents.',
  },
  {
    icon: FileHeart,
    accent: 'from-pink-500/20 to-rose-500/10 text-pink-300 border-pink-400/20',
    title: 'Offline Medical Card',
    desc: 'Keep blood group, allergies, and emergency contacts handy right on the device so responders can read them quickly.',
  },
  {
    icon: Eye,
    accent: 'from-slate-500/20 to-slate-400/10 text-slate-200 border-white/15',
    title: 'Transparency Audit Log',
    desc: 'Every member can see who viewed their pin and when — turning safety into mutual trust, never one-sided surveillance.',
  },
];

const COMPARISON_ROWS: Array<{
  feature: string;
  homepulse: 'yes' | 'no' | string;
  others: 'yes' | 'no' | 'partial' | string;
}> = [
  { feature: '100% Ad-Free & Zero Data Selling', homepulse: 'yes', others: 'no' },
  { feature: 'Internal Admin Blocked from Live GPS', homepulse: 'yes', others: 'no' },
  { feature: 'Pause Sharing Anytime with Reason', homepulse: 'yes', others: 'partial' },
  { feature: '"Who Viewed My Pin" Transparency Log', homepulse: 'yes', others: 'no' },
  { feature: 'Owner Approval for New Family Members', homepulse: 'yes', others: 'partial' },
  { feature: 'Bilingual Senior Simple Mode (EN / हिन्दी)', homepulse: 'yes', others: 'no' },
  { feature: 'Shared Medicine & Care Reminders', homepulse: 'yes', others: 'no' },
  { feature: 'Battery-Friendly On-Demand Approach', homepulse: 'yes', others: 'no' },
];

function StatusIcon({ value }: { value: 'yes' | 'no' | 'partial' | string }) {
  if (value === 'yes') {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
        <Check className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (value === 'partial') {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/15 text-amber-300">
        <Minus className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-rose-500/15 text-rose-300">
      <X className="h-3.5 w-3.5" />
    </span>
  );
}

export default function HomePage() {
  return (
    <div id="top" className="min-h-screen bg-slate-950 text-white selection:bg-teal-500 selection:text-slate-950">
      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 shadow-lg shadow-teal-500/20">
              <ShieldCheck className="h-5 w-5 text-slate-950" />
            </div>
            <div>
              <div className="text-base font-extrabold leading-tight tracking-tight">HomePulse</div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-teal-300">
                Family Safety &amp; Care
              </div>
            </div>
          </a>

          <nav className="hidden items-center gap-6 text-xs font-medium text-slate-300 md:flex">
            <a href="#features" className="transition hover:text-white">Features</a>
            <a href="#how-it-works" className="transition hover:text-white">How It Works</a>
            <a href="#privacy" className="transition hover:text-white">Privacy</a>
            <a href="#compare" className="transition hover:text-white">Compare</a>
            <a href="#faq" className="transition hover:text-white">FAQ</a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={APK_URL}
              download="HomePulse-Android.apk"
              className="hidden items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-teal-400 sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              Get APK
            </a>
            <Link
              href="/login"
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
            >
              Admin →
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* HERO SECTION */}
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="hp-grid-bg pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-[480px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-b from-teal-500/25 via-emerald-600/10 to-transparent blur-3xl"
          />

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 sm:px-6 lg:grid-cols-12 lg:pb-24 lg:pt-16">
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3.5 py-1.5 text-xs font-semibold text-teal-200">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Android Beta v0.1.0 Live · 100% Free &amp; Ad-Free
              </div>

              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                Jasoosi nahi,{' '}
                <span className="bg-gradient-to-r from-teal-300 via-emerald-300 to-cyan-300 bg-clip-text text-transparent">
                  Parivaar ki Dekhbhaal
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Private family check-ins, Safe Zones, shared medicine alarms, Senior Simple Mode
                (English &amp; हिन्दी), and one-tap SOS — designed to respect your{' '}
                <strong className="text-white">privacy</strong> and protect your{' '}
                <strong className="text-white">battery</strong>.
              </p>

              {/* Primary CTAs */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href={APK_URL}
                  download="HomePulse-Android.apk"
                  className="inline-flex items-center gap-2.5 rounded-xl bg-teal-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-teal-500/25 transition hover:-translate-y-0.5 hover:bg-teal-400"
                >
                  <Download className="h-5 w-5" />
                  Download Android (APK)
                </a>
                <Link
                  href="/ios"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-white/15"
                >
                  <Apple className="h-5 w-5" />
                  iOS Beta Info
                </Link>
              </div>

              <div className="mt-3">
                <ShareAppButton />
              </div>

              {/* Micro trust badges */}
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-teal-400" /> Zero Data Selling
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" /> Battery Friendly
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-cyan-400" /> English &amp; हिन्दी
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <HeartHandshake className="h-3.5 w-3.5 text-rose-300" /> Mutual Consent First
                </span>
              </div>
            </div>

            {/* Right Interactive Phone Preview */}
            <div className="lg:col-span-5">
              <HeroPhoneShowcase />
              <p className="mt-4 text-center text-[11px] text-slate-400">
                Interactive preview — tap tabs above to explore app modes
              </p>
            </div>
          </div>
        </section>

        {/* TRUST STATS BAR */}
        <section className="border-b border-white/10 bg-slate-900/60">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-8 sm:px-6 lg:grid-cols-4">
            {[
              { value: '0', label: 'Ads or Data Brokers', sub: 'Your family is never the product' },
              { value: '3 sec', label: 'SOS Cancel Guard', sub: 'Prevents accidental emergency taps' },
              { value: 'EN / HI', label: 'Bilingual Senior Mode', sub: 'Built for parents & elders' },
              { value: '100%', label: 'Consent-Controlled', sub: 'Pause or leave anytime' },
            ].map((s) => (
              <div key={s.label} className="text-center lg:text-left">
                <div className="text-2xl font-extrabold tracking-tight text-teal-300 sm:text-3xl">
                  {s.value}
                </div>
                <div className="mt-0.5 text-xs font-bold text-white">{s.label}</div>
                <div className="text-[11px] text-slate-400">{s.sub}</div>
              </div>
            ))}
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-teal-400">
              Everything Your Family Needs
            </div>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Calm coordination, not constant surveillance
            </h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Practical everyday care tools crafted for Indian and global families — lightweight,
              reliable, and easy enough for grandparents to use on day one.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="group rounded-2xl border border-white/10 bg-slate-900/60 p-5 transition hover:-translate-y-0.5 hover:border-teal-500/40 hover:bg-slate-900"
                >
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border bg-gradient-to-br ${f.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-white">{f.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="border-y border-white/10 bg-slate-900/40 py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <div className="text-xs font-bold uppercase tracking-widest text-teal-400">
                Simple 3-Step Setup
              </div>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Set up your family circle in 2 minutes
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  icon: Users,
                  title: 'Create Your Family',
                  desc: 'Install HomePulse, sign in, and create a private family space in one tap — you stay the owner.',
                },
                {
                  step: '02',
                  icon: UserCheck,
                  title: 'Invite & Approve Members',
                  desc: 'Share your invite code on WhatsApp. Every join request waits for owner approval — no strangers ever.',
                },
                {
                  step: '03',
                  icon: Activity,
                  title: 'Stay Connected, Respectfully',
                  desc: 'Add Safe Zones, set medicine reminders, check readiness scores, and keep SOS ready for emergencies.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="relative rounded-2xl border border-white/10 bg-slate-950/80 p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-3xl font-black text-white/10">{item.step}</span>
                    </div>
                    <h3 className="mt-4 text-base font-bold text-white">{item.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* PRIVACY PROMISE SPOTLIGHT */}
        <section id="privacy" className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-20">
          <div className="relative overflow-hidden rounded-3xl border border-teal-500/30 bg-gradient-to-br from-teal-950 via-slate-900 to-slate-950 p-8 sm:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl"
            />
            <div className="relative grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-200">
                  <ShieldCheck className="h-3.5 w-3.5" /> Built-In Privacy Guardrail
                </div>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  Even our own team can&apos;t see your live GPS.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Privacy isn&apos;t a marketing line — it&apos;s enforced in our backend
                  permissions. Internal support roles have zero live location access, and every
                  administrative action is recorded in an append-only audit log.
                </p>
                <div className="mt-6 flex flex-wrap gap-3 text-xs">
                  <Link
                    href="/privacy"
                    className="rounded-lg bg-teal-500 px-4 py-2 font-bold text-slate-950 transition hover:bg-teal-400"
                  >
                    Read Privacy Policy
                  </Link>
                  <Link
                    href="/delete-account"
                    className="rounded-lg border border-white/20 px-4 py-2 font-semibold text-white transition hover:bg-white/10"
                  >
                    Account &amp; Data Deletion
                  </Link>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
                {[
                  { icon: EyeOff, title: 'Zero Admin Live GPS', desc: 'Hard-blocked in backend RBAC permissions.' },
                  { icon: PauseCircle, title: 'Pause Anytime', desc: 'Step away with a short note — no secret lock-ins.' },
                  { icon: Lock, title: 'Zero Data Brokers', desc: 'No ads, no telemetry resale, no hidden profiles.' },
                  { icon: CheckCircle2, title: 'Full Control', desc: 'Leave a family or delete your data whenever you want.' },
                ].map((p) => {
                  const Icon = p.icon;
                  return (
                    <div
                      key={p.title}
                      className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 backdrop-blur"
                    >
                      <Icon className="h-5 w-5 text-teal-400" />
                      <div className="mt-2.5 text-sm font-bold text-white">{p.title}</div>
                      <div className="mt-1 text-xs text-slate-400">{p.desc}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* COMPARISON TABLE */}
        <section id="compare" className="mx-auto max-w-5xl px-5 pb-16 sm:px-6 lg:pb-20">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-teal-400">
              Why Families Switch
            </div>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              HomePulse vs typical tracking apps
            </h2>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs sm:text-sm">
                <thead className="border-b border-white/10 bg-slate-900 text-slate-300">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Feature / Principle</th>
                    <th className="px-5 py-4 text-center font-bold text-teal-300">HomePulse</th>
                    <th className="px-5 py-4 text-center font-semibold text-slate-400">Typical Apps</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5 text-slate-200">{row.feature}</td>
                      <td className="px-5 py-3.5 text-center">
                        <StatusIcon value={row.homepulse} />
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <StatusIcon value={row.others} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* WHO IT'S FOR */}
        <section className="border-t border-white/10 bg-slate-900/40 py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <div className="text-xs font-bold uppercase tracking-widest text-teal-400">
                Built For Real Life
              </div>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Designed for every generation at home
              </h2>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                {
                  emoji: '👵',
                  title: 'Parents & Senior Citizens',
                  desc: 'Large Hindi/English buttons, one-tap "I Am Safe", medicine alarms with dosage notes, and an offline medical card.',
                },
                {
                  emoji: '👨‍👩‍👧',
                  title: 'Working Families & Kids',
                  desc: 'Safe Zone enter/exit alerts for Home & School, quiet-hour respect, and battery-friendly check-ins during busy commutes.',
                },
                {
                  emoji: '🤝',
                  title: 'Caregivers & Roommates',
                  desc: 'Coordinate smoothly without awkward constant calls — send a "Heading Home" ping or gently ring a misplaced silent phone.',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-2xl border border-white/10 bg-slate-950/70 p-6"
                >
                  <div className="text-3xl">{card.emoji}</div>
                  <h3 className="mt-3 text-base font-bold text-white">{card.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-5 py-16 sm:px-6 lg:py-20">
          <div className="mb-10 text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-teal-400">
              Frequently Asked Questions
            </div>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Honest answers before you install
            </h2>
          </div>
          <FaqAccordion />
        </section>

        {/* INSTALL STEPS + FINAL CTA */}
        <section className="mx-auto max-w-5xl px-5 pb-20 sm:px-6">
          <div className="rounded-3xl border border-teal-500/30 bg-gradient-to-br from-slate-900 via-teal-950/70 to-slate-900 p-8 sm:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Ready to try HomePulse Beta with your family?
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Quick 3-step Android beta install — share feedback or screenshots anytime at{' '}
                  <a
                    href="mailto:support@sushilkumar.tech"
                    className="font-semibold text-teal-300 hover:underline"
                  >
                    support@sushilkumar.tech
                  </a>.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href={APK_URL}
                    download="HomePulse-Android.apk"
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-teal-500/20 transition hover:bg-teal-400"
                  >
                    <Download className="h-4 w-4" />
                    Download Android (APK)
                  </a>
                  <Link
                    href="/ios"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
                  >
                    <Apple className="h-4 w-4" />
                    iOS Beta Info
                  </Link>
                </div>

                <div className="mt-3">
                  <ShareAppButton />
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 lg:col-span-6">
                <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                  <BellRing className="h-4 w-4 text-teal-400" />
                  Quick Install Steps (Android Beta)
                </h3>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-slate-300">
                  <li>
                    Tap <strong>Download Android (APK)</strong> on your Android phone.
                  </li>
                  <li>
                    When prompted, tap <strong>Settings → Allow from this source</strong> (required
                    for beta APKs outside the Play Store).
                  </li>
                  <li>
                    Install <strong>HomePulse</strong>, sign in, and follow the 3-step permission &amp;
                    battery setup.
                  </li>
                </ol>
                <p className="mt-4 rounded-lg border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200/90">
                  <strong>Important:</strong> HomePulse is a family coordination tool and does not
                  replace 112 / 911 / 999 emergency services. SMS backup alerts are planned for a
                  future update; the current beta delivers push-based SOS alerts.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* MULTI-COLUMN FOOTER */}
      <footer className="border-t border-white/10 bg-slate-950 py-12 text-xs text-slate-400">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 text-white">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600">
                <ShieldCheck className="h-4 w-4 text-white" />
              </div>
              <span className="text-base font-extrabold">HomePulse</span>
            </div>
            <p className="mt-3 max-w-sm leading-relaxed text-slate-400">
              <em>&ldquo;Jasoosi nahi, Parivaar ki Dekhbhaal&rdquo;</em> — Privacy-first, ad-free,
              battery-friendly family safety and daily care coordination.
            </p>
            <p className="mt-3 text-[11px] text-slate-500">
              Support:{' '}
              <a href="mailto:support@sushilkumar.tech" className="text-teal-400 hover:underline">
                support@sushilkumar.tech
              </a>
            </p>
          </div>

          <div>
            <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-200">
              Product
            </div>
            <ul className="space-y-2">
              <li><a href="#features" className="hover:text-teal-300">Features</a></li>
              <li><a href="#how-it-works" className="hover:text-teal-300">How It Works</a></li>
              <li><a href="#compare" className="hover:text-teal-300">Comparison</a></li>
              <li><a href="#faq" className="hover:text-teal-300">FAQ</a></li>
              <li><Link href="/ios" className="hover:text-teal-300">iOS Beta Info</Link></li>
            </ul>
          </div>

          <div>
            <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-200">
              Trust &amp; Access
            </div>
            <ul className="space-y-2">
              <li><Link href="/privacy" className="hover:text-teal-300">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-teal-300">Terms of Service</Link></li>
              <li><Link href="/delete-account" className="hover:text-teal-300">Delete Account &amp; Data</Link></li>
              <li><Link href="/login" className="hover:text-teal-300">Admin Console</Link></li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-white/5 px-5 pt-6 text-[11px] text-slate-500 sm:px-6">
          <span>© 2027 HomePulse. Built with privacy first.</span>
          <span>v0.1.0 Beta · Android Live</span>
        </div>
      </footer>
    </div>
  );
}
