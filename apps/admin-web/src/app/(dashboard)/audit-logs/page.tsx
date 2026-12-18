'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

interface AuditRow {
  id: string;
  actor_name: string;
  actor_role_keys: string[];
  action: string;
  target_type: string;
  target_id: string | null;
  ticket_ref: string | null;
  reason: string | null;
  created_at: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AuditRow[]>('/v1/admin/audit-logs?limit=100')
      .then((d) => setLogs(Array.isArray(d) ? d : []))
      .catch((e) => setErr((e as Error).message));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Immutable Audit Logs</h1>
        <p className="text-sm text-slate-500">
          Append-only record of every admin login, PII reveal, user/family action, plan grant, and finance change.
        </p>
      </div>
      {err && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">{err}</div>}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-50 uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Reason / Ticket</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No audit entries yet.</td></tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-medium">{l.actor_name}</td>
                  <td className="px-4 py-2.5 font-mono text-teal-800">{l.action}</td>
                  <td className="px-4 py-2.5">{l.target_type}</td>
                  <td className="px-4 py-2.5">{l.ticket_ref ? `[${l.ticket_ref}] ` : ''}{l.reason ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
