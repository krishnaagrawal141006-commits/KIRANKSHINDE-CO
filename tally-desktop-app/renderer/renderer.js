
// UI Controller for Kiran Tally Bridge Desktop App (v1.3)

const btnMinimize = document.getElementById('btnMinimize');
const btnClose = document.getElementById('btnClose');
const btnToggleSync = document.getElementById('btnToggleSync');
const toggleSyncText = document.getElementById('toggleSyncText');
const btnForceSync = document.getElementById('btnForceSync');
const btnOpenAdmin = document.getElementById('btnOpenAdmin');
const btnClearLogs = document.getElementById('btnClearLogs');

const tallyPill = document.getElementById('tallyPill');
const tallyPillText = document.getElementById('tallyPillText');
const tallyCompanyVal = document.getElementById('tallyCompanyVal');
const tallyPortVal = document.getElementById('tallyPortVal');
const tallyPeriodVal = document.getElementById('tallyPeriodVal');

const cloudPill = document.getElementById('cloudPill');
const cloudPillText = document.getElementById('cloudPillText');
const lastSyncVal = document.getElementById('lastSyncVal');

const countSynced = document.getElementById('countSynced');
const countPending = document.getElementById('countPending');
const countFailed = document.getElementById('countFailed');
const consoleBody = document.getElementById('consoleBody');

// Bank Converter Elements
const navTabs = document.querySelectorAll('.nav-tab');
const tabPanes = document.querySelectorAll('.tab-pane');
const bankDropzone = document.getElementById('bankDropzone');
const btnBrowseBankPdf = document.getElementById('btnBrowseBankPdf');
document.getElementById('btnOpenBankConverterSource')?.addEventListener('click', () => {
  window.api.openBankConverterSource();
});
const bankFileInput = document.getElementById('bankFileInput');
const bankResultCard = document.getElementById('bankResultCard');
const resBankName = document.getElementById('resBankName');
const resFileName = document.getElementById('resFileName');
const resFilePath = document.getElementById('resFilePath');
const resTxCount = document.getElementById('resTxCount');
const resTotalDebit = document.getElementById('resTotalDebit');
const resTotalCredit = document.getElementById('resTotalCredit');
const resPreviewBody = document.getElementById('resPreviewBody');
const btnOpenExcelFile = document.getElementById('btnOpenExcelFile');
const btnShowInFolder = document.getElementById('btnShowInFolder');
const btnAiClassify = document.getElementById('btnAiClassify');

let lastGeneratedExcelPath = null;
let currentBankTransactions = [];
let isPaused = false;

// 1. Tab Switching
navTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const targetId = tab.getAttribute('data-tab');
    navTabs.forEach(t => t.classList.remove('active'));
    tabPanes.forEach(p => p.classList.remove('active'));

    tab.classList.add('active');
    const targetPane = document.getElementById(targetId);
    if (targetPane) targetPane.classList.add('active');
  });
});

// 2. Window Controls
btnMinimize?.addEventListener('click', () => window.api?.minimize());
btnClose?.addEventListener('click', () => window.api?.close());

// 3. Action Buttons
btnToggleSync?.addEventListener('click', () => {
  window.api?.togglePause();
});

btnForceSync?.addEventListener('click', () => {
  window.api?.forceSync();
});

btnOpenAdmin?.addEventListener('click', () => {
  window.api?.openAdminSite();
});

btnClearLogs?.addEventListener('click', () => {
  consoleBody.innerHTML = '';
});

