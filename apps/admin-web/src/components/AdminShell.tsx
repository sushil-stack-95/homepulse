'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckSquare,
  FileSearch,
  Gift,
  Home,
  LogOut,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Users,
} from 'lucide-react';
import {
  AdminSession,
  apiFetch,
  clearStoredSession,
  getStoredAdmin,
  hasPerm,
} from '@/lib/api';

const NAV_ITEMS = [
  { href: '/overview', label: 'Overview', icon: Home, perm: null },
  { href: '/users', label: 'Users', icon: Users, perm: 'user:read_masked' },
  { href: '/families', label: 'Families & Plans', icon: ShieldCheck, perm: 'family:read' },
  { href: '/plan-grants', label: 'Plan Grants', icon: Gift, perm: 'family:read' },
  { href: '/safety-meta', label: 'SOS Metadata', icon: Siren, perm: 'sos:read_metadata' },
  { href: '/finance', label: 'Finance Dashboard', icon: BarChart3, perm: 'finance:view_dashboard' },
  { href: '/approvals', label: 'Approvals Queue', icon: CheckSquare, perm: null },
  { href: '/audit-logs', label: 'Audit Logs', icon: FileSearch, perm: 'audit:read' },
  { href: '/settings', label: 'RBAC & Kill-Switches', icon: Settings, perm: 'flags:manage' },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = getStoredAdmin();
    if (!stored) {
      router.replace('/login');
      return;
    }
    setAdmin(stored);
    setReady(true);
  }, [router]);

  async function handleLogout() {
    try {
      await apiFetch('/v1/admin/auth/logout', { method: 'POST' });
    } catch {
      // clear locally even if backend unreachable
    }
    clearStoredSession();
    router.push('/login');
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading HomePulse Admin...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-900 text-slate-200">
        <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-white">HomePulse</div>
            <div className="text-[11px] text-slate-400">Admin & Finance</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.filter((item) => !item.perm || hasPerm(admin, item.perm)).map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="m-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200">
          <div className="mb-1 flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="h-3.5 w-3.5" /> Zero GPS Spying
          </div>
          Live coordinates are permanently blocked across all admin roles.
        </div>

        <div className="border-t border-slate-800 p-4">
          <div className="truncate text-xs font-semibold text-white">{admin?.fullName}</div>
          <div className="truncate text-[11px] text-slate-400">{admin?.roles.join(', ')}</div>
          <button
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-x-hidden p-6 lg:p-8">{children}</main>
    </div>
  );
}
