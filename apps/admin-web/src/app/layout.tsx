import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'HomePulse — Family Safety & Care',
  description: 'Privacy-first, ad-free, battery-friendly family check-ins, Safe Zones, shared alarms, and SOS.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