// 4. Bank Converter Logic (100% Deterministic & Offline)
async function processBankPdf(filePath) {
  if (!filePath) return;
  appendLog({ level: 'info', text: `Analyzing statement: ${filePath}...`, time: new Date().toLocaleTimeString('en-IN') });

  try {
    const res = await window.api?.convertBankPdf(filePath);
    if (!res || !res.success) {
      alert(`Conversion Failed: ${res?.error || 'Could not parse tabular transactions from this PDF.'}`);
      return;
    }

    lastGeneratedExcelPath = res.outputPath;

    // Display Result Card
    if (bankResultCard) bankResultCard.style.display = 'flex';
    if (resBankName) resBankName.textContent = res.bankName;
    if (resFileName) resFileName.textContent = res.fileName;
    if (resFilePath) resFilePath.textContent = res.outputPath;
    if (resTxCount) resTxCount.textContent = `${res.transactionCount} Rows`;
    if (resTotalDebit) resTotalDebit.textContent = `₹ ${Number(res.totalDebit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    if (resTotalCredit) resTotalCredit.textContent = `₹ ${Number(res.totalCredit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

    currentBankTransactions = res.transactions || [];

    // Populate Preview Table with AI Ledger Column & Tally Status
    if (resPreviewBody) {
      resPreviewBody.innerHTML = currentBankTransactions.map((tx, idx) => {
        const isDebit = Number(tx.debit || 0) > 0;
        const vchTag = isDebit ? '<span style="background:rgba(244,63,94,0.15); color:#fda4af; padding:1px 5px; border-radius:3px; font-size:0.68rem; font-weight:700;">PAYMENT</span>' : '<span style="background:rgba(16,185,129,0.15); color:#6ee7b7; padding:1px 5px; border-radius:3px; font-size:0.68rem; font-weight:700;">RECEIPT</span>';
        return `
        <tr>
          <td>${tx.date}</td>
          <td title="${tx.narration}">${tx.narration.slice(0, 42)}...</td>
          <td>${tx.refNo || '-'}</td>
          <td style="color: ${tx.debit > 0 ? '#f43f5e' : 'inherit'}; font-weight: ${tx.debit > 0 ? '700' : '400'};">
            ${tx.debit > 0 ? '₹ ' + Number(tx.debit).toLocaleString('en-IN') : '-'}
          </td>
          <td style="color: ${tx.credit > 0 ? '#10b981' : 'inherit'}; font-weight: ${tx.credit > 0 ? '700' : '400'};">
            ${tx.credit > 0 ? '₹ ' + Number(tx.credit).toLocaleString('en-IN') : '-'}
          </td>
          <td>₹ ${Number(tx.balance || 0).toLocaleString('en-IN')}</td>
          <td id="txLedgerCell_${idx}">
            <div style="display:flex; align-items:center; gap:4px;">
              ${vchTag}
              <span style="color: var(--text-dim); font-size: 0.74rem;">${isDebit ? 'Sundry Creditors' : 'Sundry Debtors'}</span>
            </div>
          </td>
          <td id="txStatusCell_${idx}">
            <span style="color: var(--text-dim); font-size: 0.74rem; background: rgba(255,255,255,0.04); padding: 2px 6px; border-radius: 4px;">Ready</span>
          </td>
        </tr>
      `;
      }).join('');
    }

    appendLog({
      level: 'success',
      text: `✅ Generated Excel! ${res.bankName} (${res.transactionCount} txns). Saved to: ${res.fileName}`,
      time: new Date().toLocaleTimeString('en-IN')
    });
  } catch (err) {
    alert('Error converting PDF: ' + err.message);
  }
}

// 2b. NaraRouter AI Auto-Categorize Button
btnAiClassify?.addEventListener('click', async () => {
  if (!currentBankTransactions || currentBankTransactions.length === 0) {
    alert('Please select and convert a bank statement first.');
    return;
  }

  btnAiClassify.disabled = true;
  btnAiClassify.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Categorizing with AI...';

  try {
    const aiRes = await window.api?.classifyBankNarrations(currentBankTransactions);
    if (aiRes && aiRes.success && Array.isArray(aiRes.classifications)) {
      aiRes.classifications.forEach(c => {
        if (currentBankTransactions[c.index]) {
          currentBankTransactions[c.index].suggestedLedger = c.suggestedLedger;
          currentBankTransactions[c.index].voucherType = c.voucherType;
        }
        const cell = document.getElementById(`txLedgerCell_${c.index}`);
        if (cell) {
          const vType = (c.voucherType || 'Payment').toUpperCase();
          const badgeColor = vType === 'RECEIPT' ? 'rgba(16,185,129,0.2); color:#6ee7b7;' : (vType === 'CONTRA' ? 'rgba(245,158,11,0.2); color:#fcd34d;' : 'rgba(99,102,241,0.2); color:#a5b4fc;');
          cell.innerHTML = `
            <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <span style="background:${badgeColor} padding:1px 5px; border-radius:3px; font-size:0.68rem; font-weight:700;">${vType}</span>
              <span style="background: rgba(99,102,241,0.15); color: #c7d2fe; border: 1px solid rgba(99,102,241,0.25); padding: 2px 6px; border-radius: 4px; font-weight: 600; font-size: 0.74rem;">
                ${c.suggestedLedger}
              </span>
            </div>`;
        }
      });
      alert(`✅ Success: AI tagged ${aiRes.classifications.length} bank transactions into Tally Ledgers!`);
    } else {
      const errMsg = aiRes?.error || 'Unknown error';
      if (errMsg.includes('telegram_required')) {
        alert('⚠️ NaraRouter Activation Notice:\nPlease open your NaraRouter dashboard (https://router.bynara.id/settings) and bind your Telegram account once to activate completions for this API key.');
      } else {
        alert('NaraRouter AI Notice: ' + errMsg);
      }
    }
  } catch (e) {
    alert('AI Error: ' + e.message);
  } finally {
    btnAiClassify.disabled = false;
    btnAiClassify.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> AI Auto-Tag Ledgers';
  }
});

// 2c. Suvit-Style Direct Auto-Posting to TallyPrime (Port 9000)
const btnPushBankToTally = document.getElementById('btnPushBankToTally');
const bankLedgerInput = document.getElementById('bankLedgerInput');
const bankLedgerList = document.getElementById('bankLedgerList');

// Auto-populate Tally Bank Ledgers
async function populateTallyBankLedgers() {
  try {
    const list = await window.api?.getTallyBankLedgers();
    if (Array.isArray(list) && list.length && bankLedgerList) {
      bankLedgerList.innerHTML = list.map(b => `<option value="${b}">`).join('');
      if (list[0] && bankLedgerInput && !bankLedgerInput.value) {
        bankLedgerInput.value = list[0];
      }
    }
  } catch (e) {}
}
populateTallyBankLedgers();

btnPushBankToTally?.addEventListener('click', async () => {
  if (!currentBankTransactions || !currentBankTransactions.length) {
    alert('Please select and convert a bank statement first.');
    return;
  }

  const bankLedger = (bankLedgerInput?.value || 'HDFC Bank Ltd').trim();
  const confirmed = confirm(`Are you sure you want to Auto-Post ${currentBankTransactions.length} transactions directly into TallyPrime (Port 9000)?\n\nBank Ledger: ${bankLedger}\nVouchers: Payment, Receipt & Contra with auto-created ledgers.`);
  if (!confirmed) return;

  btnPushBankToTally.disabled = true;
  btnPushBankToTally.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Auto-Posting to Tally...';

  // Mark all rows as Syncing
  currentBankTransactions.forEach((_, idx) => {
    const cell = document.getElementById(`txStatusCell_${idx}`);
    if (cell) cell.innerHTML = '<span style="color:#38bdf8; font-size:0.74rem;"><i class="fa-solid fa-circle-notch fa-spin"></i> Posting...</span>';
  });

  try {
    const res = await window.api?.postBankTxsToTally({
      transactions: currentBankTransactions,
      bankLedger: bankLedger
    });

    if (res && res.success) {
      if (Array.isArray(res.results)) {
        res.results.forEach(r => {
          const cell = document.getElementById(`txStatusCell_${r.index}`);
          if (cell) {
            if (r.success) {
              cell.innerHTML = '<span style="color:#10b981; font-weight:700; font-size:0.74rem;"><i class="fa-solid fa-check"></i> Posted</span>';
            } else {
              cell.innerHTML = `<span style="color:#f43f5e; font-size:0.74rem;" title="${r.error || ''}"><i class="fa-solid fa-triangle-exclamation"></i> Error</span>`;
            }
          }
        });
      }
      alert(`🎉 Suvit-Style Tally Sync Complete!\n\n✅ ${res.posted} Vouchers posted into Tally DayBook for "${res.company}".\n⚠️ ${res.failed} Failed.`);
    } else {
      alert(`❌ Tally Sync Failed: ${res?.error || 'Unknown error'}`);
    }
  } catch (err) {
    alert(`Error: ${err.message}`);
  } finally {
    btnPushBankToTally.disabled = false;
    btnPushBankToTally.innerHTML = '<i class="fa-solid fa-bolt"></i> Auto-Post to Tally (Suvit Style)';
  }
});

// Browse Button
btnBrowseBankPdf?.addEventListener('click', async () => {
  const selectedPath = await window.api?.browseBankPdf();
  if (selectedPath) {
    processBankPdf(selectedPath);
  }
});

// Drag & Drop
if (bankDropzone) {
  ['dragenter', 'dragover'].forEach(eventName => {
    bankDropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      bankDropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(eventName => {
    bankDropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      bankDropzone.classList.remove('dragover');
    });
  });

  bankDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].path) {
      processBankPdf(files[0].path);
    }
  });
}

