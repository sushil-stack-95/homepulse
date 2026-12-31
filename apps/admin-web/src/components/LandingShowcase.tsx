'use client';

import { useState } from 'react';
import {
  BatteryCharging,
  BellRing,
  CheckCircle2,
  ChevronDown,
  MapPin,
  PhoneCall,
  Pill,
  ShieldCheck,
  Siren,
  Volume2,
} from 'lucide-react';

type PreviewTab = 'map' | 'alarms' | 'senior';

const PREVIEW_TABS: Array<{ id: PreviewTab; label: string }> = [
  { id: 'map', label: 'Family Map' },
  { id: 'alarms', label: 'Shared Alarms' },
  { id: 'senior', label: 'Senior Mode' },
];

export function HeroPhoneShowcase() {
  const [tab, setTab] = useState<PreviewTab>('map');

  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      {/* Ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[3rem] bg-gradient-to-tr from-teal-500/25 via-emerald-400/15 to-cyan-400/20 blur-2xl"
      />

      {/* Mode Switcher Pills */}
      <div className="relative mb-4 flex items-center justify-center gap-1 rounded-full border border-white/15 bg-slate-900/80 p-1 backdrop-blur">
        {PREVIEW_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition ${
              tab === t.id
                ? 'bg-teal-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Phone Frame */}
      <div className="relative rounded-[2.4rem] border-[6px] border-slate-800 bg-slate-950 p-2 shadow-2xl shadow-black/60">
        {/* Top notch */}
        <div className="mx-auto mb-2 flex h-5 w-24 items-center justify-center rounded-full bg-slate-900">
          <div className="h-1.5 w-10 rounded-full bg-slate-700" />
        </div>

        {/* Screen */}
        <div className="min-h-[430px] overflow-hidden rounded-[1.8rem] bg-slate-50 text-slate-900">
          {/* App Header */}
          <div className="flex items-center justify-between bg-teal-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-200" />
              <span className="text-xs font-bold">Sharma Family</span>
            </div>
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium">
              All Safe
            </span>
          </div>

          {tab === 'map' && (
            <div className="space-y-3 p-3.5">
              {/* Stylized Safe Zone Map */}
              <div className="relative h-48 overflow-hidden rounded-2xl border border-teal-200/80 bg-gradient-to-br from-emerald-50 via-teal-50 to-sky-100">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-40"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                />
                {/* Roads */}
                <div className="absolute left-0 right-0 top-1/2 h-2 -rotate-12 bg-white/80" />
                <div className="absolute bottom-0 top-0 left-1/3 w-2 rotate-6 bg-white/80" />

                {/* Home Safe Zone circle */}
                <div className="absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-dashed border-teal-500 bg-teal-500/15">
                  <span className="hp-ping-slow absolute h-16 w-16 rounded-full bg-teal-400/40" />
                  <div className="relative flex flex-col items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <span className="mt-1 rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-bold text-teal-900 shadow-sm">
                      Home Safe Zone
                    </span>
                  </div>
                </div>

                {/* Member Pin */}
                <div className="absolute right-4 top-4 rounded-full bg-white px-2 py-0.5 text-[9px] font-semibold text-emerald-700 shadow">
                  Live On-Demand
                </div>
              </div>

              {/* Member Roster */}
              <div className="space-y-2">
                {[
                  { name: 'Maa (Sunita)', status: 'At Home · 2m ago', battery: '82%', dot: 'bg-emerald-500' },
                  { name: 'Papa (Rajesh)', status: 'Paused · Office meeting', battery: '64%', dot: 'bg-amber-500' },
                  { name: 'Aarav (You)', status: 'At Home · Just now', battery: '91%', dot: 'bg-teal-500' },
                ].map((m) => (
                  <div
                    key={m.name}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${m.dot}`} />
                      <div>
                        <div className="text-[11px] font-bold text-slate-900">{m.name}</div>
                        <div className="text-[10px] text-slate-500">{m.status}</div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-600">
                      <BatteryCharging className="h-3 w-3 text-emerald-600" />
                      {m.battery}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <div className="flex-1 rounded-xl bg-teal-700 py-2 text-center text-[11px] font-semibold text-white">
                  Request Ping
                </div>
                <div className="flex-1 rounded-xl border border-slate-300 bg-white py-2 text-center text-[11px] font-semibold text-slate-700">
                  Pause Sharing
                </div>
              </div>
            </div>
          )}

          {tab === 'alarms' && (
            <div className="space-y-3 p-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Today&apos;s Family Care
              </div>

              <div className="rounded-2xl border border-teal-200 bg-teal-50 p-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-white">
                      <Pill className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">BP Medicine · Maa</div>
                      <div className="text-[10px] text-slate-600">8:00 AM · 1 tablet after breakfast</div>
                    </div>
                  </div>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <BellRing className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Heading Home Soon</div>
                    <div className="text-[10px] text-slate-500">Sent to 3 members · 6:30 PM</div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-white">
                      <Volume2 className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">Ring Family Phone</div>
                      <div className="text-[10px] text-amber-900/80">
                        Helpful when phone is on silent at home
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 rounded-xl bg-amber-500 py-1.5 text-center text-[11px] font-bold text-slate-950">
                  Ring Papa&apos;s Phone
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center text-[10px] text-slate-500">
                Respects family quiet hours &amp; per-user alarm consent.
              </div>
            </div>
          )}

          {tab === 'senior' && (
            <div className="flex flex-col gap-3 p-4">
              <div className="text-center">
                <div className="text-xs font-bold text-slate-900">सरल सुरक्षा स्क्रीन (Senior Mode)</div>
                <div className="text-[10px] text-slate-500">Big buttons · High contrast · EN / हिन्दी</div>
              </div>

              <div className="rounded-2xl bg-emerald-600 px-4 py-5 text-center text-white shadow">
                <CheckCircle2 className="mx-auto mb-1 h-6 w-6" />
                <div className="text-sm font-extrabold">मैं ठीक हूँ · I Am Safe</div>
                <div className="text-[10px] text-emerald-100">One tap notifies everyone</div>
              </div>

              <div className="rounded-2xl bg-teal-700 px-4 py-5 text-center text-white shadow">
                <PhoneCall className="mx-auto mb-1 h-6 w-6" />
                <div className="text-sm font-extrabold">परिवार को कॉल · Call Family</div>
                <div className="text-[10px] text-teal-100">Quick dial primary contact</div>
              </div>

              <div className="rounded-2xl bg-red-600 px-4 py-5 text-center text-white shadow-lg shadow-red-600/30">
                <Siren className="mx-auto mb-1 h-6 w-6" />
                <div className="text-sm font-extrabold">आपातकाल · SOS (112)</div>
                <div className="text-[10px] text-red-100">3s cancel guard before alert</div>
              </div>
            </div>
          )}
        </div>

        {/* Home indicator */}
        <div className="mx-auto mt-2.5 h-1 w-24 rounded-full bg-slate-700" />
      </div>
    </div>
  );
}

const FAQ_ITEMS = [
  {
    q: 'Is HomePulse a secret spy or tracking app?',
    a: 'No. HomePulse is built strictly on mutual consent. Every member sees when they are sharing, can pause anytime with a short reason, and can view an audit log of who checked their pin. Even HomePulse internal admins are blocked from viewing live GPS coordinates.',
  },
  {
    q: 'Will it drain my phone battery?',
    a: 'No. Instead of aggressive 24/7 GPS polling, HomePulse focuses on battery-friendly on-demand check-ins, Safe Zone events, and smart permission readiness guidance (including tips for Xiaomi, Samsung, OnePlus, and Oppo battery settings).',
  },
  {
    q: 'How does One-Tap SOS work right now in the Beta?',
    a: 'Pressing SOS starts a 3-second countdown (so accidental taps can be cancelled), sends high-priority push alerts to your active family members, and offers an instant emergency dialer (112 in India/EU, 911 in US/Canada, 999 in UK). Offline SMS backup is planned for a future release once carrier gateways go live.',
  },
  {
    q: 'Is HomePulse free and ad-free?',
    a: 'Yes — the Beta is completely free and 100% ad-free. We never sell family location data to advertisers or third-party data brokers.',
  },
  {
    q: 'Can I remove my data or leave a family anytime?',
    a: 'Yes. You can leave a family directly inside the app or request complete account & data deletion from our Delete Account page at any time.',
  },
  {
    q: 'When will Google Play Store & iPhone (iOS) be available?',
    a: 'Right now the Android Beta APK is available for direct download. Google Play Closed Testing and iOS TestFlight will open next once beta testing wraps up.',
  },
];

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div
            key={item.q}
            className={`overflow-hidden rounded-2xl border transition ${
              isOpen
                ? 'border-teal-500/50 bg-slate-900/90'
                : 'border-white/10 bg-slate-900/50 hover:border-white/20'
            }`}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="text-sm font-semibold text-white">{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-teal-400 transition-transform ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {isOpen && (
              <div className="border-t border-white/10 px-5 pb-4 pt-3 text-xs leading-relaxed text-slate-300">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
