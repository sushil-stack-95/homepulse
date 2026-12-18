'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { API_BASE, apiFetch, formatMoney, getStoredToken } from '@/lib/api';

interface SummaryData {
  currency: string;
  period: string;
  grossBookings: number;
  taxesWithheld: number;
  storeFees: number;
  refunds: number;
  netRevenue: number;
  mrrPaidOnly: number;
  arr: number;
  variableSmsCost: number;
  fixedOpEx: number;
  operatingProfit: number;
  marginPct: number;
  activePaidFamilies: number;
  paidBreakdown: { plus: number; pro: number };
  grantedOrTrialFamilies: number;
  arppu: number;
  atRiskSubscriptions: number;
}

interface TxRow {
  id: string;
  provider: string;
  provider_tx_id: string;
  tx_type: string;
  country_code: string;
  currency: string;
  gross_minor_units: number;
  tax_minor_units: number;
  store_fee_minor_units: number;
  net_minor_units: number;
  reconciliation_status: string;
  status: string;
  occurred_at: string;
}

interface PnlData {
  revenueByCountry: { countryCode: string; gross: number; tax: number; storeFee: number; net: number }[];
  fixedCostsByCategory: { category: string; amount: number }[];
  smsCostsByRegion: { region: string; provider: string; units: number; cost: number }[];
}

export default function FinanceDashboardPage() {
  const [currency, setCurrency] = useState<'INR' | 'USD' | 'EUR'>('INR');
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [pnl, setPnl] = useState<PnlData | null>(null);
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [s, p, t] = await Promise.all([
        apiFetch<SummaryData>(`/v1/admin/finance/summary?currency=${currency}`),
        apiFetch<PnlData>(`/v1/admin/finance/pnl?currency=${currency}`),
        apiFetch<TxRow[]>(`/v1/admin/finance/transactions?limit=25`),
      ]);
      setSummary(s);
      setPnl(p);
      setTransactions(Array.isArray(t) ? t : []);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [currency]);

  useEffect(() => {
    load();
  }, [load]);

  function handleExportCsv() {
    const token = getStoredToken();
    fetch(`${API_BASE}/v1/admin/finance/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    })
      .then((res) => res.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'homepulse-transactions.csv';
        a.click();
        URL.revokeObjectURL(url);
      });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Finance Dashboard & P&L</h1>
          <p className="text-sm text-slate-500">
            Paid-only MRR (grants excluded), taxes, store fees, Cloud SMS unit economics & ledger
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-medium">
            {(['INR', 'USD', 'EUR'] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                className={`rounded-md px-3 py-1.5 ${
                  currency === c ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Gross Bookings (MTD)', value: formatMoney(summary.grossBookings, currency), sub: `Tax withheld: ${formatMoney(summary.taxesWithheld, currency)}` },
            { label: 'Net Revenue (MTD)', value: formatMoney(summary.netRevenue, currency), sub: `Store fees: ${formatMoney(summary.storeFees, currency)}` },
            { label: 'MRR (Paid Only)', value: formatMoney(summary.mrrPaidOnly, currency), sub: `ARR: ${formatMoney(summary.arr, currency)}` },
            { label: 'Operating Profit', value: formatMoney(summary.operatingProfit, currency), sub: `Margin: ${summary.marginPct}%` },
            { label: 'Active Paid Families', value: `${summary.activePaidFamilies}`, sub: `Plus: ${summary.paidBreakdown.plus} · Pro: ${summary.paidBreakdown.pro}` },
            { label: 'Granted / Trial (Non-Rev)', value: `${summary.grantedOrTrialFamilies}`, sub: 'Excluded from MRR' },
            { label: 'Variable SMS Cost', value: formatMoney(summary.variableSmsCost, currency), sub: `Fixed OpEx: ${formatMoney(summary.fixedOpEx, currency)}` },
            { label: 'ARPPU / At Risk', value: formatMoney(summary.arppu, currency), sub: `${summary.atRiskSubscriptions} grace/paused subs` },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{kpi.value}</div>
              <div className="mt-1 text-[11px] text-slate-500">{kpi.sub}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Revenue by Country ({currency})</h2>
          <table className="w-full text-left text-xs">
            <thead className="border-b text-slate-500">
              <tr>
                <th className="py-2">Country</th>
                <th className="py-2">Gross</th>
                <th className="py-2">Tax</th>
                <th className="py-2">Fee</th>
                <th className="py-2 text-right">Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pnl?.revenueByCountry.length ? (
                pnl.revenueByCountry.map((r) => (
                  <tr key={r.countryCode}>
                    <td className="py-2 font-semibold">{r.countryCode}</td>
                    <td className="py-2">{formatMoney(r.gross, currency)}</td>
                    <td className="py-2">{formatMoney(r.tax, currency)}</td>
                    <td className="py-2">{formatMoney(r.storeFee, currency)}</td>
                    <td className="py-2 text-right font-semibold text-teal-700">{formatMoney(r.net, currency)}</td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={5} className="py-6 text-center text-slate-400">No succeeded transactions this month yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Cloud SMS & Fixed OpEx ({currency})</h2>
          <div className="space-y-2 text-xs">
            {pnl?.smsCostsByRegion.map((s) => (
              <div key={`${s.region}-${s.provider}`} className="flex justify-between rounded bg-slate-50 px-3 py-2">
                <span>SMS · {s.region} ({s.provider}) — {s.units} units</span>
                <span className="font-semibold">{formatMoney(s.cost, currency)}</span>
              </div>
            ))}
            {pnl?.fixedCostsByCategory.map((c) => (
              <div key={c.category} className="flex justify-between rounded bg-slate-50 px-3 py-2">
                <span className="capitalize">OpEx · {c.category.replace('_', ' ')}</span>
                <span className="font-semibold">{formatMoney(c.amount, currency)}</span>
              </div>
            ))}
            {!pnl?.smsCostsByRegion.length && !pnl?.fixedCostsByCategory.length && (
              <div className="py-6 text-center text-slate-400">No cost entries recorded for this month.</div>
            )}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-900">
          Transactions & Reconciliation Ledger
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-50 uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Provider Tx</th>
              <th className="px-4 py-2.5">Channel</th>
              <th className="px-4 py-2.5">Country</th>
              <th className="px-4 py-2.5">Gross</th>
              <th className="px-4 py-2.5">Net</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Recon</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {transactions.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No transactions yet.</td></tr>
            ) : (
              transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-4 py-2.5 font-mono">{tx.provider_tx_id}</td>
                  <td className="px-4 py-2.5">{tx.provider}</td>
                  <td className="px-4 py-2.5">{tx.country_code}</td>
                  <td className="px-4 py-2.5">{formatMoney(tx.gross_minor_units / 100, tx.currency)}</td>
                  <td className="px-4 py-2.5 font-semibold">{formatMoney(tx.net_minor_units / 100, tx.currency)}</td>
                  <td className="px-4 py-2.5">{tx.status}</td>
                  <td className="px-4 py-2.5">{tx.reconciliation_status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
