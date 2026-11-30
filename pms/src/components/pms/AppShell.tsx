'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardCheck, ReceiptIndianRupee, Users, HardDriveDownload, ShieldCheck } from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
  modeLabel?: 'supabase_live' | 'local_preview';
  roleLabel?: 'admin' | 'employee';
  onRoleToggle?: () => void;
}

const NAV_ITEMS = [
  { href: '/tasks', label: 'Task Board', icon: ClipboardCheck },
  { href: '/billing', label: 'Ready to Bill & Invoices', icon: ReceiptIndianRupee },
  { href: '/team', label: 'Team & Exit Transfer', icon: Users },
  { href: '/vault', label: 'Local Vault & Reminders', icon: HardDriveDownload },
];

export function AppShell({ children, modeLabel = 'local_preview', roleLabel = 'admin', onRoleToggle }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold tracking-wider text-amber-400">
              KS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-slate-900">FinSync OS</span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  Kiran K. Shinde &amp; Co.
                </span>
              </div>
              <p className="text-xs text-slate-500">CA Practice Management, SOP &amp; Multi-Entity Billing</p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || (pathname === '/' && item.href === '/tasks');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            {onRoleToggle && (
              <button
                type="button"
                onClick={onRoleToggle}
                title="Preview Admin vs Staff SOP permissions"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                View: {roleLabel === 'admin' ? 'Admin (CA)' : 'Staff (Read-Only SOP)'}
              </button>
            )}
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                modeLabel === 'supabase_live'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-sky-100 text-sky-800'
              }`}
            >
              {modeLabel === 'supabase_live' ? 'Supabase Live' : 'Local Seed Workspace'}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
