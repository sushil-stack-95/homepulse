'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, BarChart3, CheckSquare, ShieldCheck, Users } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';

interface FinanceSummary {
  currency: string;
  mrrPaidOnly: number;
  netRevenue: number;
  operatingProfit: number;
  activePaidFamilies: number;
  grantedOrTrialFamilies: number;
  atRiskSubscriptions: number;
}

export default function OverviewPage() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<FinanceSummary>('/v1/admin/finance/summary?currency=INR').catch(() => null),
      apiFetch<unknown[]>('/v1/admin/approvals?status=pending').catch(() => []),
    ])
      .then(([s, a]) => {
        setSummary(s);
        setPendingApprovals(Array.isArray(a) ? a.length : 0);
      })
      .catch((err) => setError((err as Error).message));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">HomePulse Operations Overview</h1>
        <p className="text-sm text-slate-500">
          Privacy-first family safety platform · RBAC, Plan Grants & Finance control center
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Paid MRR (Excl. Grants)</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {summary ? formatMoney(summary.mrrPaidOnly, summary.currency) : '—'}
          </div>
          <div className="mt-1 text-xs text-teal-700">Active paid families only</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Active Paid Families</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {summary?.activePaidFamilies ?? '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Granted / Trial: {summary?.grantedOrTrialFamilies ?? 0}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Operating Profit (MTD)</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {summary ? formatMoney(summary.operatingProfit, summary.currency) : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">Net Rev − SMS − Fixed OpEx</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Pending Approvals</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">{pendingApprovals}</div>
          <div className="mt-1 text-xs text-slate-500">Maker-checker queue</div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          { href: '/users', title: 'User Lifecycle', desc: 'Activate, deactivate, suspend, remove & reveal PII', icon: Users },
          { href: '/families', title: 'Families & Plan Grants', desc: 'Add/remove members & grant Plus/Pro or SMS credits', icon: ShieldCheck },
          { href: '/finance', title: 'Finance Dashboard', desc: 'MRR, P&L, SMS margin, ledger, payouts & refunds', icon: BarChart3 },
          { href: '/approvals', title: 'Approvals Queue', desc: 'Review high-value refunds, >90d grants & purges', icon: CheckSquare },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-xl border border-slate-200 bg-white p-5 transition hover:border-teal-500 hover:shadow-md"
            >
              <Icon className="h-5 w-5 text-teal-700" />
              <div className="mt-3 flex items-center justify-between font-semibold text-slate-900">
                {card.title}
                <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-teal-700" />
              </div>
              <p className="mt-1 text-xs text-slate-500">{card.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
