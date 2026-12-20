export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000';

export interface AdminSession {
  id: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('hp_admin_access_token');
}

export function getStoredAdmin(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('hp_admin_profile');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminSession;
  } catch {
    return null;
  }
}

export function setStoredSession(token: string, admin: AdminSession) {
  localStorage.setItem('hp_admin_access_token', token);
  localStorage.setItem('hp_admin_profile', JSON.stringify(admin));
}

export function clearStoredSession() {
  localStorage.removeItem('hp_admin_access_token');
  localStorage.removeItem('hp_admin_profile');
}

export function hasPerm(admin: AdminSession | null, perm: string): boolean {
  if (!admin) return false;
  return admin.permissions.includes(perm);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (
      res.status === 401 &&
      typeof window !== 'undefined' &&
      !path.includes('/auth/login') &&
      !path.includes('/auth/forgot-password') &&
      !path.includes('/auth/reset-password')
    ) {
      clearStoredSession();
      window.location.href = '/login';
    }
    const msg = json?.error?.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return (json && 'data' in json ? json.data : json) as T;
}

export function formatMoney(amount: number, currency: string): string {
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';
  return `${sym}${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}
