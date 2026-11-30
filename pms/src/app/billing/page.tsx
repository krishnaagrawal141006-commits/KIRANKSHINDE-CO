'use client';

import React from 'react';
import { AppShell } from '@/components/pms/AppShell';
import { ReadyToBillBucket } from '@/components/pms/ReadyToBillBucket';
import { usePmsWorkspace } from '@/lib/usePmsWorkspace';

export default function BillingPage() {
  const {
    data,
    loading,
    error,
    roleView,
    auth,
    toggleRoleView,
    createInvoice,
    requestSettlementOtp,
    confirmSettlementOtp,
  } = usePmsWorkspace();

  return (
    <AppShell
      modeLabel={data?.mode || 'local_preview'}
      roleLabel={roleView}
      onRoleToggle={toggleRoleView}
      auth={auth}
    >
      {loading && <div className="rounded-2xl bg-white p-8 text-sm font-medium text-slate-600">Loading Ready-to-Bill &amp; Invoices...</div>}
      {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {data && (
        <ReadyToBillBucket
          tasks={data.clientTasks}
          billingEntities={data.billingEntities}
          invoices={data.invoices}
          onCreateInvoice={createInvoice}
          onRequestOtp={requestSettlementOtp}
          onConfirmOtp={confirmSettlementOtp}
        />
      )}
    </AppShell>
  );
}