btnOpenExcelFile?.addEventListener('click', () => {
  if (lastGeneratedExcelPath) {
    window.api?.openFileInExplorer(lastGeneratedExcelPath);
  }
});

btnShowInFolder?.addEventListener('click', () => {
  if (lastGeneratedExcelPath) {
    window.api?.openFileInExplorer(lastGeneratedExcelPath);
  }
});

// 5. Log & Stats Helpers
function appendLog(log) {
  if (!consoleBody) return;
  const entry = document.createElement('div');
  entry.className = `log-entry log-${log.level || 'info'}`;

  const time = document.createElement('span');
  time.className = 'log-time';
  time.textContent = `[${log.time || new Date().toLocaleTimeString('en-IN')}]`;

  const tag = document.createElement('span');
  tag.className = `log-tag tag-${log.level || 'info'}`;
  tag.textContent = (log.level || 'INFO').toUpperCase();

  const text = document.createElement('span');
  text.className = 'log-text';
  text.textContent = log.text;

  entry.appendChild(time);
  entry.appendChild(tag);
  entry.appendChild(text);

  consoleBody.appendChild(entry);
  consoleBody.scrollTop = consoleBody.scrollHeight;
}

function updateStatsUI(stats) {
  if (!stats) return;

  // 1. Update Tally Card
  if (stats.tallyOnline) {
    if (tallyPill) {
      tallyPill.className = 'status-pill status-online';
      tallyPillText.textContent = 'CONNECTED';
    }
    if (tallyCompanyVal) {
      tallyCompanyVal.textContent = stats.activeCompany || 'Company Active';
      tallyCompanyVal.style.color = '#10b981';
    }
  } else {
    if (tallyPill) {
      tallyPill.className = 'status-pill status-offline';
      tallyPillText.textContent = 'OFFLINE';
    }
    if (tallyCompanyVal) {
      tallyCompanyVal.textContent = 'Open TallyPrime';
      tallyCompanyVal.style.color = '#f43f5e';
    }
  }

  // 2. Update Cloud Card
  if (stats.cloudOnline) {
    if (cloudPill) {
      cloudPill.className = 'status-pill status-online';
      cloudPillText.textContent = 'ONLINE';
    }
  } else {
    if (cloudPill) {
      cloudPill.className = 'status-pill status-offline';
      cloudPillText.textContent = 'CONNECTING...';
    }
  }

  // 3. Sync Pause / Running toggle
  isPaused = Boolean(stats.isPaused);
  if (btnToggleSync) {
    if (isPaused) {
      btnToggleSync.className = 'btn btn-toggle-sync paused';
      btnToggleSync.innerHTML = '<i class="fa-solid fa-pause"></i> <span id="toggleSyncText">SYNC PAUSED</span>';
    } else {
      btnToggleSync.className = 'btn btn-toggle-sync';
      btnToggleSync.innerHTML = '<i class="fa-solid fa-play"></i> <span id="toggleSyncText">SYNC RUNNING</span>';
    }
  }

  // 4. Counters
  if (countSynced) countSynced.textContent = stats.totalSynced || 0;
  if (countPending) countPending.textContent = stats.pendingCount || 0;
  if (countFailed) countFailed.textContent = stats.totalFailed || 0;

  if (lastSyncVal && stats.lastSyncTime) {
    lastSyncVal.textContent = `Last: ${stats.lastSyncTime}`;
  }
}

