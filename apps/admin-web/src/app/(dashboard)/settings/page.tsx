'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

interface FlagRow {
  key: string;
  enabled: boolean;
  scope: string;
  description: string | null;
}

interface RoleRow {
  id: string;
  key: string;
  name: string;
  permissions: string[];
}

export default function SettingsPage() {
  const [flags, setFlags] = useState<FlagRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [f, r] = await Promise.all([
        apiFetch<FlagRow[]>('/v1/admin/feature-flags'),
        apiFetch<RoleRow[]>('/v1/admin/roles').catch(() => []),
      ]);
      setFlags(Array.isArray(f) ? f : []);
      setRoles(Array.isArray(r) ? r : []);
    } catch (err) {
      setMsg((err as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleFlag(key: string, next: boolean) {
    try {
      await apiFetch(`/v1/admin/feature-flags/${key}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: next }),
      });
      setMsg(`Updated ${key} → ${next ? 'ENABLED' : 'PAUSED'}`);
      load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">RBAC Matrix & Emergency Kill-Switches</h1>
        <p className="text-sm text-slate-500">
          Pause regional Cloud SMS during pumping attacks and inspect internal role permissions.
        </p>
      </div>
      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs text-teal-900">{msg}</div>}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Emergency Kill-Switches & Feature Flags</h2>
        <div className="divide-y divide-slate-100">
          {flags.map((f) => (
            <div key={f.key} className="flex items-center justify-between py-3">
              <div>
                <div className="font-mono text-xs font-semibold text-slate-900">
                  {f.key} <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">{f.scope}</span>
                </div>
                <div className="text-xs text-slate-500">{f.description}</div>
              </div>
              <button
                onClick={() => toggleFlag(f.key, !f.enabled)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  f.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {f.enabled ? 'ON' : 'PAUSED'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {roles.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-900">RBAC Roles (Zero Live GPS Enforced)</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {roles.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 p-3">
                <div className="font-semibold text-sm text-slate-900">{r.name} <code className="text-[11px] text-slate-500">({r.key})</code></div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {r.permissions.map((p) => (
                    <span key={p} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">{p}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
