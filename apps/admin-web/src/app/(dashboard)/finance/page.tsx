'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, Plus, RefreshCw } from 'lucide-react';
import { API_BASE, apiFetch, formatMoney, getStoredToken } from '@/lib/api';

type TabKey = 'overview' | 'transactions' | 'costs' | 'payouts';

interface SummaryData {
  currency: string;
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

interface WaterfallData {
  newSubscriptions: number;
  renewals: number;
  carePassAddOns: number;
  refundsAndChargebacks: number;
  endingNetRevenue: number;
}

interface PnlData {
  revenueByCountry: { countryCode: string; gross: number; tax: number; storeFee: number; net: number }[];
  fixedCostsByCategory: { category: string; amount: number }[];
  smsCostsByRegion: { region: string; provider: string; units: number; cost: number }[];
}

interface SmsConsumerRow {
  family_id: string;
  name: string;
  region: string;
  plan_tier: string;
  plan_source: string;
  sms_units: number;
  sms_cost_minor: number;
}

interface TxRow {
  id: string;
  provider: string;
  provider_tx_id: string;
  tx_type: string;
  country_code: string;
  currency: string;
  gross_minor_units: number;
  net_minor_units: number;
  reconciliation_status: string;
  status: string;
  occurred_at: string;
}

interface RefundRow {
  id: string;
  provider: string;
  provider_tx_id: string;
  kind: string;
  amount_minor_units: number;
  currency: string;
  reason: string;
  status: string;
  requested_by_name: string | null;
}

interface CostRow {
  id: string;
  billing_month: string;
  category: string;
  vendor: string;
  region: string | null;
  amount_minor_units: number;
  currency: string;
  notes: string | null;
}

interface PayoutRow {
  id: string;
  provider: string;
  period_start: string;
  period_end: string;
  expected_net_minor: number;
  settled_net_minor: number | null;
  variance_minor: number | null;
  currency: string;
  bank_ref: string | null;
  status: string;
}

export default function FinanceDashboardPage() {
  const [tab, setTab] = useState<TabKey>('overview');
  const [currency, setCurrency] = useState<'INR' | 'USD' | 'EUR'>('INR');
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [waterfall, setWaterfall] = useState<WaterfallData | null>(null);
  const [pnl, setPnl] = useState<PnlData | null>(null);
  const [smsTop, setSmsTop] = useState<SmsConsumerRow[]>([]);
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [refunds, setRefunds] = useState<RefundRow[]>([]);
  const [costs, setCosts] = useState<CostRow[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [providerFilter, setProviderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  // Cost Entry Form
  const todayMonth = `${new Date().toISOString().slice(0, 7)}-01`;
  const [costMonth, setCostMonth] = useState(todayMonth);
  const [costCat, setCostCat] = useState('cloud_compute');
  const [costVendor, setCostVendor] = useState('');
  const [costAmount, setCostAmount] = useState('');
  const [costCurrency, setCostCurrency] = useState<'INR' | 'USD' | 'EUR'>('INR');
  const [costNotes, setCostNotes] = useState('');

  // Payout Reconciliation Form
  const [payProvider, setPayProvider] = useState<'google_play' | 'apple_iap' | 'razorpay'>('google_play');
  const [payStart, setPayStart] = useState(todayMonth);
  const [payEnd, setPayEnd] = useState(new Date().toISOString().slice(0, 10));
  const [payExpected, setPayExpected] = useState('');
  const [paySettled, setPaySettled] = useState('');
  const [payCurrency, setPayCurrency] = useState<'INR' | 'USD' | 'EUR'>('INR');
  const [payBankRef, setPayBankRef] = useState('');

  const loadAll = useCallback(async () => {
    setMsg(null);
    const txQs = new URLSearchParams({ limit: '50' });
    if (providerFilter) txQs.set('provider', providerFilter);
    if (statusFilter) txQs.set('status', statusFilter);

    try {
      const [s, w, p, ue, tx, rf, co, py] = await Promise.all([
        apiFetch<SummaryData>(`/v1/admin/finance/summary?currency=${currency}`),
        apiFetch<WaterfallData>(`/v1/admin/finance/waterfall?currency=${currency}`),
        apiFetch<PnlData>(`/v1/admin/finance/pnl?currency=${currency}`),
        apiFetch<{ topSmsConsumers: SmsConsumerRow[] }>(`/v1/admin/finance/unit-economics`),
        apiFetch<TxRow[]>(`/v1/admin/finance/transactions?${txQs.toString()}`),
        apiFetch<RefundRow[]>(`/v1/admin/finance/refunds`).catch(() => []),
        apiFetch<CostRow[]>(`/v1/admin/finance/costs`).catch(() => []),
        apiFetch<PayoutRow[]>(`/v1/admin/finance/payouts`).catch(() => []),
      ]);
      setSummary(s);
      setWaterfall(w);
      setPnl(p);
      setSmsTop(ue?.topSmsConsumers ?? []);
      setTransactions(Array.isArray(tx) ? tx : []);
      setRefunds(Array.isArray(rf) ? rf : []);
      setCosts(Array.isArray(co) ? co : []);
      setPayouts(Array.isArray(py) ? py : []);
    } catch (err) {
      setMsg((err as Error).message);
    }
  }, [currency, providerFilter, statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleExportCsv() {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/v1/admin/finance/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'homepulse-transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submitRefund(tx: TxRow) {
    const amtStr = window.prompt(`Refund amount in ${tx.currency} (max ${(tx.gross_minor_units / 100).toFixed(2)}):`, String(tx.gross_minor_units / 100));
    if (!amtStr) return;
    const reason = window.prompt('Reason for refund:');
    if (!reason) return;
    try {
      const res = await apiFetch<{ code?: string; message?: string }>('/v1/admin/finance/refunds', {
        method: 'POST',
        body: JSON.stringify({
          transactionId: tx.id,
          kind: 'refund',
          amountMinorUnits: Math.round(Number(amtStr) * 100),
          reason,
        }),
      });
      setMsg(res.message ?? 'Refund request recorded and audit-logged.');
      loadAll();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  async function submitCost(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/v1/admin/finance/costs', {
        method: 'POST',
        body: JSON.stringify({
          billingMonth: costMonth,
          category: costCat,
          vendor: costVendor,
          amountMinorUnits: Math.round(Number(costAmount) * 100),
          currency: costCurrency,
          notes: costNotes || undefined,
        }),
      });
      setCostVendor('');
      setCostAmount('');
      setCostNotes('');
      setMsg('Monthly OpEx cost entry saved and reflected in P&L.');
      loadAll();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  async function submitPayout(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ status: string; variance_minor: number }>('/v1/admin/finance/payouts/reconcile', {
        method: 'POST',
        body: JSON.stringify({
          provider: payProvider,
          periodStart: payStart,
          periodEnd: payEnd,
          expectedNetMinor: Math.round(Number(payExpected) * 100),
          settledNetMinor: Math.round(Number(paySettled) * 100),
          currency: payCurrency,
          bankRef: payBankRef || undefined,
        }),
      });
      setPayExpected('');
      setPaySettled('');
      setPayBankRef('');
      setMsg(`Payout batch recorded (${res.status}, variance: ${(res.variance_minor / 100).toFixed(2)} ${payCurrency}).`);
      loadAll();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Finance Dashboard & P&amp;L</h1>
          <p className="text-sm text-slate-500">
            Paid-only MRR (grants excluded), waterfall, taxes, store fees, OpEx, refunds &amp; payout reconciliation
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
          <button onClick={loadAll} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {([
          ['overview', 'Overview & P&L'],
          ['transactions', `Transactions & Refunds (${transactions.length})`],
          ['costs', `OpEx / Costs (${costs.length})`],
          ['payouts', `Payouts & Reconciliation (${payouts.length})`],
        ] as [TabKey, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`border-b-2 px-4 py-2 text-xs font-semibold transition ${
              tab === key
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs text-teal-900">
          {msg}
        </div>
      )}

      {/* TAB 1: OVERVIEW & P&L */}
      {tab === 'overview' && (
        <div className="space-y-6">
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

          {waterfall && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Net Revenue Waterfall ({currency}, MTD)</h2>
              <div className="grid gap-3 sm:grid-cols-5 text-xs">
                {[
                  { label: '+ New Subscriptions', val: waterfall.newSubscriptions, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
                  { label: '+ Renewals', val: waterfall.renewals, cls: 'bg-teal-50 text-teal-800 border-teal-200' },
                  { label: '+ Care Pass Add-Ons', val: waterfall.carePassAddOns, cls: 'bg-sky-50 text-sky-800 border-sky-200' },
                  { label: '− Refunds / Disputes', val: waterfall.refundsAndChargebacks, cls: 'bg-red-50 text-red-800 border-red-200' },
                  { label: '= Ending Net Revenue', val: waterfall.endingNetRevenue, cls: 'bg-slate-900 text-white border-slate-900' },
                ].map((item) => (
                  <div key={item.label} className={`rounded-lg border p-3 ${item.cls}`}>
                    <div className="opacity-80">{item.label}</div>
                    <div className="mt-1 text-lg font-bold">{formatMoney(item.val, currency)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Revenue by Country ({currency})</h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b text-slate-500">
                  <tr><th className="py-2">Country</th><th className="py-2">Gross</th><th className="py-2">Tax</th><th className="py-2">Fee</th><th className="py-2 text-right">Net</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pnl?.revenueByCountry.length ? pnl.revenueByCountry.map((r) => (
                    <tr key={r.countryCode}>
                      <td className="py-2 font-semibold">{r.countryCode}</td>
                      <td className="py-2">{formatMoney(r.gross, currency)}</td>
                      <td className="py-2">{formatMoney(r.tax, currency)}</td>
                      <td className="py-2">{formatMoney(r.storeFee, currency)}</td>
                      <td className="py-2 text-right font-semibold text-teal-700">{formatMoney(r.net, currency)}</td>
                    </tr>
                  )) : <tr><td colSpan={5} className="py-6 text-center text-slate-400">No succeeded transactions this month yet.</td></tr>}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Cloud SMS &amp; Fixed OpEx ({currency})</h2>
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
                  <div className="py-6 text-center text-slate-400">No cost entries yet — add them in the OpEx / Costs tab.</div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" /> Top SMS Consumers (Margin Spike Watch)
            </h2>
            {smsTop.length === 0 ? (
              <div className="text-xs text-slate-400">No Cloud SMS usage recorded this month.</div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b text-slate-500">
                  <tr><th className="py-2">Family</th><th className="py-2">Region</th><th className="py-2">Plan</th><th className="py-2">Units</th><th className="py-2 text-right">Est. Cost (Minor)</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {smsTop.map((row) => (
                    <tr key={row.family_id}>
                      <td className="py-2 font-medium">{row.name}</td>
                      <td className="py-2">{row.region}</td>
                      <td className="py-2 uppercase">{row.plan_tier} ({row.plan_source})</td>
                      <td className="py-2">{row.sms_units}</td>
                      <td className="py-2 text-right font-mono">{row.sms_cost_minor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TRANSACTIONS & REFUNDS */}
      {tab === 'transactions' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <select value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)} className="rounded-lg border bg-white px-3 py-1.5 text-xs">
              <option value="">All Providers</option>
              <option value="google_play">Google Play</option>
              <option value="apple_iap">Apple IAP</option>
              <option value="razorpay">Razorpay</option>
              <option value="offline_bank">Offline Bank</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border bg-white px-3 py-1.5 text-xs">
              <option value="">All Statuses</option>
              <option value="succeeded">Succeeded</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
              <option value="chargeback">Chargeback</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Provider Tx</th><th className="px-4 py-2.5">Channel</th><th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Gross</th><th className="px-4 py-2.5">Net</th><th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No transactions match these filters.</td></tr>
                ) : transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-4 py-2.5 font-mono">{tx.provider_tx_id}</td>
                    <td className="px-4 py-2.5">{tx.provider}</td>
                    <td className="px-4 py-2.5">{tx.tx_type}</td>
                    <td className="px-4 py-2.5">{formatMoney(tx.gross_minor_units / 100, tx.currency)}</td>
                    <td className="px-4 py-2.5 font-semibold">{formatMoney(tx.net_minor_units / 100, tx.currency)}</td>
                    <td className="px-4 py-2.5">{tx.status}</td>
                    <td className="px-4 py-2.5 text-right">
                      {tx.status === 'succeeded' && (
                        <button onClick={() => submitRefund(tx)} className="rounded border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50">
                          Issue Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b px-4 py-3 text-sm font-bold text-slate-900">Refunds &amp; Chargebacks Queue</div>
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 uppercase text-slate-500">
                <tr><th className="px-4 py-2">Tx Ref</th><th className="px-4 py-2">Kind</th><th className="px-4 py-2">Amount</th><th className="px-4 py-2">Reason</th><th className="px-4 py-2">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {refunds.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">No refunds or disputes logged.</td></tr>
                ) : refunds.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2 font-mono">{r.provider_tx_id}</td>
                    <td className="px-4 py-2 uppercase">{r.kind}</td>
                    <td className="px-4 py-2 font-semibold">{formatMoney(r.amount_minor_units / 100, r.currency)}</td>
                    <td className="px-4 py-2">{r.reason}</td>
                    <td className="px-4 py-2 uppercase">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: OPEX / COSTS */}
      {tab === 'costs' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form onSubmit={submitCost} className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Plus className="h-4 w-4 text-teal-700" /> Record Monthly OpEx</h2>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Billing Month (YYYY-MM-01)</label>
              <input required type="date" value={costMonth} onChange={(e) => setCostMonth(e.target.value)} className="w-full rounded border px-2.5 py-1.5 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Category</label>
              <select value={costCat} onChange={(e) => setCostCat(e.target.value)} className="w-full rounded border px-2.5 py-1.5 text-xs">
                <option value="cloud_compute">Cloud Compute</option>
                <option value="db_redis">Managed DB / Redis</option>
                <option value="maps">Maps / Geocoding</option>
                <option value="cloud_sms">Cloud SMS</option>
                <option value="voice_call">Voice Call Alerts</option>
                <option value="otp_sms">Auth OTP SMS</option>
                <option value="monitoring">Monitoring / Sentry</option>
                <option value="compliance">DLT / A2P / Store Fees</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Vendor</label>
              <input required placeholder="e.g., AWS / Twilio / MSG91" value={costVendor} onChange={(e) => setCostVendor(e.target.value)} className="w-full rounded border px-2.5 py-1.5 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">Amount</label>
                <input required type="number" step="0.01" min="0" placeholder="6500" value={costAmount} onChange={(e) => setCostAmount(e.target.value)} className="w-full rounded border px-2.5 py-1.5 text-xs" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">Currency</label>
                <select value={costCurrency} onChange={(e) => setCostCurrency(e.target.value as 'INR' | 'USD' | 'EUR')} className="w-full rounded border px-2.5 py-1.5 text-xs">
                  <option value="INR">INR</option><option value="USD">USD</option><option value="EUR">EUR</option>
                </select>
              </div>
            </div>
            <input placeholder="Optional note" value={costNotes} onChange={(e) => setCostNotes(e.target.value)} className="w-full rounded border px-2.5 py-1.5 text-xs" />
            <button type="submit" className="w-full rounded-lg bg-teal-700 py-2 text-xs font-semibold text-white hover:bg-teal-800">Save Cost Entry</button>
          </form>

          <div className="lg:col-span-8 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b px-4 py-3 text-sm font-bold text-slate-900">Recorded Infra &amp; Vendor Costs</div>
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 uppercase text-slate-500">
                <tr><th className="px-4 py-2">Month</th><th className="px-4 py-2">Category</th><th className="px-4 py-2">Vendor</th><th className="px-4 py-2 text-right">Amount</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {costs.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No OpEx entries recorded yet.</td></tr>
                ) : costs.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2">{c.billing_month?.slice(0, 10)}</td>
                    <td className="px-4 py-2 capitalize">{c.category.replace('_', ' ')}</td>
                    <td className="px-4 py-2">{c.vendor}</td>
                    <td className="px-4 py-2 text-right font-semibold">{formatMoney(c.amount_minor_units / 100, c.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PAYOUTS & RECONCILIATION */}
      {tab === 'payouts' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form onSubmit={submitPayout} className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Reconcile Store Payout Batch</h2>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Provider</label>
              <select value={payProvider} onChange={(e) => setPayProvider(e.target.value as 'google_play' | 'apple_iap' | 'razorpay')} className="w-full rounded border px-2.5 py-1.5 text-xs">
                <option value="google_play">Google Play</option>
                <option value="apple_iap">Apple App Store</option>
                <option value="razorpay">Razorpay</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="mb-1 block text-[11px] font-medium text-slate-600">Period Start</label><input required type="date" value={payStart} onChange={(e) => setPayStart(e.target.value)} className="w-full rounded border px-2 py-1.5 text-xs" /></div>
              <div><label className="mb-1 block text-[11px] font-medium text-slate-600">Period End</label><input required type="date" value={payEnd} onChange={(e) => setPayEnd(e.target.value)} className="w-full rounded border px-2 py-1.5 text-xs" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="mb-1 block text-[11px] font-medium text-slate-600">Expected Net</label><input required type="number" step="0.01" min="0" value={payExpected} onChange={(e) => setPayExpected(e.target.value)} className="w-full rounded border px-2 py-1.5 text-xs" /></div>
              <div><label className="mb-1 block text-[11px] font-medium text-slate-600">Bank Settled</label><input required type="number" step="0.01" min="0" value={paySettled} onChange={(e) => setPaySettled(e.target.value)} className="w-full rounded border px-2 py-1.5 text-xs" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={payCurrency} onChange={(e) => setPayCurrency(e.target.value as 'INR' | 'USD' | 'EUR')} className="rounded border px-2 py-1.5 text-xs">
                <option value="INR">INR</option><option value="USD">USD</option><option value="EUR">EUR</option>
              </select>
              <input placeholder="UTR / Bank Ref" value={payBankRef} onChange={(e) => setPayBankRef(e.target.value)} className="rounded border px-2 py-1.5 text-xs" />
            </div>
            <button type="submit" className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800">Record &amp; Reconcile</button>
          </form>

          <div className="lg:col-span-8 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b px-4 py-3 text-sm font-bold text-slate-900">Payout Batches</div>
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 uppercase text-slate-500">
                <tr><th className="px-4 py-2">Provider</th><th className="px-4 py-2">Period</th><th className="px-4 py-2">Expected</th><th className="px-4 py-2">Settled</th><th className="px-4 py-2">Variance</th><th className="px-4 py-2">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payouts.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No payout batches reconciled yet.</td></tr>
                ) : payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2 font-medium">{p.provider}</td>
                    <td className="px-4 py-2">{p.period_start?.slice(0, 10)} → {p.period_end?.slice(0, 10)}</td>
                    <td className="px-4 py-2">{formatMoney(p.expected_net_minor / 100, p.currency)}</td>
                    <td className="px-4 py-2 font-semibold">{formatMoney((p.settled_net_minor ?? 0) / 100, p.currency)}</td>
                    <td className="px-4 py-2">{formatMoney((p.variance_minor ?? 0) / 100, p.currency)}</td>
                    <td className="px-4 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${p.status === 'settled' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