// 6. On DOM Ready, fetch initial state immediately from main process
window.addEventListener('DOMContentLoaded', async () => {
  try {
    const data = await window.api?.getInitialState();
    if (data && data.stats) {
      updateStatsUI(data.stats);
    }
    if (data && Array.isArray(data.logs)) {
      data.logs.forEach(l => appendLog(l));
    }
  } catch (e) {
    console.error('Error getting initial state:', e);
  }
});

// 7. Listen for continuous real-time updates from engine
window.api?.onStats((stats) => {
  updateStatsUI(stats);
});

window.api?.onLog((logData) => {
  appendLog(logData);
});

// 8. Client Document Vault Manager
const btnRefreshVault = document.getElementById('btnRefreshVault');
const btnOpenVaultRoot = document.getElementById('btnOpenVaultRoot');
const vaultClientsList = document.getElementById('vaultClientsList');
const vaultSearchInput = document.getElementById('vaultSearchInput');

let cachedVaultClients = [];

async function loadClientVault() {
  if (!vaultClientsList) return;
  vaultClientsList.innerHTML = `
    <div style="text-align: center; padding: 40px; color: var(--text-dim);">
      <i class="fa-solid fa-spinner fa-spin" style="font-size: 1.5rem; margin-bottom: 10px;"></i>
      <p>Loading local client folders...</p>
    </div>`;

  try {
    const clients = await window.api?.getClientVaults() || [];
    cachedVaultClients = clients;
    renderVaultClients(clients);
  } catch (err) {
    vaultClientsList.innerHTML = `<div style="padding: 20px; color: var(--color-rose);">Failed to load vault: ${err.message}</div>`;
  }
}

