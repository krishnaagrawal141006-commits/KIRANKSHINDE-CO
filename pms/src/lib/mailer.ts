import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

export function getCommonMailboxEmail(): string {
  const raw = process.env.COMMON_MAILBOX_EMAIL || process.env.SMTP_USER || 'info@cakiran.co.in';
  return raw.trim().toLowerCase();
}

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtpCode(otp: string): string {
  const pepper = process.env.OTP_PEPPER || process.env.SUPABASE_SERVICE_ROLE_KEY || 'kks-finsync-otp-salt';
  return crypto.createHash('sha256').update(`${pepper}:${String(otp).trim()}`).digest('hex');
}

export function verifyOtpHash(otp: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashOtpCode(otp), 'hex');
  const expected = Buffer.from(String(expectedHash || ''), 'hex');
  if (actual.length !== expected.length || actual.length === 0) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export interface SendMailResult {
  sent: boolean;
  deliveryMode: 'smtp' | 'unconfigured';
  recipient: string;
  messageId?: string;
  note?: string;
}

/**
 * Routes all FinSync OS system emails and settlement OTPs through the single common `info@` SMTP account.
 */
export async function sendCommonMailboxEmail(options: {
  subject: string;
  text: string;
  html: string;
  to?: string;
}): Promise<SendMailResult> {
  const commonMailbox = getCommonMailboxEmail();
  const recipient = (options.to || commonMailbox).trim();
  const host = process.env.SMTP_HOST || '';
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER || commonMailbox;
  const pass = process.env.SMTP_PASS || '';
  const from = process.env.SMTP_FROM || `Kiran K. Shinde & Co. <${commonMailbox}>`;

  if (!host || !user || !pass) {
    return {
      sent: false,
      deliveryMode: 'unconfigured',
      recipient,
      note: `SMTP credentials not configured yet. Target common mailbox: ${commonMailbox}. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in .env.local.`,
    };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    auth: { user, pass },
  });

  const info = await transporter.sendMail({
    from,
    to: recipient,
    bcc: recipient.toLowerCase() !== commonMailbox ? commonMailbox : undefined,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  return {
    sent: true,
    deliveryMode: 'smtp',
    recipient,
    messageId: info.messageId,
  };
}
