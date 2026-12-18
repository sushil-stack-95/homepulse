'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

interface PlanGrantRow {
  id: string;
  family_name: string;
  granted_by_name: string;
  plan_tier: string;
  grant_category: string;
  is_complimentary: boolean;
  bonus_sms_credits: number;
  starts_at: string;
  expires_at: string;
  status: string;
  reason: string;
}

export default function PlanGrantsPage() {
  const [grants, setGrants] = useState<PlanGrantRow[]>([]);
  const [filter, setFilter] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const qs = filter ? `?status=${filter}` : '';
      const data = await apiFetch<PlanGrantRow[]>(`/v1/admin/plan-grants${qs}`);
      setGrants(Array.isArray(data) ? data : []);
    } catch (err) {
      setMsg((err as Error).message);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  async function revoke(id: string) {
    const reason = window.prompt('Reason to revoke this manual plan grant:');
    if (!reason) return;
    try {
      const res = await apiFetch<{ revertedTo: string }>(`/v1/admin/plan-grants/${id}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setMsg(`Grant revoked. Family reverted to ${res.revertedTo.toUpperCase()}.`);
      load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manual Plan Grants Ledger</h1>
          <p className="text-sm text-slate-500">
            Track active, scheduled, expired, and revoked grants. Complimentary grants never inflate paid MRR.
          </p>
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border bg-white px-3 py-1.5 text-xs">
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="scheduled">Scheduled</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>

      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs text-teal-900">{msg}</div>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-50 uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Family</th>
              <th className="px-4 py-3">Tier / Category</th>
              <th className="px-4 py-3">Bonus SMS</th>
              <th className="px-4 py-3">Expires</th>
              <th className="px-4 py-3">Granted By</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {grants.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No plan grants found.</td></tr>
            ) : grants.map((g) => (
              <tr key={g.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{g.family_name}</td>
                <td className="px-4 py-3">
                  <span className="uppercase font-semibold">{g.plan_tier}</span> · {g.grant_category}
                  {g.is_complimentary && <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">Non-Rev</span>}
                </td>
                <td className="px-4 py-3">+{g.bonus_sms_credits}</td>
                <td className="px-4 py-3">{new Date(g.expires_at).toLocaleDateString()}</td>
                <td className="px-4 py-3">{g.granted_by_name}</td>
                <td className="px-4 py-3 uppercase font-semibold">{g.status}</td>
                <td className="px-4 py-3 text-right">
                  {(g.status === 'active' || g.status === 'scheduled') && (
                    <button onClick={() => revoke(g.id)} className="rounded border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50">
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