function renderVaultClients(clients) {
  if (!vaultClientsList) return;
  if (!clients || clients.length === 0) {
    vaultClientsList.innerHTML = `
      <div style="text-align: center; padding: 50px 20px; background: rgba(255,255,255,0.02); border: 1px dashed rgba(255,255,255,0.1); border-radius: 12px;">
        <i class="fa-regular fa-folder-open" style="font-size: 2.2rem; color: var(--text-dim); margin-bottom: 12px;"></i>
        <h4 style="margin: 0 0 6px;">No Client Vault Folders Yet</h4>
        <p style="color: var(--text-dim); font-size: 0.88rem; max-width: 440px; margin: 0 auto;">
          Client folders are created automatically when invoices sync from the website or when client files are placed in storage.
        </p>
      </div>`;
    return;
  }

  vaultClientsList.innerHTML = clients.map(c => {
    const kyc = c.subCount?.['01_KYC_and_Certificates'] || 0;
    const gst = c.subCount?.['02_GST_Documents'] || 0;
    const tax = c.subCount?.['03_Income_Tax_and_Audit'] || 0;
    const bank = c.subCount?.['04_Bank_Statements_and_Bills'] || 0;
    const work = c.subCount?.['05_CA_Employee_Work_Papers'] || 0;

    return `
      <div class="card" style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border: 1px solid rgba(255,255,255,0.06); background: rgba(15,23,42,0.6);">
        <div style="flex: 1;">
          <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
            <i class="fa-solid fa-folder text-blue" style="font-size: 1.25rem;"></i>
            <h4 style="margin: 0; font-size: 1.05rem; font-weight: 700; color: #f8fafc;">${c.name}</h4>
            <span style="font-size: 0.72rem; padding: 2px 8px; border-radius: 4px; background: rgba(59,130,246,0.15); color: #60a5fa; font-weight: 600;">
              ${c.totalFiles} files
            </span>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap; font-size: 0.76rem;">
            <span style="color: var(--text-dim); background: rgba(255,255,255,0.03); padding: 2px 6px; border-radius: 4px;">KYC: <strong style="color: #cbd5e1;">${kyc}</strong></span>
            <span style="color: var(--text-dim); background: rgba(255,255,255,0.03); padding: 2px 6px; border-radius: 4px;">GST: <strong style="color: #cbd5e1;">${gst}</strong></span>
            <span style="color: var(--text-dim); background: rgba(255,255,255,0.03); padding: 2px 6px; border-radius: 4px;">Tax/Audit: <strong style="color: #cbd5e1;">${tax}</strong></span>
            <span style="color: var(--text-dim); background: rgba(255,255,255,0.03); padding: 2px 6px; border-radius: 4px;">Bank: <strong style="color: #cbd5e1;">${bank}</strong></span>
            <span style="color: var(--text-dim); background: rgba(255,255,255,0.03); padding: 2px 6px; border-radius: 4px;">Work Papers: <strong style="color: #cbd5e1;">${work}</strong></span>
          </div>
        </div>
        <div>
          <button class="btn btn-secondary btn-open-client-vault" data-path="${c.folderPath}" style="padding: 6px 14px; font-size: 0.85rem;">
            <i class="fa-regular fa-folder-open"></i> Open in Explorer
          </button>
        </div>
      </div>
    `;
  }).join('');

  document.querySelectorAll('.btn-open-client-vault').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const p = e.currentTarget.getAttribute('data-path');
      window.api?.openClientVault(p);
    });
  });
}

btnRefreshVault?.addEventListener('click', () => loadClientVault());

btnOpenVaultRoot?.addEventListener('click', () => {
  window.api?.openClientVault('');
});

vaultSearchInput?.addEventListener('input', (e) => {
  const q = String(e.target.value || '').toLowerCase().trim();
  if (!q) {
    renderVaultClients(cachedVaultClients);
    return;
  }
  const filtered = cachedVaultClients.filter(c => c.name.toLowerCase().includes(q) || c.folderName.toLowerCase().includes(q));
  renderVaultClients(filtered);
});

// Load vault when clicking on Vault tab
navTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    if (tab.getAttribute('data-tab') === 'tab-vault') {
      loadClientVault();
    }
  });
});

// ================= 4. WHATSAPP WEB AUTO-DISPATCHER =================
const btnLaunchWhatsAppWeb = document.getElementById('btnLaunchWhatsAppWeb');
const btnLaunchPythonWaBot = document.getElementById('btnLaunchPythonWaBot');
const chkAutoDispatch = document.getElementById('chkAutoDispatch');
const waDispatchTableBody = document.getElementById('waDispatchTableBody');

btnLaunchWhatsAppWeb?.addEventListener('click', () => {
  window.api?.openWhatsAppWeb();
});

btnLaunchPythonWaBot?.addEventListener('click', async () => {
  btnLaunchPythonWaBot.disabled = true;
  btnLaunchPythonWaBot.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Launching Python Bot...';
  try {
    const res = await window.api?.launchPythonWaBot();
    if (res && res.ok) {
      btnLaunchPythonWaBot.innerHTML = res.alreadyRunning
        ? '<i class="fa-solid fa-check-double"></i> Python Bot Already Active!'
        : '<i class="fa-solid fa-check"></i> Python Bot Running!';
    } else {
      alert('Could not launch Python Bot: ' + (res?.error || 'Unknown error'));
    }
  } finally {
    setTimeout(() => {
      btnLaunchPythonWaBot.disabled = false;
      btnLaunchPythonWaBot.innerHTML = '<i class="fa-brands fa-python"></i> Start Python Auto-Sender Bot';
    }, 3000);
  }
});

