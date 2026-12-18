'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Gift, Plus, RefreshCw, UserMinus, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface FamilyRow {
  id: string;
  name: string;
  region: string;
  status: string;
  plan_tier: string;
  plan_source: string;
  seat_limit: number;
  active_members: number;
  sms_bonus_credits: number;
  sms_used_this_month: number;
}

export default function FamiliesPage() {
  const [families, setFamilies] = useState<FamilyRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    family: FamilyRow & { invite_code: string };
    members: { userId: string; name: string; role: string; membershipStatus: string; emailMasked: string | null }[];
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Plan grant form
  const [grantTier, setGrantTier] = useState<'plus' | 'pro'>('pro');
  const [grantDays, setGrantDays] = useState(30);
  const [grantSms, setGrantSms] = useState(25);
  const [grantCategory, setGrantCategory] = useState('support_goodwill');
  const [grantReason, setGrantReason] = useState('');

  // Add member form
  const [addUserId, setAddUserId] = useState('');
  const [addRole, setAddRole] = useState<'adult' | 'senior' | 'child' | 'guest'>('adult');
  const [addMode, setAddMode] = useState<'pending_consent' | 'direct_verified'>('pending_consent');
  const [addTicket, setAddTicket] = useState('');
  const [addReason, setAddReason] = useState('');

  const loadFamilies = useCallback(async () => {
    try {
      const data = await apiFetch<FamilyRow[]>('/v1/admin/families');
      setFamilies(Array.isArray(data) ? data : []);
    } catch (err) {
      setMessage((err as Error).message);
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    setSelectedId(id);
    try {
      const data = await apiFetch<typeof detail>(`/v1/admin/families/${id}`);
      setDetail(data);
    } catch (err) {
      setMessage((err as Error).message);
    }
  }, []);

  useEffect(() => {
    loadFamilies();
  }, [loadFamilies]);

  async function submitGrant(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setMessage(null);
    try {
      const res = await apiFetch<{ code?: string; message?: string }>(`/v1/admin/families/${selectedId}/plan-grants`, {
        method: 'POST',
        body: JSON.stringify({
          planTier: grantTier,
          durationDays: Number(grantDays),
          grantCategory,
          bonusSmsCredits: Number(grantSms),
          reason: grantReason,
        }),
      });
      setMessage(res.message ?? `Granted ${grantTier.toUpperCase()} for ${grantDays} days (non-revenue flagged).`);
      setGrantReason('');
      loadDetail(selectedId);
      loadFamilies();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function submitAddMember(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setMessage(null);
    try {
      await apiFetch(`/v1/admin/families/${selectedId}/members`, {
        method: 'POST',
        body: JSON.stringify({
          userId: addUserId.trim(),
          role: addRole,
          mode: addMode,
          ticketRef: addTicket || undefined,
          reason: addReason,
        }),
      });
      setMessage('Member added successfully and logged in audit trail.');
      setAddUserId('');
      setAddReason('');
      loadDetail(selectedId);
      loadFamilies();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function removeMember(userId: string) {
    if (!selectedId) return;
    const reason = window.prompt('Reason to remove member from this family:');
    if (!reason) return;
    try {
      await apiFetch(`/v1/admin/families/${selectedId}/members/${userId}`, {
        method: 'DELETE',
        body: JSON.stringify({ reason }),
      });
      setMessage('Member removed and family permissions revoked.');
      loadDetail(selectedId);
      loadFamilies();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function rotateInvite() {
    if (!selectedId) return;
    try {
      const res = await apiFetch<{ invite_code: string }>(`/v1/admin/families/${selectedId}/rotate-invite`, {
        method: 'POST',
      });
      setMessage(`New 24h invite code generated: ${res.invite_code}`);
      loadDetail(selectedId);
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Families & Manual Plan Grants</h1>
        <p className="text-sm text-slate-500">
          Add/remove members, rotate invite codes, and grant Plus/Pro plans or SMS credits without inflating paid MRR.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs text-teal-900">
          {message}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase text-slate-500">
            Family Circles ({families.length})
          </div>
          <div className="divide-y divide-slate-100 max-h-[600px] overflow-auto">
            {families.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No families loaded yet.</div>
            ) : (
              families.map((f) => (
                <button
                  key={f.id}
                  onClick={() => loadDetail(f.id)}
                  className={`w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                    selectedId === f.id ? 'bg-teal-50 border-l-4 border-teal-600' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-slate-900">{f.name}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase">
                      {f.plan_tier} · {f.plan_source}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {f.region} · {f.active_members}/{f.seat_limit} seats · SMS {f.sms_used_this_month} used (+{f.sms_bonus_credits} bonus)
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          {!detail ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-sm text-slate-400">
              Select a family circle to manage members & plan grants
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{detail.family.name}</h2>
                    <div className="text-xs text-slate-500">
                      Invite: <code className="rounded bg-slate-100 px-1.5 py-0.5">{detail.family.invite_code}</code>
                    </div>
                  </div>
                  <button
                    onClick={rotateInvite}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Rotate Invite
                  </button>
                </div>

                <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-100">
                  {detail.members.map((m) => (
                    <div key={m.userId} className="flex items-center justify-between px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        <span className="font-medium text-slate-800">{m.name}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 uppercase text-[10px]">{m.role}</span>
                        <span className="text-slate-400">{m.membershipStatus}</span>
                      </div>
                      {m.role !== 'owner' && m.membershipStatus === 'active' && (
                        <button
                          onClick={() => removeMember(m.userId)}
                          className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50"
                        >
                          <UserMinus className="h-3 w-3" /> Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <form onSubmit={submitGrant} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                    <Gift className="h-4 w-4 text-teal-700" /> Grant Plan / SMS Credits
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">Plan Tier</label>
                      <select value={grantTier} onChange={(e) => setGrantTier(e.target.value as 'plus' | 'pro')} className="w-full rounded border px-2 py-1.5 text-xs">
                        <option value="plus">Plus</option>
                        <option value="pro">Pro</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">Duration (Days)</label>
                      <input type="number" min={1} max={730} value={grantDays} onChange={(e) => setGrantDays(Number(e.target.value))} placeholder="Days" className="w-full rounded border px-2 py-1.5 text-xs" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">Bonus SMS Credits</label>
                      <input type="number" min={0} value={grantSms} onChange={(e) => setGrantSms(Number(e.target.value))} placeholder="Bonus SMS" className="w-full rounded border px-2 py-1.5 text-xs" />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">Category</label>
                      <select value={grantCategory} onChange={(e) => setGrantCategory(e.target.value)} className="w-full rounded border px-2 py-1.5 text-xs">
                        <option value="support_goodwill">Support Goodwill</option>
                        <option value="promo">Promo</option>
                        <option value="pilot">Pilot</option>
                        <option value="partner">Partner</option>
                        <option value="offline_invoice">Offline Invoice</option>
                      </select>
                    </div>
                  </div>
                  <input required value={grantReason} onChange={(e) => setGrantReason(e.target.value)} placeholder="Mandatory reason (audit log)" className="w-full rounded border px-2 py-1.5 text-xs" />
                  <button type="submit" className="w-full rounded-lg bg-teal-700 py-2 text-xs font-semibold text-white hover:bg-teal-800">
                    Apply Plan Grant
                  </button>
                </form>

                <form onSubmit={submitAddMember} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                    <Plus className="h-4 w-4 text-teal-700" /> Add Member to Family
                  </div>
                  <input required value={addUserId} onChange={(e) => setAddUserId(e.target.value)} placeholder="User UUID" className="w-full rounded border px-2 py-1.5 text-xs" />
                  <div className="grid grid-cols-2 gap-2">
                    <select value={addRole} onChange={(e) => setAddRole(e.target.value as 'adult' | 'senior' | 'child' | 'guest')} className="rounded border px-2 py-1.5 text-xs">
                      <option value="adult">Adult</option>
                      <option value="senior">Senior</option>
                      <option value="child">Child</option>
                      <option value="guest">Guest (24h)</option>
                    </select>
                    <select value={addMode} onChange={(e) => setAddMode(e.target.value as 'pending_consent' | 'direct_verified')} className="rounded border px-2 py-1.5 text-xs">
                      <option value="pending_consent">Pending Consent</option>
                      <option value="direct_verified">Direct (Ticket Req)</option>
                    </select>
                  </div>
                  <input value={addTicket} onChange={(e) => setAddTicket(e.target.value)} placeholder="Ticket Ref (if direct)" className="w-full rounded border px-2 py-1.5 text-xs" />
                  <input required value={addReason} onChange={(e) => setAddReason(e.target.value)} placeholder="Mandatory reason" className="w-full rounded border px-2 py-1.5 text-xs" />
                  <button type="submit" className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800">
                    Add Member
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
