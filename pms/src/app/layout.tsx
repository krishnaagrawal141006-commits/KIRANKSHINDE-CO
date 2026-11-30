import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FinSync OS | Kiran K. Shinde & Co. PMS & Billing',
  description: 'CA Practice Management System, SOP Hub, Multi-Entity GST Billing & Local Vault',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