window.sendInvoiceFromTable = async function(invoiceId, clientName, amount, voucherNo, btn) {
  const row = btn ? btn.closest('tr') : null;
  const phoneInput = row ? row.querySelector('.wa-phone-input') : null;
  const phone = phoneInput ? phoneInput.value.trim() : '';

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Opening...';
  }

  try {
    // Generate PDF in background first so it is available locally
    window.api?.generateInvoicePdf({
      invoiceId,
      clientName,
      amount,
      voucherNo,
      service: 'Statutory Compliance & Professional CA Consultancy Fees'
    });

    const res = await window.api?.sendWhatsAppInvoice({
      phone,
      invoiceId,
      clientName,
      amount,
      voucherNo
    });

    if (btn) {
      btn.innerHTML = '<i class="fa-solid fa-check"></i> Dispatched';
      btn.style.background = '#059669';
      setTimeout(() => {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-brands fa-whatsapp"></i> Send on WhatsApp';
        btn.style.background = '#10b981';
      }, 3000);
    }
  } catch (err) {
    alert('Failed to launch WhatsApp Web: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-brands fa-whatsapp"></i> Send on WhatsApp';
    }
  }
};

window.generatePdfFromTable = async function(invoiceId, clientName, amount, voucherNo) {
  try {
    const res = await window.api?.generateInvoicePdf({
      invoiceId,
      clientName,
      amount,
      voucherNo,
      service: 'Statutory Compliance & Professional CA Consultancy Fees'
    });
    if (res && res.ok) {
      alert(`✅ Invoice PDF generated successfully!\n\nSaved at:\n${res.pdfPath}`);
      window.api?.openFileInExplorer(res.pdfPath);
    } else {
      alert('Error generating PDF: ' + (res?.error || 'Unknown'));
    }
  } catch (e) {
    alert('PDF Generation failed: ' + e.message);
  }
};

// Listen for auto-synced vouchers from TallyPrime engine
window.api?.onWhatsAppVoucherReady((data) => {
  if (!waDispatchTableBody) return;
  const invId = data.sourceId || 'INV-SYNC';
  const cName = data.clientName || 'Client';
  const amt = Number(data.amount || 0);
  const vch = data.voucherNo || 'Auto';
  const vType = data.voucherType || 'Sales';
  const ledgerName = data.ledgerName || 'Professional Consultancy Fees';
  const svcDesc = data.serviceDescription || ledgerName;
  const isBill = Boolean(data.generateInvoicePdf);

  // Check if row already exists
  const existing = Array.from(waDispatchTableBody.querySelectorAll('tr')).find(tr => tr.innerText.includes(invId));
  if (!existing) {
    const tr = document.createElement('tr');
    tr.style.animation = 'fadeIn 0.3s ease';
    const badgeColor = isBill ? '#10b981' : '#f59e0b';
    const badgeLabel = isBill ? `${vType} (Bill PDF)` : `${vType} (Entry Only)`;
    tr.innerHTML = `
      <td>
        <strong>${invId}</strong><br>
        <small style="color:#10b981;">Tally #${vch}</small>
        <span style="display:inline-block; margin-left:4px; padding:1px 6px; border-radius:4px; font-size:0.68rem; font-weight:700; background:rgba(255,255,255,0.08); color:${badgeColor};">${badgeLabel}</span>
      </td>
      <td>
        <strong>${cName}</strong><br>
        <small class="row-ledger-label" style="color:#94a3b8;">${ledgerName}</small>
      </td>
      <td><strong style="color:#fff;">₹ ${amt.toLocaleString('en-IN')}</strong></td>
      <td>
        <input type="text" class="wa-phone-input" placeholder="Enter mobile" style="padding:4px 8px; border-radius:4px; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.15); color:#fff; font-size:0.78rem; width:130px;">
      </td>
      <td style="text-align:right; white-space:nowrap;">
        <button class="btn btn-secondary" onclick="editSyncedRow('${invId}', '${cName.replace(/'/g, "\\'")}', ${amt}, '${vch}', this)" style="padding:5px 8px; font-size:0.75rem; margin-right:4px; border-radius:5px; cursor:pointer;" title="Edit Ledger / Service / Bill">
          <i class="fa-solid fa-pen"></i> Edit
        </button>
        <button class="btn btn-secondary" onclick="sendInvoiceFromTable('${invId}', '${cName.replace(/'/g, "\\'")}', ${amt}, '${vch}', this)" style="padding:5px 10px; font-size:0.75rem; background:#10b981; color:#fff; border:none; border-radius:5px; font-weight:700; cursor:pointer;">
          <i class="fa-brands fa-whatsapp"></i> WhatsApp
        </button>
        <button class="btn btn-secondary" onclick="window.api?.generateInvoicePdf({ invoiceId: '${invId}', clientName: '${cName.replace(/'/g, "\\'")}', amount: ${amt}, voucherNo: '${vch}', ledgerName: this.dataset.ledger || '${ledgerName.replace(/'/g, "\\'")}', service: this.dataset.service || '${svcDesc.replace(/'/g, "\\'")}' })" data-ledger="${ledgerName.replace(/"/g, '&quot;')}" data-service="${svcDesc.replace(/"/g, '&quot;')}" style="padding:5px 10px; font-size:0.75rem; margin-left:4px; border-radius:5px; cursor:pointer;" title="Generate & Save Local PDF">
          <i class="fa-solid fa-file-pdf text-rose"></i> PDF
        </button>
      </td>
    `;
    waDispatchTableBody.prepend(tr);
  }

  // ONLY auto-generate Invoice PDF for real Client Bills (Sales), NOT for Interest/Cashback/Add Funds!
  if (isBill && chkAutoDispatch && chkAutoDispatch.checked) {
    window.api?.generateInvoicePdf({
      invoiceId: invId,
      clientName: cName,
      amount: amt,
      voucherNo: vch,
      ledgerName,
      service: svcDesc
    });
  }
});

