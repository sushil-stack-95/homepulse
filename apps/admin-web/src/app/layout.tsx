import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'HomePulse Admin & Finance Console',
  description: 'RBAC, User/Family Operations, Plan Grants, Audit Logs & Finance Dashboard',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
