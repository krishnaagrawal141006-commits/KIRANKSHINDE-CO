/**
 * CA Kiran K. Shinde & Co. — NaraRouter AI Integration
 * OpenAI-compatible multi-model gateway (https://router.bynara.id/v1)
 * Used for:
 *   1. Bank Statement Narration Auto-Categorization into Tally Ledgers
 *   2. CA Tax & Anomaly Detection
 */

const https = require('https');

class NaraRouterAI {
  constructor(apiKey = process.env.NARAROUTER_API_KEY || '', baseUrl = process.env.NARAROUTER_BASE_URL || 'https://router.bynara.id/v1') {
    this.apiKey = String(apiKey || '').trim();
    this.baseUrl = baseUrl;
    this.model = 'deepseek-v4.1-flash-fast'; // Fast & optimized for Indian accounting narrations
  }

  request(endpoint, postData) {
    return new Promise((resolve, reject) => {
      if (!this.apiKey) {
        return reject(new Error('NARAROUTER_API_KEY is not configured. Set it in your environment to enable AI categorization.'));
      }
      const url = new URL(this.baseUrl + endpoint);
      const dataStr = JSON.stringify(postData);

      const req = https.request({
        hostname: url.hostname,
        port: url.port || 443,
        path: url.pathname + (url.search || ''),
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Length': Buffer.byteLength(dataStr)
        }
      }, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(parsed);
            } else {
              reject(new Error(parsed.error?.message || `HTTP ${res.statusCode}: ${body}`));
            }
          } catch (e) {
            reject(new Error(`Failed to parse AI response: ${body}`));
          }
        });
      });

      req.on('error', reject);
      req.setTimeout(15000, () => {
        req.destroy();
        reject(new Error('NaraRouter AI request timed out.'));
      });

      req.write(dataStr);
      req.end();
    });
  }

  /**
   * Classifies a batch of bank narrations into standard CA Tally Ledgers
   */
  async classifyNarrations(transactions = []) {
    if (!transactions.length) return [];

    const promptItems = transactions.map((tx, idx) => ({
      index: idx,
      narration: tx.narration,
      type: tx.debit > 0 ? 'Debit (Expense/Payment)' : 'Credit (Income/Deposit)',
      amount: tx.debit > 0 ? tx.debit : tx.credit
    }));

    const systemPrompt = `You are an expert Indian Chartered Accountant assistant for CA Kiran K. Shinde & Co.
Your job is to classify Indian Bank Statement narrations (UPI, NEFT, IMPS, POS, ATM, Netbanking) into standard TallyPrime Ledgers.

Standard Tally Ledgers list:
- Staff Welfare & Pantry Expense (Swiggy, Zomato, Dmart, Food, Groceries)
- Conveyance & Fuel Expenses (Petrol, HPCL, IOCL, BPCL, Uber, Ola)
- Telephone, Mobile & Internet (Jio, Airtel, Vodafone, BSNL)
- Printing, Stationery & Office Supplies (Xerox, Paper, Stationery)
- Professional Fees / Legal & Audit Fees (Fees received or paid)
- Bank Charges & Interest (SMS charges, Min balance fee, Locker fee, Interest)
- GST Payable / Tax Paid (CBIC, GST PMT-06, Income tax advance)
- Cash-in-Hand / ATM Contra (ATM wdl, Cash deposit)
- Sundry Debtors (Client payments received via UPI/NEFT)
- Sundry Creditors (Vendor/Supplier payments)
- Director / Partner Remuneration (Salaries, partner drawings)

Return ONLY a valid JSON array of objects with keys:
- "index": number
- "suggestedLedger": string (one of the standard Tally ledger names)
- "voucherType": string ("Payment" or "Receipt" or "Contra")
- "confidence": number (e.g. 0.95)`;

    const userPrompt = `Classify these bank statement items:\n${JSON.stringify(promptItems, null, 2)}`;

    try {
      const response = await this.request('/chat/completions', {
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1
      });

      const content = response.choices?.[0]?.message?.content || '[]';
      // Strip markdown code fences if model wrapped in ```json
      const cleanJson = content.replace(/```json/gi, '').replace(/```/g, '').trim();
      const classifications = JSON.parse(cleanJson);

      return classifications;
    } catch (err) {
      console.error('NaraRouter Classification Error:', err.message);
      throw err;
    }
  }

  /**
   * Smart single-transaction analyzer for Tally Bridge queue items.
   * Distinguishes real Client Bills (Sales -> generate Invoice PDF) from
   * Bank/Wallet/Expense entries (Receipt/Payment/Contra -> Tally entry ONLY, no bill PDF).
   */
  classifyQueueTransactionFast(item = {}) {
    const rawText = `${item.client_name || ''} ${item.narration || ''} ${item.service || ''}`.toLowerCase();
    const vTypeRaw = String(item.voucher_type || '').toLowerCase();

    // 1. Bank Interest
    if (/\b(interest cr|int\.? pd|interest credit|savings int|fd interest)\b/i.test(rawText)) {
      return {
        isClientBill: false,
        generateInvoicePdf: false,
        voucherType: 'Receipt',
        ledgerName: 'Bank Interest Received',
        parentGroup: 'Indirect Incomes',
        serviceDescription: item.narration || 'Bank Interest Credited',
        reason: 'Bank Interest Credit',
      };
    }

    // 2. Cashback / Rewards
    if (/\b(cashback|reward|cash back|fire cashback|promo bonus)\b/i.test(rawText)) {
      return {
        isClientBill: false,
        generateInvoicePdf: false,
        voucherType: 'Receipt',
        ledgerName: 'Cashback & Incentives',
        parentGroup: 'Indirect Incomes',
        serviceDescription: item.narration || 'Cashback / Reward Received',
        reason: 'Cashback / Reward',
      };
    }

    // 3. Wallet / Self Fund Transfer / Add Funds
    if (/\b(add funds|self transfer|wallet topup|add money|internal transfer)\b/i.test(rawText)) {
      return {
        isClientBill: false,
        generateInvoicePdf: false,
        voucherType: 'Contra',
        ledgerName: 'Wallet / Self Bank Transfer',
        parentGroup: 'Bank Accounts',
        serviceDescription: item.narration || 'Fund Transfer / Add Funds',
        reason: 'Self / Wallet Transfer',
      };
    }

    // 4. Common Expenses (Food, Travel, Telecom, Software, Rent)
    if (/\b(swiggy|zomato|dmart|grocery|pantry|tea|coffee)\b/i.test(rawText)) {
      return {
        isClientBill: false,
        generateInvoicePdf: false,
        voucherType: 'Payment',
        ledgerName: 'Staff Welfare & Pantry Expense',
        parentGroup: 'Indirect Expenses',
        serviceDescription: item.narration || 'Pantry / Staff Expense',
        reason: 'Pantry Expense',
      };
    }
    if (/\b(petrol|diesel|fuel|hpcl|iocl|bpcl|uber|ola|rapido|metro)\b/i.test(rawText)) {
      return {
        isClientBill: false,
        generateInvoicePdf: false,
        voucherType: 'Payment',
        ledgerName: 'Conveyance & Fuel Expenses',
        parentGroup: 'Indirect Expenses',
        serviceDescription: item.narration || 'Travel / Fuel Expense',
        reason: 'Conveyance Expense',
      };
    }
    if (/\b(jio|airtel|vodafone|vi |bsnl|broadband|recharge)\b/i.test(rawText)) {
      return {
        isClientBill: false,
        generateInvoicePdf: false,
        voucherType: 'Payment',
        ledgerName: 'Telephone & Internet Expenses',
        parentGroup: 'Indirect Expenses',
        serviceDescription: item.narration || 'Telecom / Internet Bill',
        reason: 'Telecom Expense',
      };
    }

    // 5. Real CA Client Services / Invoices
    const isCaService = /\b(itr|income tax|gst|gstr|tds|26q|24q|audit|44ab|3cd|roc|aoc|mgt|ptrc|ptec|incorporation|accounting|bookkeeping|consultancy|advisory|retainership|professional fees)\b/i.test(rawText);
    const isExplicitSales = vTypeRaw === 'sales' || vTypeRaw === 'proforma' || String(item.source_type || '').toLowerCase() === 'invoice';

    if (isCaService || isExplicitSales) {
      let ledgerName = item.sales_ledger && item.sales_ledger !== 'Professional Fees Account' ? item.sales_ledger : 'Professional Consultancy Fees';
      if (/gst/i.test(rawText)) ledgerName = 'GST Compliance & Return Fees';
      else if (/audit|3cd|44ab/i.test(rawText)) ledgerName = 'Audit & Assurance Fees';
      else if (/itr|income tax|tds|26q/i.test(rawText)) ledgerName = 'Income Tax & TDS Fees';
      else if (/roc|mca|aoc|mgt|incorporation/i.test(rawText)) ledgerName = 'ROC & Corporate Filing Fees';

      return {
        isClientBill: true,
        generateInvoicePdf: true,
        voucherType: vTypeRaw === 'receipt' ? 'Receipt' : 'Sales',
        ledgerName,
        parentGroup: 'Direct Incomes',
        serviceDescription: item.service || item.narration || ledgerName,
        reason: 'CA Professional Service Bill',
      };
    }

    // 6. Fallback: Receipt / Misc Bank entry (no blind Invoice PDF!)
    if (vTypeRaw === 'receipt') {
      return {
        isClientBill: false,
        generateInvoicePdf: false,
        voucherType: 'Receipt',
        ledgerName: item.sales_ledger || 'Misc Receipts',
        parentGroup: 'Indirect Incomes',
        serviceDescription: item.narration || item.client_name || 'Bank Receipt',
        reason: 'General Receipt',
      };
    }

    return {
      isClientBill: false,
      generateInvoicePdf: false,
      voucherType: item.voucher_type || 'Journal',
      ledgerName: item.sales_ledger || 'General Ledger Entry',
      parentGroup: 'Indirect Incomes',
      serviceDescription: item.narration || item.client_name || 'General Entry',
      reason: 'Unclassified Entry (Review Recommended)',
    };
  }

  async classifyQueueTransactionSmart(item = {}) {
    const fast = this.classifyQueueTransactionFast(item);
    // If fast engine matched a specific rule, return immediately (0ms, no API cost)
    if (fast.reason !== 'Unclassified Entry (Review Recommended)') {
      return fast;
    }
    // Otherwise ask NaraRouter AI to analyze narration & code
    try {
      const prompt = `Analyze this Indian accounting / bank transaction and return ONLY a JSON object with keys:
"isClientBill" (boolean: true ONLY if this is a billable CA/professional service invoice to a client, false for bank interest/cashback/transfers/expenses),
"generateInvoicePdf" (boolean: same as isClientBill),
"voucherType" ("Sales" | "Receipt" | "Payment" | "Contra" | "Journal"),
"ledgerName" (string: clean Tally ledger name like "Bank Interest Received", "Cashback & Incentives", "GST Compliance Fees", "Office Expenses"),
"parentGroup" ("Direct Incomes" | "Indirect Incomes" | "Indirect Expenses" | "Bank Accounts"),
"serviceDescription" (string: clean 3-6 word description).

Transaction: ${JSON.stringify({ client: item.client_name, narration: item.narration, amount: item.amount, voucher_type: item.voucher_type })}`;

      const res = await this.request('/chat/completions', {
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
      });
      const content = res.choices?.[0]?.message?.content || '{}';
      const parsed = JSON.parse(content.replace(/```json/gi, '').replace(/```/g, '').trim());
      if (parsed && parsed.ledgerName) {
        return { ...fast, ...parsed, reason: 'AI Classified' };
      }
    } catch {
      // Fallback safely to fast result
    }
    return fast;
  }
}

module.exports = NaraRouterAI;

