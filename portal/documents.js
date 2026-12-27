document.addEventListener('DOMContentLoaded', () => {
  const phoneInput = document.getElementById('clientPhoneInput');
  const sendOtpBtn = document.getElementById('sendOtpBtn');
  const otpVerifyBox = document.getElementById('otpVerifyBox');
  const otpTargetLabel = document.getElementById('otpTargetLabel');
  const otpInput = document.getElementById('clientOtpInput');
  const verifyOtpBtn = document.getElementById('verifyOtpBtn');
  const vaultAlert = document.getElementById('vaultAlert');
  const otpAuthSection = document.getElementById('otpAuthSection');
  const vaultDocsSection = document.getElementById('vaultDocsSection');
  const vaultClientHeading = document.getElementById('vaultClientHeading');
  const vaultClientSub = document.getElementById('vaultClientSub');
  const vaultFyFilter = document.getElementById('vaultFyFilter');
  const vaultCatFilter = document.getElementById('vaultCatFilter');
  const vaultDocsList = document.getElementById('vaultDocsList');
  const vaultLogoutBtn = document.getElementById('vaultLogoutBtn');

  let challengeId = null;
  let allDocs = [];

  function showAlert(msg, isErr) {
    vaultAlert.textContent = msg;
    vaultAlert.className = `vault-alert ${isErr ? 'err' : 'ok'}`;
  }

  function clearAlert() {
    vaultAlert.className = 'vault-alert';
    vaultAlert.textContent = '';
  }

  function esc(v) {
    return String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderDocs() {
    const fy = vaultFyFilter.value;
    const cat = vaultCatFilter.value;
    const filtered = allDocs.filter((d) => (!fy || d.fy_code === fy) && (!cat || d.category === cat));
    if (!filtered.length) {
      vaultDocsList.innerHTML = `<div style="padding:24px; text-align:center; color:#64748b; border:1px dashed #cbd5e1; border-radius:12px;">No Final_Shareable documents uploaded yet for this filter. Contact CA Office if you need a specific file.</div>`;
      return;
    }
    vaultDocsList.innerHTML = filtered
      .map(
        (d) => `
      <div class="doc-row">
        <div>
          <h4><i class="fa-solid fa-file-pdf" style="color:#dc2626; margin-right:6px;"></i>${esc(d.title)}</h4>
          <div class="doc-meta">
            <span class="doc-pill">FY ${esc(d.fy_code)}</span>
            <span class="doc-pill" style="background:#dcfce7; color:#166534;">${esc(d.category)}</span>
            <span><i class="fa-regular fa-file"></i> ${esc(d.file_name)}</span>
            <span><i class="fa-regular fa-clock"></i> ${new Date(d.created_at).toLocaleDateString('en-IN')}</span>
          </div>
        </div>
        <button type="button" class="vault-btn" data-doc-id="${esc(d.id)}">
          <i class="fa-solid fa-download"></i> Download
        </button>
      </div>`
      )
      .join('');
  }

  function populateFilters() {
    const fys = [...new Set(allDocs.map((d) => d.fy_code).filter(Boolean))];
    const cats = [...new Set(allDocs.map((d) => d.category).filter(Boolean))];
    vaultFyFilter.innerHTML = `<option value="">All FY</option>${fys.map((f) => `<option value="${esc(f)}">FY ${esc(f)}</option>`).join('')}`;
    vaultCatFilter.innerHTML = `<option value="">All Categories</option>${cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}`;
  }

  sendOtpBtn.addEventListener('click', async () => {
    clearAlert();
    const phone = phoneInput.value.trim();
    if (!phone) return showAlert('Please enter your 10-digit registered mobile number.', true);
    sendOtpBtn.disabled = true;
    try {
      const res = await fetch('/api/pms?action=client-doc-request-otp', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send OTP');
      challengeId = data.challengeId;
      otpVerifyBox.style.display = 'block';
      otpTargetLabel.innerHTML = `OTP generated for <strong>${esc(data.clientName)}</strong> (${esc(data.maskedPhone)}${data.maskedEmail ? ` / ${esc(data.maskedEmail)}` : ''}). ${data.deliveryMode === 'email' ? 'Check your registered email.' : 'Ask CA Office / check WhatsApp for OTP.'}`;
      showAlert('6-digit OTP sent! Valid for 10 minutes.', false);
      otpInput.focus();
    } catch (err) {
      showAlert(err.message, true);
    } finally {
      sendOtpBtn.disabled = false;
    }
  });

  verifyOtpBtn.addEventListener('click', async () => {
    clearAlert();
    const otpCode = otpInput.value.trim();
    if (!challengeId || otpCode.length !== 6) {
      return showAlert('Please enter the 6-digit OTP.', true);
    }
    verifyOtpBtn.disabled = true;
    try {
      const res = await fetch('/api/pms?action=client-doc-verify-otp', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId, otpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'OTP verification failed');
      allDocs = data.documents || [];
      vaultClientHeading.textContent = `${data.client.name} — Final Shareable Vault`;
      vaultClientSub.textContent = `${allDocs.length} document(s) available for download`;
      populateFilters();
      renderDocs();
      otpAuthSection.style.display = 'none';
      vaultDocsSection.style.display = 'block';
    } catch (err) {
      showAlert(err.message, true);
    } finally {
      verifyOtpBtn.disabled = false;
    }
  });

  vaultDocsList.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-doc-id]');
    if (!btn) return;
    const docId = btn.getAttribute('data-doc-id');
    btn.disabled = true;
    const orig = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Preparing...';
    try {
      const res = await fetch('/api/pms?action=client-doc-download', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: docId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Download failed');
      window.open(data.downloadUrl, '_blank', 'noopener');
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = orig;
    }
  });

  vaultFyFilter.addEventListener('change', renderDocs);
  vaultCatFilter.addEventListener('change', renderDocs);

  vaultLogoutBtn.addEventListener('click', async () => {
    await fetch('/api/pms?action=client-doc-logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    sessionStorage.removeItem('kks_client_doc_token');
    allDocs = [];
    vaultDocsSection.style.display = 'none';
    otpAuthSection.style.display = 'block';
    otpVerifyBox.style.display = 'none';
    otpInput.value = '';
    clearAlert();
  });
});

