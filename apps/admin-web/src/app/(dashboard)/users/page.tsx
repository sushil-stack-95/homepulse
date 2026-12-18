'use client';

import { useCallback, useEffect, useState } from 'react';
import { Eye, Search, UserCheck, UserMinus, UserX } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface AdminUserRow {
  id: string;
  name: string;
  emailMasked: string | null;
  phoneMasked: string | null;
  accountStatus: string;
  countryCode: string;
  sharingStatus: string;
  activeFamilies: number;
  createdAt: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<{ id: string; email: string | null; phone: string | null } | null>(null);

  const load = useCallback(async () => {
    const qs = new URLSearchParams();
    if (statusFilter) qs.set('status', statusFilter);
    if (search) qs.set('search', search);
    try {
      const data = await apiFetch<AdminUserRow[]>(`/v1/admin/users?${qs.toString()}`);
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setFeedback((err as Error).message);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  async function runAction(id: string, action: 'activate' | 'deactivate' | 'suspend' | 'remove') {
    const reason = window.prompt(`Reason to ${action} user:`);
    if (!reason) return;
    setFeedback(null);
    try {
      if (action === 'remove') {
        await apiFetch(`/v1/admin/users/${id}`, {
          method: 'DELETE',
          body: JSON.stringify({ reason }),
        });
      } else {
        await apiFetch(`/v1/admin/users/${id}/${action}`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
      }
      setFeedback(`Action '${action}' applied and logged in audit trail.`);
      load();
    } catch (err) {
      setFeedback((err as Error).message);
    }
  }

  async function revealPii(id: string) {
    const ticketRef = window.prompt('Support Ticket Reference (mandatory for PII audit):');
    if (!ticketRef) return;
    const reason = window.prompt('Reason for revealing PII:');
    if (!reason) return;
    try {
      const data = await apiFetch<{ id: string; email: string | null; phone: string | null }>(
        `/v1/admin/users/${id}/reveal-pii`,
        { method: 'POST', body: JSON.stringify({ ticketRef, reason }) },
      );
      setRevealed(data);
    } catch (err) {
      setFeedback((err as Error).message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Lifecycle Management</h1>
          <p className="text-sm text-slate-500">
            Activate, deactivate, suspend, or soft-remove users. PII is masked until audit-logged reveal.
          </p>
        </div>

        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              placeholder="Search name or UUID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="deactivated">Deactivated</option>
            <option value="suspended">Suspended</option>
            <option value="pending_deletion">Pending Deletion</option>
          </select>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs text-teal-900">
          {feedback}
        </div>
      )}

      {revealed && (
        <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <span>
            <strong>Revealed (audit-logged):</strong> Email: {revealed.email ?? '—'} · Phone:{' '}
            {revealed.phone ?? '—'}
          </span>
          <button onClick={() => setRevealed(null)} className="font-semibold underline">
            Hide
          </button>
        </div>
      )}

      <div className="w-full overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full table-auto text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-3">User</th>
              <th className="px-3 py-3">Masked PII</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Region</th>
              <th className="px-3 py-3">Families</th>
              <th className="px-3 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">
                  No users found (connect PostgreSQL & create users to see live records).
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-3 py-3">
                    <div className="font-medium text-slate-900">{u.name}</div>
                    <div className="font-mono text-[11px] text-slate-400">{u.id.slice(0, 12)}…</div>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-600">
                    <div>{u.emailMasked ?? '—'}</div>
                    <div>{u.phoneMasked ?? '—'}</div>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        u.accountStatus === 'active'
                          ? 'bg-emerald-100 text-emerald-700'
                          : u.accountStatus === 'suspended'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {u.accountStatus}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs">{u.countryCode}</td>
                  <td className="px-3 py-3 text-xs">{u.activeFamilies}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex gap-1.5">
                      <button
                        title="Reveal PII (logged)"
                        onClick={() => revealPii(u.id)}
                        className="rounded border border-slate-200 p-1.5 hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Activate"
                        onClick={() => runAction(u.id, 'activate')}
                        className="rounded border border-emerald-200 p-1.5 text-emerald-700 hover:bg-emerald-50"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Deactivate"
                        onClick={() => runAction(u.id, 'deactivate')}
                        className="rounded border border-amber-200 p-1.5 text-amber-700 hover:bg-amber-50"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Soft Remove (30d recovery)"
                        onClick={() => runAction(u.id, 'remove')}
                        className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                      >
                        <UserX className="h-3.5 w-3.5" />
                      </button>
                    </div>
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