window.editSyncedRow = async function(invoiceId, clientName, amount, voucherNo, btn) {
  const tr = btn.closest('tr');
  const ledgerEl = tr?.querySelector('.row-ledger-label');
  const pdfBtn = tr?.querySelector('button[data-ledger]');
  const curLedger = pdfBtn?.dataset.ledger || ledgerEl?.textContent || 'Professional Consultancy Fees';
  const curService = pdfBtn?.dataset.service || curLedger;

  const newLedger = prompt(`Edit Tally Ledger / Heading for ${clientName} (${invoiceId}):`, curLedger);
  if (newLedger === null) return;
  const newService = prompt(`Edit Service / Description on Bill PDF:`, curService);
  if (newService === null) return;

  if (ledgerEl) ledgerEl.textContent = newLedger.trim() || curLedger;
  if (pdfBtn) {
    pdfBtn.dataset.ledger = newLedger.trim() || curLedger;
    pdfBtn.dataset.service = newService.trim() || curService;
  }

  if (confirm(`Regenerate Invoice PDF now with "${newLedger.trim()}"?`)) {
    await window.api?.generateInvoicePdf({
      invoiceId,
      clientName,
      amount,
      voucherNo,
      ledgerName: newLedger.trim() || curLedger,
      service: newService.trim() || curService
    });
  }
};

