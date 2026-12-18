'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

interface ApprovalRow {
  id: string;
  action_type: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
  requested_by_name: string;
  created_at: string;
}

export default function ApprovalsPage() {
  const [rows, setRows] = useState<ApprovalRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<ApprovalRow[]>('/v1/admin/approvals?status=all');
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setMsg((err as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(id: string, decision: 'approved' | 'rejected') {
    const reason = window.prompt(`Reason to mark ${decision}:`);
    if (!reason) return;
    try {
      await apiFetch(`/v1/admin/approvals/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision, reason }),
      });
      setMsg(`Request ${decision}.`);
      load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Maker-Checker Approvals Queue</h1>
        <p className="text-sm text-slate-500">
          Dual sign-off required for high-value refunds, Pro grants &gt; 90 days, large SMS credits, and GDPR hard purges.
        </p>
      </div>
      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs text-teal-900">{msg}</div>}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-50 uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Requested By</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Decision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No approval requests.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold">{r.action_type}</td>
                  <td className="px-4 py-3">{r.requested_by_name}</td>
                  <td className="px-4 py-3">{r.reason}</td>
                  <td className="px-4 py-3 uppercase">{r.status}</td>
                  <td className="px-4 py-3 text-right">
                    {r.status === 'pending' && (
                      <div className="inline-flex gap-2">
                        <button onClick={() => decide(r.id, 'approved')} className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white">Approve</button>
                        <button onClick={() => decide(r.id, 'rejected')} className="rounded bg-red-600 px-2.5 py-1 font-semibold text-white">Reject</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
