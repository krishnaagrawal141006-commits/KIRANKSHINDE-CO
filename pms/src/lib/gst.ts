import type { BillingEntity, GstMode, InvoiceLineItem, InvoiceType } from '../types/pms.ts';

export function round2(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

export function getIndianFyCode(date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  return `${String(startYear % 100).padStart(2, '0')}-${String(endYear % 100).padStart(2, '0')}`;
}

export function formatInvoiceNumber(
  prefix: string,
  fyCode: string,
  sequenceNumber: number,
  invoiceType: InvoiceType
): string {
  const padded = String(Math.max(1, sequenceNumber)).padStart(4, '0');
  const cleanPrefix = prefix.trim().toUpperCase();
  if (invoiceType === 'proforma') {
    return `PRO-${cleanPrefix}/${fyCode}/${padded}`;
  }
  return `${cleanPrefix}/${fyCode}/${padded}`;
}

export function resolveEntityPrefix(entityId: string, entities?: BillingEntity[]): string {
  const matched = entities?.find((e) => e.id === entityId);
  if (matched?.prefix) return matched.prefix;
  if (entityId === 'kks_gst') return 'KKS';
  if (entityId === 'shinde_assoc') return 'SA';
  if (entityId === 'kiran_personal') return 'KS';
  return 'KKS';
}

export function computeInvoiceTotals(
  lineItems: Pick<InvoiceLineItem, 'amount'>[],
  entity: Pick<BillingEntity, 'gst_enabled' | 'state_code'>,
  requestedGstMode: GstMode = 'cgst_sgst'
): {
  gstMode: GstMode;
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
} {
  const subtotal = round2(lineItems.reduce((sum, item) => sum + Math.max(0, Number(item.amount || 0)), 0));
  if (!entity.gst_enabled || requestedGstMode === 'none') {
    return {
      gstMode: 'none',
      subtotal,
      cgst: 0,
      sgst: 0,
      igst: 0,
      total: subtotal,
    };
  }

  if (requestedGstMode === 'igst') {
    const igst = round2(subtotal * 0.18);
    return {
      gstMode: 'igst',
      subtotal,
      cgst: 0,
      sgst: 0,
      igst,
      total: round2(subtotal + igst),
    };
  }

  const cgst = round2(subtotal * 0.09);
  const sgst = round2(subtotal * 0.09);
  return {
    gstMode: 'cgst_sgst',
    subtotal,
    cgst,
    sgst,
    igst: 0,
    total: round2(subtotal + cgst + sgst),
  };
}

export function strictUrlEncode(value: string): string {
  return encodeURIComponent(String(value || '')).replace(/[()'*!]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

export function buildPayPortalUrl(params: {
  invoiceNumber: string;
  amount: number;
  clientName: string;
  description: string;
  baseUrl?: string;
}): string {
  const base = (params.baseUrl || 'https://www.cakiran.co.in').replace(/\/+$/, '');
  const cleanDesc = String(params.description || '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  return `${base}/pay?inv=${strictUrlEncode(params.invoiceNumber)}&am=${strictUrlEncode(String(params.amount))}&client=${strictUrlEncode(params.clientName)}&desc=${strictUrlEncode(cleanDesc)}`;
}