// ================= MULTI-CONNECTOR & CLIENT COMPANY LOCK =================
(function initMultiConnector() {
  const nameInput = document.getElementById('mcConnectorName');
  const portSelect = document.getElementById('mcTallyUrl');
  const companySelect = document.getElementById('mcLockedCompany');
  const btnScan = document.getElementById('btnScanTallyPorts');
  const btnApply = document.getElementById('btnApplyConnector');
  const lockBadge = document.getElementById('mcLockBadge');
  let scannedInstances = [];

  function populateCompaniesForUrl(url, selectedCompany = '') {
    if (!companySelect) return;
    const found = scannedInstances.find((x) => x.url === url);
    const list = found?.companies || [];
    const opts = ['<option value="">Auto (Active Tally Company)</option>'];
    list.forEach((c) => {
      opts.push(`<option value="${c.replace(/"/g, '&quot;')}">${c}</option>`);
    });
    if (selectedCompany && !list.includes(selectedCompany)) {
      opts.push(`<option value="${selectedCompany.replace(/"/g, '&quot;')}">${selectedCompany} (Saved Lock)</option>`);
    }
    companySelect.innerHTML = opts.join('');
    companySelect.value = selectedCompany || '';
  }

  function updateLockBadge(lockedCompany, url) {
    if (tallyPortVal && url) tallyPortVal.textContent = url.replace(/^https?:\/\//, '');
    if (!lockBadge) return;
    if (lockedCompany) {
      lockBadge.textContent = `LOCKED: ${lockedCompany}`;
      lockBadge.style.background = 'rgba(245,158,11,0.22)';
      lockBadge.style.color = '#fbbf24';
    } else {
      lockBadge.textContent = 'Auto Company Mode';
      lockBadge.style.background = 'rgba(16,185,129,0.16)';
      lockBadge.style.color = '#34d399';
    }
  }

  async function scanPorts() {
    if (!btnScan || !window.api?.scanTallyPorts) return;
    const orig = btnScan.innerHTML;
    btnScan.disabled = true;
    btnScan.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Scanning...';
    try {
      scannedInstances = (await window.api.scanTallyPorts()) || [];
      if (portSelect && scannedInstances.length) {
        const curVal = portSelect.value;
        portSelect.innerHTML = scannedInstances
          .map((inst) => `<option value="${inst.url}">Port ${inst.port} — ${inst.company || 'Tally Active'}</option>`)
          .join('');
        if (scannedInstances.some((i) => i.url === curVal)) portSelect.value = curVal;
        populateCompaniesForUrl(portSelect.value, companySelect?.value || '');
        const summary = scannedInstances.map((i) => `:${i.port} (${i.companies?.length || 0} co.)`).join(', ');
        appendLog({ level: 'success', text: `🔍 Scan complete: Found ${scannedInstances.length} Tally instance(s) — ${summary}`, time: new Date().toLocaleTimeString('en-IN') });
      } else {
        appendLog({ level: 'warn', text: 'No open TallyPrime instances found on ports 9000–9020. Ensure Tally XML Server is ON.', time: new Date().toLocaleTimeString('en-IN') });
      }
    } catch (e) {
      appendLog({ level: 'error', text: `Port scan failed: ${e.message}`, time: new Date().toLocaleTimeString('en-IN') });
    } finally {
      btnScan.disabled = false;
      btnScan.innerHTML = orig;
    }
  }

  portSelect?.addEventListener('change', () => {
    populateCompaniesForUrl(portSelect.value, '');
  });

  btnScan?.addEventListener('click', scanPorts);

  btnApply?.addEventListener('click', async () => {
    if (!window.api?.setTallyConnector) return;
    const payload = {
      connectorName: nameInput?.value?.trim() || 'Office Desk',
      tallyUrl: portSelect?.value || 'http://127.0.0.1:9000',
      lockedCompany: companySelect?.value || '',
    };
    await window.api.setTallyConnector(payload);
    updateLockBadge(payload.lockedCompany, payload.tallyUrl);
  });

  window.api?.getInitialState?.().then((st) => {
    const cfg = st?.config || {};
    if (nameInput && cfg.connectorName) nameInput.value = cfg.connectorName;
    if (portSelect && cfg.tallyUrl) {
      if (![...portSelect.options].some((o) => o.value === cfg.tallyUrl)) {
        const opt = document.createElement('option');
        opt.value = cfg.tallyUrl;
        opt.textContent = cfg.tallyUrl.replace(/^https?:\/\//, '');
        portSelect.appendChild(opt);
      }
      portSelect.value = cfg.tallyUrl;
    }
    populateCompaniesForUrl(cfg.tallyUrl || 'http://127.0.0.1:9000', cfg.lockedCompany || '');
    updateLockBadge(cfg.lockedCompany || '', cfg.tallyUrl || '');
    applyStaffAuthUi(cfg);
    if (cfg.staffEmail) scanPorts();
  }).catch(() => {});

  const loginOverlay = document.getElementById('staffLoginOverlay');
  const loginForm = document.getElementById('staffLoginForm');
  const loginEmail = document.getElementById('staffLoginEmail');
  const loginPass = document.getElementById('staffLoginPass');
  const loginErr = document.getElementById('staffLoginErr');
  const loginBtn = document.getElementById('staffLoginBtn');
  const staffUserPill = document.getElementById('staffUserPill');
  const staffUserLabel = document.getElementById('staffUserLabel');
  const btnStaffLogout = document.getElementById('btnStaffLogout');

  function applyStaffAuthUi(cfg = {}) {
    if (cfg.staffEmail) {
      if (loginOverlay) loginOverlay.style.display = 'none';
      if (staffUserPill) staffUserPill.style.display = 'inline-flex';
      if (staffUserLabel) staffUserLabel.textContent = `${cfg.staffName || cfg.staffEmail} (${cfg.staffRole || 'Staff'})`;
      if (btnStaffLogout) btnStaffLogout.style.display = 'inline-flex';
      if (nameInput && !nameInput.value) nameInput.value = cfg.staffName || cfg.staffEmail;
    } else {
      if (loginOverlay) loginOverlay.style.display = 'flex';
      if (staffUserPill) staffUserPill.style.display = 'none';
      if (btnStaffLogout) btnStaffLogout.style.display = 'none';
    }
  }

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (loginErr) loginErr.style.display = 'none';
    if (loginBtn) { loginBtn.disabled = true; loginBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing in...'; }
    try {
      const res = await window.api?.staffLogin({ email: loginEmail?.value, password: loginPass?.value });
      if (!res?.ok) {
        if (loginErr) { loginErr.textContent = res?.error || 'Login failed'; loginErr.style.display = 'block'; }
      } else {
        if (loginPass) loginPass.value = '';
        applyStaffAuthUi(res);
        if (nameInput) nameInput.value = `${res.staffName} (${res.staffEmail})`;
        scanPorts();
      }
    } finally {
      if (loginBtn) { loginBtn.disabled = false; loginBtn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Login & Connect Tally'; }
    }
  });

  btnStaffLogout?.addEventListener('click', async () => {
    await window.api?.staffLogout();
    applyStaffAuthUi({});
  });
})();






