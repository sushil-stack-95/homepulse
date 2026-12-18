'use client';

import { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface SosMetaRow {
  id: string;
  family_id: string;
  region: string;
  status: string;
  push_sent_count: number;
  cloud_sms_sent_count: number;
  call_alert_count: number;
  sms_cost_minor_units: number;
  currency: string;
  created_at: string;
  resolved_at: string | null;
}

export default function SafetyMetaPage() {
  const [rows, setRows] = useState<SosMetaRow[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<SosMetaRow[]>('/v1/admin/sos-metadata')
      .then((d) => setRows(Array.isArray(d) ? d : []))
      .catch((e) => setErr((e as Error).message));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">SOS Incident Metadata</h1>
        <p className="text-sm text-slate-500">
          Delivery counts, SMS cost, and resolution health across regions — strictly zero GPS coordinates exposed.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        Privacy Enforced: Latitude, longitude, and map pins are never returned by <code>/v1/admin/sos-metadata</code>.
      </div>

      {err && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">{err}</div>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-50 uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Incident</th>
              <th className="px-4 py-3">Region</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Push Sent</th>
              <th className="px-4 py-3">Cloud SMS</th>
              <th className="px-4 py-3">Est. Cost</th>
              <th className="px-4 py-3">Triggered At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No SOS incidents recorded.</td></tr>
            ) : rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5 font-mono">{r.id.slice(0, 10)}…</td>
                <td className="px-4 py-2.5">{r.region}</td>
                <td className="px-4 py-2.5 uppercase font-semibold">{r.status}</td>
                <td className="px-4 py-2.5">{r.push_sent_count}</td>
                <td className="px-4 py-2.5">{r.cloud_sms_sent_count}</td>
                <td className="px-4 py-2.5 font-mono">{r.sms_cost_minor_units} {r.currency}</td>
                <td className="px-4 py-2.5">{new Date(r.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
