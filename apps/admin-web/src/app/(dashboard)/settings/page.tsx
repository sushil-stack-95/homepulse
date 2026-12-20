'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { PasswordInput } from '@/components/PasswordInput';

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

interface AdminRow {
  id: string;
  email: string;
  full_name: string;
  mfa_enabled: boolean;
  status: string;
  roles: string[];
}

export default function SettingsPage() {
  const [flags, setFlags] = useState<FlagRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('support_agent');
  const [createdTotp, setCreatedTotp] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [f, r, a] = await Promise.all([
        apiFetch<FlagRow[]>('/v1/admin/feature-flags'),
        apiFetch<RoleRow[]>('/v1/admin/roles').catch(() => []),
        apiFetch<AdminRow[]>('/v1/admin/admins').catch(() => []),
      ]);
      setFlags(Array.isArray(f) ? f : []);
      setRoles(Array.isArray(r) ? r : []);
      setAdmins(Array.isArray(a) ? a : []);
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

  async function createAdmin(e: FormEvent) {
    e.preventDefault();
    setCreatedTotp(null);
    try {
      const res = await apiFetch<{ email: string; totpSecret: string }>('/v1/admin/admins', {
        method: 'POST',
        body: JSON.stringify({ email: newEmail, fullName: newName, password: newPassword, roleKey: newRole }),
      });
      setCreatedTotp(`Admin ${res.email} created! TOTP MFA Secret (save now): ${res.totpSecret}`);
      setNewEmail('');
      setNewName('');
      setNewPassword('');
      load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  async function toggleAdminStatus(id: string, next: 'active' | 'disabled') {
    try {
      await apiFetch(`/v1/admin/admins/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setMsg(`Admin status updated to ${next}.`);
      load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">RBAC Matrix, Admins &amp; Emergency Kill-Switches</h1>
        <p className="text-sm text-slate-500">
          Manage internal admins, pause regional Cloud SMS during attacks, and inspect role permissions.
        </p>
      </div>
      {msg && <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs text-teal-900">{msg}</div>}
      {createdTotp && <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-mono text-amber-900">{createdTotp}</div>}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Emergency Kill-Switches &amp; Feature Flags</h2>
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

      {admins.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form onSubmit={createAdmin} className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Add Internal Admin User</h2>
            <input required placeholder="Full Name" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full rounded border px-2.5 py-1.5 text-xs" />
            <input required type="email" placeholder="Work Email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="w-full rounded border px-2.5 py-1.5 text-xs" />
            <PasswordInput compact required minLength={12} placeholder="Password (min 12 chars)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded border px-2.5 py-1.5 text-xs" />
            <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="w-full rounded border px-2.5 py-1.5 text-xs">
              <option value="support_agent">Support Agent</option>
              <option value="ops_admin">Operations Admin</option>
              <option value="finance_admin">Finance Admin</option>
              <option value="compliance_dpo">Compliance / DPO</option>
              <option value="readonly_analyst">Read-Only Analyst</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <button type="submit" className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800">Create Admin (MFA Enforced)</button>
          </form>

          <div className="lg:col-span-8 overflow-x-auto rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Internal Admin Team ({admins.length})</h2>
            <table className="w-full text-left text-xs">
              <thead className="border-b text-slate-500">
                <tr><th className="py-2">Name</th><th className="py-2">Role</th><th className="py-2">Status</th><th className="py-2 text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2"><div className="font-medium">{a.full_name}</div><div className="text-slate-400">{a.email}</div></td>
                    <td className="py-2">{a.roles.join(', ')}</td>
                    <td className="py-2 uppercase font-semibold">{a.status}</td>
                    <td className="py-2 text-right">
                      <button
                        onClick={() => toggleAdminStatus(a.id, a.status === 'active' ? 'disabled' : 'active')}
                        className="rounded border px-2 py-1 hover:bg-slate-50"
                      >
                        {a.status === 'active' ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
