// FinSync OS — Integrated Admin Suite for www.cakiran.co.in/admin/
// Covers: Single-Task Compliance Board, 153 Tasks / 498 SOP Steps, 13 ODS Workflow Playbooks,
// Multi-Entity Billing (KKS GST / SA / KS), 6-Digit Email OTP Settlement, Exit Staff Transfer & Vault/WA Bot.

(function () {
  const TASK_STATUSES = [
    'On Board',
    'Pending',
    'In Process',
    'Pending with Employee',
    'Rechecking',
    'Pending from Client',
    'Pending from Department',
    'Pending for Approval',
    'Pending by CA Kiran Shinde Sir',
    'Completed',
  ];

  const TIME_PRESETS = [15, 30, 45, 60];
  const FORM_LINKS = {
    basic: 'https://forms.office.com/r/W1c4p9zJ7r',
    itr: 'https://forms.office.com/r/8B9kL2pN5s',
  };

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMins(mins) {
    const m = Math.max(0, Number(mins || 0));
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
  }

  function buildPayLink(invNumber, amount, clientName, desc) {
    const cleanDesc = String(desc || 'CA Service')
      .replace(/[()]/g, '')
      .slice(0, 80);
    const enc = (s) =>
      encodeURIComponent(String(s || '')).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
    return `https://www.cakiran.co.in/pay?inv=${enc(invNumber)}&am=${enc(amount)}&client=${enc(clientName)}&desc=${enc(cleanDesc)}`;
  }

  const FinSyncPMS = {
    state: null,
    loading: false,
    error: null,
    rolePreview: 'admin',
    board: {
      viewMode: 'kanban',
      viewMode: 'table',
      search: '',
      dept: 'all',
      assignee: 'all',
      onlyUdin: false,
      includeBilled: false,
    },
    drawer: {
      open: false,
      taskId: null,
      activeTab: 'sop',
      editingSop: false,
      draftSop: [],
      odsSheetId: null,
      clientType: 'regular',
      checkedDocs: {},
      customWaDraft: '',
      waEdited: false,
      calendarRes: null,
      expandedSections: {},
      odsSearchQuery: '',
    },
    billing: {
      selectedClientId: null,
      selectedTaskIds: {},
      feesByTaskId: {},
      entityId: 'kks_gst',
      gstMode: 'cgst_sgst',
      pushToTally: true,
      proformaSourceId: null,
    },
    vault: {
      clientName: 'Anand_K_More',
      category: 'gst',
      visibility: 'final',
      fileName: 'GSTR3B_Compliance_Record.txt',
      selectedClientId: '',
      selectedSheetId: 'gst_1_and_3b',
      clientType: 'regular',
      waDraft: '',
      waEdited: false,
      statusMsg: '',
      playbookModalSheetId: null,
      odsSearchQuery: '',
    },
    notif: {
      filter: 'all',
      soundEnabled: true,
      playedInitial: false,
      lastUnreadCount: 0,
      statusMsg: '',
    },
    settingsStatusMsg: '',

    async getToken() {
      const client = await window.createSupabaseClient?.();
      if (!client) return null;
      const res = await client.auth.getSession();
      return res.data.session?.access_token || null;
    },

    async api(action, method = 'GET', body = undefined) {
      const token = await this.getToken();
      if (!token) throw new Error('Main Admin login required');
      const opts = {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      };
      if (body !== undefined) {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(body);
      }
      const res = await fetch(`/api/pms?action=${encodeURIComponent(action)}`, opts);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      return data;
    },

    async ensureLoaded(force = false) {
      if (this.state && !force) {
        this.renderAll();
        return;
      }
      if (this._bootstrapController) {
        try { this._bootstrapController.abort(); } catch {}
      }
      const controller = new AbortController();
      this._bootstrapController = controller;
      this.loading = true;
      this.error = null;
      try {
        const token = await this.getToken();
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        if (this._bootstrapEtag && this.state) {
          headers['If-None-Match'] = this._bootstrapEtag;
        }
        const res = await fetch('/api/pms?action=bootstrap', {
          method: 'GET',
          headers,
          signal: controller.signal,
        });
        if (res.status === 304 && this.state) {
          this.updateBadges();
          this.renderAll();
          return;
        }
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(payload.error || `Request failed (${res.status})`);
        const etag = res.headers.get('ETag');
        if (etag) this._bootstrapEtag = etag;
        this.state = payload;
        try {
          sessionStorage.setItem('ks_pms_bootstrap_cache', JSON.stringify(payload));
        } catch {}
        if (!payload.actor?.isAdmin) {
          this.rolePreview = 'employee';
        }
        if (!this.vault.selectedClientId && payload.clients?.length) {
          this.vault.selectedClientId = payload.clients[0].id;
        }
        if (window.AdminCRM?.state && Array.isArray(payload.employees)) {
          window.AdminCRM.state.employees = payload.employees.map((e) => ({
            id: e.id,
            name: e.name,
            designation: e.designation || '',
            email: e.work_email || '',
            loginId: e.work_email || '',
            role: e.role || 'employee',
            permissions: e.permissions || ['Clients', 'Tasks'],
            incentive: Number(e.incentive || 0),
            status: e.is_active ? 'Active' : 'Former',
            accountStatus: e.auth_user_id ? 'Auth Linked' : 'Invite pending',
          }));
          window.AdminCRM.renderEmployeesTable?.();
        }
        this.updateBadges();
        this.renderAll();
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (!navigator.onLine) {
          try {
            const cached = JSON.parse(sessionStorage.getItem('ks_pms_bootstrap_cache') || 'null');
            if (cached) {
              this.state = cached;
              this.error = 'Offline mode: displaying last synced workspace data.';
              this.updateBadges();
              this.renderAll();
              return;
            }
          } catch {}
        }
        this.error = err.message;
        this.renderAll();
      } finally {
        if (this._bootstrapController === controller) {
          this.loading = false;
          this._bootstrapController = null;
        }
      }
    },

    updateBadges() {
      if (!this.state) return;
      const activeTasks = (this.state.clientTasks || []).filter((t) => t.billing_status !== 'billed').length;
      const readyToBill = (this.state.clientTasks || []).filter(
        (t) => t.status === 'Completed' && t.billing_status === 'unbilled'
      ).length;
      const b1 = document.getElementById('pmsTaskCounterBadge');
      const b2 = document.getElementById('pmsReadyBillBadge');
      if (b1) b1.textContent = `${activeTasks} Active`;
      if (b2) b2.textContent = `${readyToBill} Ready`;

      const unreadCount = this.getSortedNotifications().filter((n) => !n.is_read).length;
      const nb = document.getElementById('pmsNotifBadge');
      if (nb) {
        nb.textContent = String(unreadCount);
        nb.style.display = unreadCount > 0 ? 'inline-block' : 'none';
      }
      if (unreadCount > 0 && (!this.notif.playedInitial || unreadCount > this.notif.lastUnreadCount)) {
        this.notif.playedInitial = true;
        this.playNotifChime();
      }
      this.notif.lastUnreadCount = unreadCount;
    },

    playNotifChime() {
      if (!this.notif.soundEnabled) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const playTone = (freq, startOffset, duration) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
          gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
          gain.gain.exponentialRampToValueAtTime(0.85, ctx.currentTime + startOffset + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + startOffset);
          osc.stop(ctx.currentTime + startOffset + duration);
        };
        const ringBell = () => {
          playTone(880, 0, 0.32);
          playTone(1174.66, 0.16, 0.35);
          playTone(1567.98, 0.32, 0.55);
        };
        if (ctx.state === 'suspended') {
          const unlock = () => {
            ctx.resume().then(ringBell).catch(() => {});
            document.removeEventListener('click', unlock);
          };
          document.addEventListener('click', unlock, { once: true });
        } else {
          ringBell();
        }
      } catch {
        // Ignore audio errors on restricted browsers
      }
    },

    toggleNotifSound() {
      this.notif.soundEnabled = !this.notif.soundEnabled;
      const icon = document.getElementById('pmsNotifSoundIcon');
      if (icon) {
        icon.className = this.notif.soundEnabled ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
      }
      if (this.notif.soundEnabled) this.playNotifChime();
    },

    getSortedNotifications() {
      const dbNotifs = (this.state?.notifications || []).map((n) => ({
        ...n,
        event_date: String(n.event_date || n.created_at || new Date().toISOString()).slice(0, 10),
        is_virtual: false,
      }));

      // Auto-generate Prior Notices for tasks due in the next 10 days (or overdue)
      const today = new Date();
      const todayIso = today.toISOString().slice(0, 10);
      const tenDaysLater = new Date(today.getTime() + 10 * 86400000).toISOString().slice(0, 10);
      const taskNotices = (this.state?.clientTasks || [])
        .filter((t) => t.status !== 'Completed' && t.due_date && t.due_date <= tenDaysLater)
        .map((t) => ({
          id: `due-${t.id}`,
          kind: 'task_due',
          title: t.due_date < todayIso ? `Overdue: ${t.client_name}` : `Prior Notice: ${t.client_name}`,
          message: `${t.task_name} (${t.status}) — Due ${t.due_date} • Assigned: ${t.assignee_name}`,
          client_id: t.client_id,
          client_name: t.client_name,
          is_new_client: false,
          event_date: t.due_date,
          priority: t.due_date < todayIso ? 0 : 1,
          is_read: false,
          is_virtual: true,
          created_at: t.updated_at || t.due_date,
        }));

      const merged = [...dbNotifs, ...taskNotices];
      // Date-wise ascending sort so Dec 4 always appears BEFORE Dec 10 regardless of creation order
      merged.sort((a, b) => {
        const da = String(a.event_date || '9999-12-31');
        const db = String(b.event_date || '9999-12-31');
        if (da !== db) return da.localeCompare(db);
        const pa = Number(a.priority ?? 1);
        const pb = Number(b.priority ?? 1);
        if (pa !== pb) return pa - pb;
        return String(b.created_at || '').localeCompare(String(a.created_at || ''));
      });
      return merged;
    },

    getOdsSheet(sheetId, task) {
      const sheets = this.state?.odsWorkflows || [];
      if (sheetId) {
        const hit = sheets.find((s) => s.id === sheetId);
        if (hit) return hit;
      }
      if (task?.ods_workflow_id) {
        const linked = sheets.find((s) => s.id === task.ods_workflow_id);
        if (linked) return linked;
      }
      return sheets[0] || null;
    },

    normalizeSearchText(val) {
      return String(val || '')
        .toLowerCase()
        .replace(/[-_./]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    },

    matchesQuery(haystack, query) {
      const normQ = this.normalizeSearchText(query);
      if (!normQ) return false;
      const normH = this.normalizeSearchText(haystack);
      const compactH = normH.replace(/\s+/g, '');
      const tokens = normQ.split(' ').filter(Boolean);
      return tokens.every((tok) => normH.includes(tok) || compactH.includes(tok));
    },

    searchOdsPlaybooks(query) {
      const q = String(query || '').trim();
      if (!q) return [];
      const sheets = this.state?.odsWorkflows || [];
      const results = [];
      for (const sheet of sheets) {
        const sheetMetaMatch = this.matchesQuery(`${sheet.sheet_name} ${sheet.title} ${sheet.note || ''}`, q);
        for (let sIdx = 0; sIdx < (sheet.sections || []).length; sIdx++) {
          const sec = sheet.sections[sIdx];
          const secTitle = sec.title || sec.heading || 'Playbook Section';
          const secTitleMatch = this.matchesQuery(secTitle, q);
          const allItems = (sec.items || []).map((it) => (typeof it === 'string' ? it : it?.text || '')).filter(Boolean);
          const matchedItems = allItems.filter((txt) => this.matchesQuery(txt, q));
          if (secTitleMatch || matchedItems.length > 0 || (sheetMetaMatch && sIdx < 3)) {
            results.push({
              sheet,
              sectionIndex: sIdx,
              sectionTitle: secTitle,
              items: secTitleMatch || sheetMetaMatch ? allItems : matchedItems,
              allItems,
              matchedCount: matchedItems.length,
            });
          }
        }
      }
      return results.slice(0, 24);
    },

    renderOdsSearchResultsHtml(query) {
      const q = String(query || '').trim();
      if (!q) {
        return `<p style="margin:8px 0 0; font-size:0.76rem; color:#64748b;">Upar koi bhi topic search karo (e.g. <strong>GSTR 1</strong>, <strong>GSTR 3B</strong>, <strong>26Q</strong>, <strong>PTRC</strong>, <strong>3CD</strong>, <strong>KYC</strong>) — turant uska step-by-step process aur personalized WhatsApp button aa jayega.</p>`;
      }
      const hits = this.searchOdsPlaybooks(q);
      if (hits.length === 0) {
        return `<p style="margin:10px 0 0; font-size:0.78rem; color:#b91c1c;">"${esc(q)}" ke liye koi ODS playbook step nahi mila. Try: GSTR1, GSTR 3B, TDS, PTRC, Audit, Winman, Tally.</p>`;
      }
      return `
        <div style="margin-top:10px; display:flex; flex-direction:column; gap:10px; max-height:380px; overflow-y:auto; padding-right:4px;">
          <div style="font-size:0.74rem; font-weight:700; color:#0f172a;">${hits.length} matching playbook section(s) found:</div>
          ${hits
            .map(
              (h) => `
            <div style="border:1px solid #cbd5e1; border-radius:10px; padding:10px 12px; background:#f8fafc;">
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                  <span class="pms-badge pms-badge-dept">Sheet ${h.sheet.sheet_index + 1}: ${esc(h.sheet.sheet_name)}</span>
                  <strong style="margin-left:6px; font-size:0.84rem; color:#0f172a;">${esc(h.sectionTitle)}</strong>
                </div>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 9px; font-size:0.72rem;"
                    onclick="FinSyncPMS.openPlaybookModal('${esc(h.sheet.id)}')">
                    Full Sheet
                  </button>
                  <button type="button" class="btn-admin" style="background:#059669; color:#fff; padding:4px 10px; font-size:0.72rem;"
                    onclick="FinSyncPMS.loadSearchSectionToWa('${esc(h.sheet.id)}', ${h.sectionIndex})">
                    <i class="fa-brands fa-whatsapp"></i> Load in Personalized WA
                  </button>
                </div>
              </div>
              <ul style="margin:8px 0 0; padding-left:18px; font-size:0.76rem; color:#334155; display:flex; flex-direction:column; gap:3px;">
                ${
                  h.items.length
                    ? h.items.slice(0, 10).map((txt) => `<li>${esc(txt)}</li>`).join('')
                    : `<li style="list-style:none; color:#64748b; margin-left:-14px;">Checklist milestone / header</li>`
                }
                ${h.items.length > 10 ? `<li style="list-style:none; color:#2563eb; font-weight:600;">+ ${h.items.length - 10} more steps (click Full Sheet)</li>` : ''}
              </ul>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    },

    buildWaChecklistDraft({ clientName, taskName, sheet, clientType, customItems, dueDate, periodLabel }) {
      const items =
        customItems && customItems.length > 0
          ? customItems
          : sheet?.client_documents_required || ['Signed KYC & Basic Business Details'];
      const checklistBlock = items.length
        ? `\n\n*Documents / Details Required:*\n${items.map((it, i) => `${i + 1}. ${it}`).join('\n')}`
        : '';
      const uploadUrl = `https://www.cakiran.co.in/portal/upload.html?client=${encodeURIComponent(clientName || 'Client')}`;
      const periodPart = periodLabel ? ` (${periodLabel})` : '';
      const duePart = dueDate ? `\nTarget / Due Date: *${dueDate}*` : '';
      const isItrOrNew =
        clientType === 'new' ||
        ['itr_non_audit', 'itr_audit', 'total_task_list_nc', 'form_links'].includes(sheet?.id);
      const forms = [];
      if (clientType === 'new' || ['total_task_list_nc', 'form_links'].includes(sheet?.id)) {
        forms.push(`Basic KYC Form: ${FORM_LINKS.basic}`);
      }
      if (isItrOrNew) {
        forms.push(`ITR Checklist Form: ${FORM_LINKS.itr}`);
      }
      const formsBlock = forms.length ? `\n\n${forms.join('\n')}` : '';

      return (
        `Namaste ${clientName || 'Valued Client'} Ji,\n\n` +
        `Greetings from *Kiran K. Shinde & Co.*\n` +
        `This is a polite data reminder for *${taskName || sheet?.title || 'Compliance Filing'}${periodPart}* (${sheet?.sheet_name || 'Checklist'}).` +
        `${duePart}${checklistBlock}` +
        `\n\nPlease share these pending documents via our secure Client Upload Desk:\n${uploadUrl}` +
        `${formsBlock}\n\n` +
        `Kindly reply with a confirmation date so we can keep your filing on schedule.\n` +
        `Thank you,\n*CA Kiran K. Shinde & Co.*`
      );
    },

    renderAll() {
      this.renderBoard();
      this.renderBilling();
      this.renderTeam();
      this.renderHrPanel();
      this.renderOtpApprovals();
      this.renderExcelPanel();
      this.renderVault();
      this.renderSettings();
      if (this.drawer.open) this.renderDrawerOverlay();
    },

    renderOtpApprovals() {
      const otps = this.state?.pendingTimeOtps || [];
      const badge = document.getElementById('pmsOtpCounterBadge');
      if (badge) {
        badge.textContent = String(otps.length);
        badge.style.display = otps.length > 0 ? 'inline-block' : 'none';
      }
      const root = document.getElementById('pmsOtpsRoot');
      if (!root || !this.state) return;

      const isAdminActor = Boolean(this.state.actor?.isAdmin);
      const attendanceOtps = otps.filter((o) => o.purpose === 'bank_audit_checkin');
      const timeOtps = otps.filter((o) => o.purpose !== 'bank_audit_checkin');

      const renderOtpCards = (list, emptyMsg, accent) => {
        if (!list.length) {
          return `<div style="padding:20px; text-align:center; color:#64748b; border:1px dashed #cbd5e1; border-radius:12px; font-size:0.84rem;">${esc(emptyMsg)}</div>`;
        }
        return list
          .map((o) => {
            const p = o.payload || {};
            const code = String(p.activeOtp || p.otp_code || '------');
            const isExpired = new Date(o.expires_at).getTime() < Date.now();
            const expTime = new Date(o.expires_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
            const reqTime = o.created_at ? new Date(o.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
            const empName = p.employeeName || p.employee_name || 'Employee';
            const detail =
              o.purpose === 'bank_audit_checkin'
                ? `Bank / Branch: ${p.bank_or_client_name || p.taskName || 'Bank Audit'}${p.notes ? ` • ${p.notes}` : ''}`
                : `${p.clientName || ''} — ${p.taskName || p.task_name || 'Task'} (${Number(p.requestedMinutes || 0)} mins)`;
            return `
              <div style="background:#fff; border:1px solid #e2e8f0; border-left:4px solid ${isExpired ? '#94a3b8' : accent}; border-radius:12px; padding:14px 16px; display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:10px; box-shadow:0 2px 8px rgba(15,23,42,0.04); opacity:${isExpired ? '0.72' : '1'};">
                <div>
                  <div style="display:flex; align-items:center; gap:6px;">
                    <strong style="font-size:0.95rem; color:#0f172a;">${esc(empName)}</strong>
                    <span class="pms-badge" style="font-size:0.65rem; background:${isExpired ? '#fee2e2' : '#dcfce7'}; color:${isExpired ? '#b91c1c' : '#15803d'};">${isExpired ? 'EXPIRED' : 'ACTIVE'}</span>
                  </div>
                  <div style="font-size:0.8rem; color:#475569; margin-top:2px;">${esc(detail)}</div>
                  <div style="font-size:0.72rem; color:#64748b; margin-top:4px;">
                    ${reqTime ? `Requested: ${esc(reqTime)} • ` : ''}Expires: <strong style="color:${isExpired ? '#b91c1c' : '#b45309'};">${esc(expTime)}</strong>
                  </div>
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
                  <span style="font-family:ui-monospace,monospace; font-size:1.25rem; font-weight:800; letter-spacing:3px; background:#0f172a; color:#fbbf24; padding:6px 12px; border-radius:8px;">${esc(code)}</span>
                  <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 9px; font-size:0.72rem;" onclick="navigator.clipboard?.writeText('${esc(code)}'); this.textContent='Copied!';">
                    <i class="fa-regular fa-copy"></i> Copy OTP
                  </button>
                </div>
              </div>
            `;
          })
          .join('');
      };

      root.innerHTML = `
        <div class="pms-toolbar">
          <div>
            <h2 style="margin:0; font-size:1.18rem;">Employee Attendance &amp; Time Entry OTP Approvals</h2>
            <p style="margin:3px 0 0; font-size:0.78rem; color:#64748b;">
              Live 6-digit OTPs requested by employees for Bank Audit Attendance Check-In and Manual / Next-Day Time Logs.
            </p>
          </div>
          <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.ensureLoaded(true)">
            <i class="fa-solid fa-rotate"></i> Refresh OTPs
          </button>
        </div>

        ${
          !isAdminActor
            ? `<div style="margin-bottom:14px; padding:12px 14px; border:1px solid #fcd34d; background:#fffbeb; color:#92400e; border-radius:10px; font-size:0.84rem;">
                <strong>Admin Role Required:</strong> Logged in as <code>${esc(this.state.actor?.email || 'unknown')}</code> (non-admin). Please login with CA Admin email (e.g. <code>info@cakiran.co.in</code>) to view employee OTPs.
              </div>`
            : ''
        }

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(380px, 1fr)); gap:16px;">
          <div class="admin-card" style="padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid #e2e8f0; padding-bottom:10px;">
              <h3 style="margin:0; font-size:1rem; color:#1e3a8a;"><i class="fa-solid fa-building-columns"></i> Attendance / Bank Audit OTPs</h3>
              <span class="pms-badge" style="background:#dbeafe; color:#1d4ed8;">${attendanceOtps.length} Pending</span>
            </div>
            ${renderOtpCards(attendanceOtps, 'No pending Attendance / Bank Audit OTP requests.', '#2563eb')}
          </div>

          <div class="admin-card" style="padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid #e2e8f0; padding-bottom:10px;">
              <h3 style="margin:0; font-size:1rem; color:#92400e;"><i class="fa-solid fa-stopwatch"></i> Manual / Next-Day Time Entry OTPs</h3>
              <span class="pms-badge" style="background:#fef3c7; color:#b45309;">${timeOtps.length} Pending</span>
            </div>
            ${renderOtpCards(timeOtps, 'No pending Manual / Next-Day Time Entry OTP requests.', '#f59e0b')}
          </div>
        </div>
      `;
    },

    // ================= 1. TASK BOARD =================
    renderBoard() {
      const root = document.getElementById('pmsBoardRoot');
      if (!root) return;
      if (this.error) {
        root.innerHTML = `<div class="admin-card" style="color:#b91c1c;">FinSync PMS Error: ${esc(this.error)}</div>`;
        return;
      }
      if (!this.state) {
        root.innerHTML = `<div style="display:grid;gap:12px;">${[1, 2, 3].map(() => `<div class="ks-skeleton-card"><div class="ks-skeleton" style="height:18px;width:38%;"></div><div class="ks-skeleton" style="height:14px;width:82%;"></div><div class="ks-skeleton" style="height:14px;width:64%;"></div></div>`).join('')}</div>`;
        return;
      }

      const allTasks = this.state.clientTasks || [];
      const billedHiddenCount = allTasks.filter((t) => t.billing_status === 'billed').length;
      const depts = [...new Set((this.state.tasksMaster || []).map((m) => m.department_name).filter(Boolean))].sort();
      const employees = this.state.employees || [];
      const q = this.board.search.trim().toLowerCase();

      const todayIso = new Date().toISOString().slice(0, 10);
      const sortByDueUrgency = (a, b) => {
        const da = a.due_date ? String(a.due_date).slice(0, 10) : '9999-12-31';
        const db = b.due_date ? String(b.due_date).slice(0, 10) : '9999-12-31';
        if (da !== db) return da.localeCompare(db);
        return String(b.created_at || '').localeCompare(String(a.created_at || ''));
      };

      const filteredAll = allTasks.filter((t) => {
        if (!this.board.includeBilled && t.billing_status === 'billed') return false;
        if (this.board.dept !== 'all' && t.department_name !== this.board.dept) return false;
        if (
          this.board.assignee !== 'all' &&
          t.assignee_id !== this.board.assignee &&
          !(t.subassignments || []).some((sa) => sa.assignee_id === this.board.assignee)
        ) {
          return false;
        }
        if (this.board.onlyUdin && !t.udin_required) return false;
        if (q) {
          const hay = `${t.client_name} ${t.task_name} ${t.department_name} ${t.latest_remark || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const completedTasks = filteredAll.filter((t) => t.status === 'Completed').sort(sortByDueUrgency);
      const activeTasks = filteredAll.filter((t) => t.status !== 'Completed').sort(sortByDueUrgency);
      const filtered = this.board.viewMode === 'completed' ? completedTasks : activeTasks;

      const isAdminActor = this.state.actor?.isAdmin !== false;

      let html = `
        <div class="pms-toolbar">
          <div>
            <h2 style="margin:0; font-size:1.18rem; color:#0f172a;">FinSync Compliance Board (1 Main Task Rule)</h2>
            <p style="margin:3px 0 0; font-size:0.78rem; color:#64748b;">
              ${(this.state.tasksMaster || []).length} Master Tasks (${(this.state.tasksMaster || []).reduce((a, m) => a + (m.sop_steps?.length || 0), 0)} SOP Steps) • ${billedHiddenCount} billed task(s) auto-hidden
            </p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
            ${
              isAdminActor
                ? `<button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.toggleRolePreview()">
                    <i class="fa-solid fa-shield-halved" style="color:#2563eb;"></i> View: ${this.rolePreview === 'admin' ? 'Admin (CA)' : 'Staff (Read-Only SOP)'}
                  </button>`
                : ''
            }
            <button type="button" class="btn-admin btn-admin-outline" style="border-color:#10b981; color:#047857;" onclick="FinSyncPMS.openExcelImporterModal()">
              <i class="fa-solid fa-file-excel"></i> Import Excel Sheets
            </button>
            <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.syncUpcomingAlerts()">
              <i class="fa-solid fa-bell"></i> Sync Upcoming Alerts (${(this.state.upcomingDueAlerts || []).length})
            </button>
            <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.runRecurring()">
              <i class="fa-solid fa-rotate"></i> Run Recurring Engine
            </button>
            <button type="button" class="btn-admin btn-admin-primary" onclick="FinSyncPMS.openCreateModal()">
              <i class="fa-solid fa-plus"></i> New Engagement
            </button>
          </div>
        </div>

        ${
          isAdminActor && (this.state.pendingTimeOtps || []).length > 0
            ? `<div class="pms-box" style="margin-bottom:12px; border:1px solid #f59e0b; background:#fffbeb;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                  <strong style="font-size:0.88rem; color:#92400e;"><i class="fa-solid fa-key"></i> Live Manual / Next-Day Time OTP Requests (${this.state.pendingTimeOtps.length})</strong>
                  <span style="font-size:0.74rem; color:#b45309;">Share 6-digit OTP with staff after verification</span>
                </div>
                <div style="display:grid; gap:8px; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));">
                  ${this.state.pendingTimeOtps
                    .map((o) => {
                      const p = o.payload || {};
                      const expTime = new Date(o.expires_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
                      return `
                        <div style="background:#ffffff; border:1px solid #fde68a; border-radius:8px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
                          <div>
                            <strong style="font-size:0.82rem; color:#0f172a;">${esc(p.employeeName || p.employee_name || 'Employee')}</strong>
                            <div style="font-size:0.74rem; color:#475569;">${esc(p.clientName || p.bank_or_client_name || '')} — ${esc(p.taskName || p.task_name || 'Task')}</div>
                            <div style="font-size:0.72rem; color:#b45309; font-weight:700;">${o.purpose === 'bank_audit_checkin' ? 'Bank Audit Check-In' : `Requested: ${Number(p.requestedMinutes || 0)} mins`} • Exp: ${esc(expTime)}</div>
                          </div>
                          <div style="text-align:right;">
                            <span style="display:inline-block; font-family:monospace; font-size:1.15rem; font-weight:800; letter-spacing:2px; background:#0f172a; color:#fbbf24; padding:4px 10px; border-radius:6px;">${esc(p.activeOtp || p.otp_code || '------')}</span>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              </div>`
            : ''
        }

        ${(() => {
          const totalCount = allTasks.length || 1;
          const doneCount = allTasks.filter((t) => t.status === 'Completed').length;
          const donePct = Math.round((doneCount / totalCount) * 100);
          const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();
          let overdueCnt = 0;
          let due3Cnt = 0;
          let due7Cnt = 0;
          let safeCnt = 0;
          for (const t of allTasks) {
            if (t.status === 'Completed') continue;
            if (!t.due_date) { safeCnt++; continue; }
            const dLeft = Math.round((new Date(`${String(t.due_date).slice(0, 10)}T00:00:00Z`).getTime() - todayMs) / 86400000);
            if (dLeft < 0) overdueCnt++;
            else if (dLeft <= 3) due3Cnt++;
            else if (dLeft <= 7) due7Cnt++;
            else safeCnt++;
          }
          const invList = this.state.invoices || [];
          const paidAmt = invList.filter((i) => i.settlement_status === 'settled' || i.status === 'Paid').reduce((s, i) => s + Number(i.total || i.amount || 0), 0);
          const unpaidAmt = invList.filter((i) => !(i.settlement_status === 'settled' || i.status === 'Paid')).reduce((s, i) => s + Number(i.total || i.amount || 0), 0);
          const deptBars = depts.slice(0, 4).map((d) => {
            const dTasks = allTasks.filter((t) => t.department_name === d);
            const dDone = dTasks.filter((t) => t.status === 'Completed').length;
            const pct = dTasks.length ? Math.round((dDone / dTasks.length) * 100) : 0;
            return { dept: d, total: dTasks.length, done: dDone, pct };
          });
          return `
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px; margin-bottom:14px;">
              <div style="background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                  <span style="font-size:0.74rem; font-weight:800; color:#475569; text-transform:uppercase;">Monthly Work Progress</span>
                  <strong style="font-size:0.9rem; color:#059669;">${donePct}% Done (${doneCount}/${allTasks.length})</strong>
                </div>
                <div style="height:8px; background:#e2e8f0; border-radius:999px; overflow:hidden; margin-bottom:8px;">
                  <div style="height:100%; width:${donePct}%; background:linear-gradient(90deg,#10b981,#059669);"></div>
                </div>
                <div style="display:flex; flex-direction:column; gap:4px;">
                  ${deptBars
                    .map(
                      (b) => `<div style="display:flex; align-items:center; gap:6px; font-size:0.7rem;">
                        <span style="width:110px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#334155;">${esc(b.dept)}</span>
                        <div style="flex:1; height:6px; background:#f1f5f9; border-radius:999px; overflow:hidden;"><div style="height:100%; width:${b.pct}%; background:#2563eb;"></div></div>
                        <span style="width:34px; text-align:right; font-weight:700; color:#0f172a;">${b.pct}%</span>
                      </div>`
                    )
                    .join('')}
                </div>
              </div>

              <div style="background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px;">
                <div style="font-size:0.74rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:8px;">Days Left Urgency Breakdown</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                  <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:6px 8px;"><div style="font-size:0.68rem; color:#b91c1c; font-weight:700;">OVERDUE</div><strong style="font-size:1.05rem; color:#991b1b;">${overdueCnt}</strong></div>
                  <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:8px; padding:6px 8px;"><div style="font-size:0.68rem; color:#b45309; font-weight:700;">DUE ≤ 3 DAYS</div><strong style="font-size:1.05rem; color:#92400e;">${due3Cnt}</strong></div>
                  <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:6px 8px;"><div style="font-size:0.68rem; color:#1d4ed8; font-weight:700;">DUE ≤ 7 DAYS</div><strong style="font-size:1.05rem; color:#1e40af;">${due7Cnt}</strong></div>
                  <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:8px; padding:6px 8px;"><div style="font-size:0.68rem; color:#047857; font-weight:700;">SAFE (&gt;7D)</div><strong style="font-size:1.05rem; color:#065f46;">${safeCnt}</strong></div>
                </div>
              </div>

              <div style="background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px;">
                <div style="font-size:0.74rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:8px;">Monthly Income &amp; Billing Status</div>
                <div style="display:flex; flex-direction:column; gap:8px;">
                  <div style="display:flex; justify-content:space-between; font-size:0.82rem;">
                    <span style="color:#047857; font-weight:700;">Collected / Paid:</span>
                    <strong style="color:#059669;">₹ ${paidAmt.toLocaleString('en-IN')}</strong>
                  </div>
                  <div style="display:flex; justify-content:space-between; font-size:0.82rem;">
                    <span style="color:#b45309; font-weight:700;">Unpaid Invoices:</span>
                    <strong style="color:#d97706;">₹ ${unpaidAmt.toLocaleString('en-IN')}</strong>
                  </div>
                  <div style="display:flex; justify-content:space-between; font-size:0.82rem; border-top:1px dashed #e2e8f0; padding-top:6px;">
                    <span style="color:#475569; font-weight:700;">Ready to Bill Tasks:</span>
                    <strong style="color:#0f172a;">${allTasks.filter((t) => t.status === 'Completed' && t.billing_status === 'unbilled').length} tasks</strong>
                  </div>
                </div>
              </div>
            </div>
          `;
        })()}

        <div class="pms-filters-bar">
          <input type="text" class="form-input-admin" style="max-width:240px;" placeholder="Search client, service, remark..."
            value="${esc(this.board.search)}" oninput="FinSyncPMS.setFilter('search', this.value)">
          <select class="form-input-admin" style="max-width:200px;" onchange="FinSyncPMS.setFilter('dept', this.value)">
            <option value="all">All Departments (${depts.length})</option>
            ${depts.map((d) => `<option value="${esc(d)}" ${this.board.dept === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
          </select>
          <select class="form-input-admin" style="max-width:190px;" onchange="FinSyncPMS.setFilter('assignee', this.value)">
            <option value="all">All Assignees</option>
            ${employees.map((e) => `<option value="${esc(e.id)}" ${this.board.assignee === e.id ? 'selected' : ''}>${esc(e.name)}${e.is_active ? '' : ' (Exited)'}</option>`).join('')}
          </select>
          <label style="font-size:0.78rem; font-weight:600; display:flex; align-items:center; gap:5px; cursor:pointer;">
            <input type="checkbox" ${this.board.onlyUdin ? 'checked' : ''} onchange="FinSyncPMS.setFilter('onlyUdin', this.checked)"> UDIN Only
          </label>
          <label style="font-size:0.78rem; font-weight:600; display:flex; align-items:center; gap:5px; cursor:pointer;">
            <input type="checkbox" ${this.board.includeBilled ? 'checked' : ''} onchange="FinSyncPMS.setFilter('includeBilled', this.checked)"> Include Billed History
          </label>
          <div style="margin-left:auto; display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="pms-tab-pill ${this.board.viewMode === 'table' ? 'active' : ''}" onclick="FinSyncPMS.setFilter('viewMode', 'table')">Active Table (${activeTasks.length})</button>
            <button type="button" class="pms-tab-pill ${this.board.viewMode === 'completed' ? 'active' : ''}" style="${this.board.viewMode === 'completed' ? 'background:#059669; color:#fff;' : ''}" onclick="FinSyncPMS.setFilter('viewMode', 'completed')">Completed Tasks (${completedTasks.length})</button>
            <button type="button" class="pms-tab-pill ${this.board.viewMode === 'kanban' ? 'active' : ''}" onclick="FinSyncPMS.setFilter('viewMode', 'kanban')">Active Kanban (${activeTasks.length})</button>
          </div>
        </div>
      `;

      if (this.board.viewMode === 'kanban') {
        html += `<div class="pms-kanban-scroll">`;
        for (const status of TASK_STATUSES) {
          const colTasks = filtered.filter((t) => t.status === status);
          html += `
            <div class="pms-kanban-col">
              <div class="pms-kanban-col-head">
                <span>${esc(status)}</span>
                <span class="pms-badge">${colTasks.length}</span>
              </div>
              <div class="pms-kanban-col-body">
                ${
                  colTasks.length === 0
                    ? `<p style="font-size:0.75rem; color:#94a3b8; text-align:center; padding:18px 6px;">No engagements</p>`
                    : colTasks
                        .map(
                          (t) => `
                      <div class="pms-task-card">
                        <div style="display:flex; justify-content:space-between; gap:6px; align-items:flex-start;">
                          <strong style="font-size:0.84rem; color:#0f172a;">${esc(t.client_name)}</strong>
                        </div>
                        <div style="font-size:0.8rem; font-weight:600; color:#1e293b;">${esc(t.task_name)}</div>
                        <div style="display:flex; flex-wrap:wrap; gap:4px;">
                          <span class="pms-badge">${esc(t.department_name)}</span>
                          ${t.udin_required ? `<span class="pms-badge pms-badge-udin">UDIN</span>` : ''}
                          ${t.frequency ? `<span class="pms-badge pms-badge-rec">${esc(t.frequency)}</span>` : ''}
                          ${t.billing_status === 'billed' ? `<span class="pms-badge pms-badge-paid">Billed</span>` : ''}
                          ${
                            (t.subassignments || []).length > 0
                              ? `<span class="pms-badge" style="background:#ede9fe; color:#5b21b6;">Split: ${t.subassignments.filter((s) => s.status === 'Done').length}/${t.subassignments.length}</span>`
                              : ''
                          }
                        </div>
                        <div style="font-size:0.73rem; color:#475569;">
                          <div><i class="fa-solid fa-user"></i> ${esc(t.assignee_name)} • <strong>${formatMins(t.time_spent_minutes)}</strong></div>
                          ${
                            (t.subassignments || []).length > 0
                              ? `<div style="color:#5b21b6; font-size:0.7rem; margin-top:2px;"><i class="fa-solid fa-users"></i> ${[...new Set(t.subassignments.map((s) => s.assignee_name).filter(Boolean))].map(esc).join(', ')}</div>`
                              : ''
                          }
                          <div><i class="fa-regular fa-calendar"></i> Due: ${esc(t.due_date || 'Not set')} ${t.period_label ? `(${esc(t.period_label)})` : ''}</div>
                        </div>
                        ${
                          t.latest_remark
                            ? `<div style="font-size:0.72rem; color:#64748b; background:#f8fafc; padding:5px 7px; border-radius:6px; border:1px solid #f1f5f9;">${esc(t.latest_remark)}</div>`
                            : ''
                        }
                        <div style="display:flex; gap:6px; margin-top:4px;">
                          <button type="button" class="btn-admin btn-admin-outline" style="flex:1; padding:5px 6px; font-size:0.72rem;" onclick="FinSyncPMS.openHelpDrawer('${esc(t.id)}')">
                            <i class="fa-solid fa-book-open"></i> SOP (${(t.sop_steps || []).length})
                          </button>
                          ${
                            isAdminActor && this.rolePreview === 'admin'
                              ? `<button type="button" class="btn-admin btn-admin-outline" style="padding:5px 8px; font-size:0.72rem; border-color:#c4b5fd; color:#5b21b6;" onclick="FinSyncPMS.openSplitTaskModal('${esc(t.id)}')" title="Divide task into multiple staff parts">
                                  <i class="fa-solid fa-code-branch"></i> Split${(t.subassignments || []).length ? ` (${t.subassignments.length})` : ''}
                                </button>`
                              : ''
                          }
                          <button type="button" class="btn-admin btn-admin-primary" style="flex:1; padding:5px 6px; font-size:0.72rem;" onclick="FinSyncPMS.openProgressModal('${esc(t.id)}')">
                            <i class="fa-solid fa-pen-to-square"></i> Update
                          </button>
                        </div>
                        <button type="button" class="btn-admin btn-admin-outline" style="width:100%; padding:5px 8px; font-size:0.72rem; margin-top:4px; border-color:#cbd5e1; color:#0f172a; background:#f8fafc;" onclick="FinSyncPMS.openViewStatusModal('${esc(t.id)}')">
                          <i class="fa-solid fa-clock-rotate-left"></i> View Status (${(this.state.logsByTaskId?.[t.id] || []).length} Updates)
                        </button>
                      </div>
                    `
                        )
                        .join('')
                }
              </div>
            </div>
          `;
        }
        html += `</div>`;
      } else {
        html += `
          <div class="pms-table-wrap">
            <table class="pms-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Compliance Service</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Assignee</th>
                  <th>Time Logged</th>
                  <th>Due / Period</th>
                  <th>Help / SOP</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${
                  filtered.length === 0
                    ? `<tr><td colspan="9" style="text-align:center; color:#64748b; padding:24px;">No matching compliance tasks.</td></tr>`
                    : filtered
                        .map(
                          (t) => `
                      <tr>
                        <td><strong>${esc(t.client_name)}</strong></td>
                        <td>
                          <strong>${esc(t.task_name)}</strong>
                          ${t.udin_required ? '<div style="font-size:0.72rem; color:#b45309; font-weight:700;">UDIN Required</div>' : ''}
                        </td>
                        <td>${esc(t.department_name)}</td>
                        <td><span class="pms-badge">${esc(t.status)}</span></td>
                        <td>${esc(t.assignee_name)}</td>
                        <td><strong>${formatMins(t.time_spent_minutes)}</strong></td>
                        <td>
                          ${esc(t.due_date || '-')}
                          <div style="font-size:0.7rem; color:#64748b;">${esc(t.period_label || '')}</div>
                          ${(() => {
                            if (t.status === 'Completed' || !t.due_date) return '';
                            const dLeft = Math.round((new Date(`${String(t.due_date).slice(0, 10)}T00:00:00Z`).getTime() - new Date(`${todayIso}T00:00:00Z`).getTime()) / 86400000);
                            if (dLeft < 0) return `<span class="pms-badge" style="background:#fee2e2; color:#b91c1c; font-size:0.65rem;">OVERDUE ${Math.abs(dLeft)}d</span>`;
                            if (dLeft === 0) return `<span class="pms-badge" style="background:#fef3c7; color:#b45309; font-size:0.65rem;">DUE TODAY</span>`;
                            if (dLeft <= 7) return `<span class="pms-badge" style="background:#dbeafe; color:#1d4ed8; font-size:0.65rem;">IN ${dLeft}d</span>`;
                            return '';
                          })()}
                        </td>
                        <td>
                          <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:0.73rem;" onclick="FinSyncPMS.openHelpDrawer('${esc(t.id)}')">
                            View SOP (${(t.sop_steps || []).length})
                          </button>
                        </td>
                        <td>
                          <div style="display:flex; gap:5px; flex-wrap:wrap;">
                            ${
                              t.status === 'Completed' && t.billing_status !== 'billed'
                                ? `<button type="button" class="btn-admin" style="padding:4px 9px; font-size:0.72rem; background:#059669; color:#fff;" onclick="FinSyncPMS.goToBillingForClient('${esc(t.client_id)}', '${esc(t.id)}')">
                                    <i class="fa-solid fa-file-invoice-dollar"></i> Bill Now →
                                  </button>`
                                : ''
                            }
                            ${
                              isAdminActor && this.rolePreview === 'admin'
                                ? `<button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:0.72rem; border-color:#c4b5fd; color:#5b21b6;" onclick="FinSyncPMS.openSplitTaskModal('${esc(t.id)}')">
                                    Split${(t.subassignments || []).length ? ` (${t.subassignments.length})` : ''}
                                  </button>`
                                : ''
                            }
                            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:0.72rem;" onclick="FinSyncPMS.openViewStatusModal('${esc(t.id)}')">
                              View Status (${(this.state.logsByTaskId?.[t.id] || []).length})
                            </button>
                            <button type="button" class="btn-admin btn-admin-primary" style="padding:4px 9px; font-size:0.73rem;" onclick="FinSyncPMS.openProgressModal('${esc(t.id)}')">
                              Update
                            </button>
                          </div>
                        </td>
                      </tr>
                    `
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        `;
      }

      root.innerHTML = html;
    },

    setFilter(key, val) {
      this.board[key] = val;
      if (key === 'search') {
        clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => this.renderBoard(), 180);
        return;
      }
      this.renderBoard();
    },

    toggleRolePreview() {
      this.rolePreview = this.rolePreview === 'admin' ? 'employee' : 'admin';
      this.renderAll();
    },

    // ================= 2. HELP / PROCESS SOP DRAWER + 13 ODS PLAYBOOKS =================
    openHelpDrawer(taskId) {
      const task = (this.state?.clientTasks || []).find((t) => t.id === taskId);
      if (!task) return;
      const sheet = this.getOdsSheet(null, task);
      this.drawer = {
        open: true,
        taskId,
        activeTab: 'sop',
        editingSop: false,
        draftSop: (task.sop_steps || []).map((s, idx) => ({ order: idx + 1, step: s.step })),
        odsSheetId: sheet?.id || null,
        clientType: 'regular',
        checkedDocs: {},
        customWaDraft: '',
        waEdited: false,
        calendarRes: null,
        expandedSections: { 0: true, 1: true },
      };
      this.renderDrawerOverlay();
    },

    closeOverlay() {
      this.drawer.open = false;
      this.vault.playbookModalSheetId = null;
      if (this.swInterval) {
        clearInterval(this.swInterval);
        this.swInterval = null;
      }
      const root = document.getElementById('pmsOverlayRoot');
      if (root) root.innerHTML = '';
    },

    renderDrawerOverlay() {
      const overlay = document.getElementById('pmsOverlayRoot');
      if (!overlay || !this.drawer.open) return;
      const task = (this.state?.clientTasks || []).find((t) => t.id === this.drawer.taskId);
      if (!task) return;

      const sheets = this.state?.odsWorkflows || [];
      const activeSheet = this.getOdsSheet(this.drawer.odsSheetId, task);
      const employees = (this.state?.employees || []).filter((e) => e.is_active);
      const logs = (this.state?.logsByTaskId || {})[task.id] || [];
      const isAdminRole = this.rolePreview === 'admin';

      const docItems = activeSheet?.client_documents_required || [];
      const pendingItems = docItems.filter((_, idx) => !this.drawer.checkedDocs[idx]);
      const waMessage = this.drawer.waEdited
        ? this.drawer.customWaDraft
        : this.buildWaChecklistDraft({
            clientName: task.client_name,
            taskName: task.task_name,
            sheet: activeSheet,
            clientType: this.drawer.clientType,
            customItems: pendingItems.length ? pendingItems : docItems,
            dueDate: task.due_date,
            periodLabel: task.period_label,
          });

      let tabBody = '';
      if (this.drawer.activeTab === 'sop') {
        tabBody = `
          <div class="pms-box pms-box-muted" style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:12px;">
            <div>
              <label class="form-label-admin">Persistent Assignee ${task.recurrence_template_id ? '(Syncs Recurring Template)' : ''}</label>
              <select class="form-input-admin" onchange="FinSyncPMS.handleReassign('${esc(task.id)}', this.value)">
                <option value="">Unassigned</option>
                ${employees.map((e) => `<option value="${esc(e.id)}" ${task.assignee_id === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label-admin">Follow-Up / Due Date (Google Calendar)</label>
              <div style="display:flex; gap:6px;">
                <input type="date" id="pmsDrawerFollowUpDate" class="form-input-admin" value="${esc(task.due_date || '')}">
                <button type="button" class="btn-admin btn-admin-primary" onclick="FinSyncPMS.handleFollowUpSave('${esc(task.id)}')">Sync</button>
              </div>
              ${
                this.drawer.calendarRes
                  ? `<div style="margin-top:6px; font-size:0.74rem; display:flex; gap:10px;">
                      <a href="${esc(this.drawer.calendarRes.deepLinkUrl)}" target="_blank" style="color:#2563eb; font-weight:700;">Open Google Calendar &rarr;</a>
                      <button type="button" onclick="FinSyncPMS.downloadIcs()" style="background:none; border:none; color:#059669; font-weight:700; cursor:pointer;">Download .ics</button>
                    </div>`
                  : ''
              }
            </div>
          </div>

          <div class="pms-box">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; gap:8px;">
              <div>
                <h4 style="margin:0; font-size:0.95rem; color:#0f172a;">Standard Process SOP (${(task.sop_steps || []).length} Steps)</h4>
                <small style="color:#64748b;">Task #${task.task_master_id} • ${esc(task.department_name)}</small>
              </div>
              ${
                isAdminRole
                  ? this.drawer.editingSop
                    ? `<div style="display:flex; gap:6px;">
                        <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.toggleEditSop(false)">Cancel</button>
                        <button type="button" class="btn-admin btn-admin-primary" onclick="FinSyncPMS.saveSopSteps(${task.task_master_id})">Save SOP</button>
                      </div>`
                    : `<button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.toggleEditSop(true)"><i class="fa-solid fa-pen"></i> Edit SOP (Admin)</button>`
                  : `<span class="pms-badge" style="background:#fef2f2; color:#b91c1c;"><i class="fa-solid fa-lock"></i> Staff Read-Only Lock</span>`
              }
            </div>
            ${
              !this.drawer.editingSop
                ? `<ol style="padding-left:18px; margin:0; display:flex; flex-direction:column; gap:6px; font-size:0.82rem; color:#1e293b;">
                    ${
                      (task.sop_steps || []).length === 0
                        ? `<li style="list-style:none; color:#94a3b8;">No SOP steps recorded for this task.</li>`
                        : (task.sop_steps || []).map((s) => `<li>${esc(s.step)}</li>`).join('')
                    }
                  </ol>`
                : `<div style="display:flex; flex-direction:column; gap:8px;">
                    ${this.drawer.draftSop
                      .map(
                        (s, idx) => `
                        <div style="display:flex; gap:6px; align-items:center;">
                          <span style="width:22px; font-size:0.75rem; font-weight:700;">${idx + 1}.</span>
                          <input type="text" class="form-input-admin" value="${esc(s.step)}" oninput="FinSyncPMS.updateDraftSop(${idx}, this.value)">
                          <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px;" onclick="FinSyncPMS.moveDraftSop(${idx}, -1)">↑</button>
                          <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px;" onclick="FinSyncPMS.moveDraftSop(${idx}, 1)">↓</button>
                          <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; color:#dc2626;" onclick="FinSyncPMS.removeDraftSop(${idx})">✕</button>
                        </div>
                      `
                      )
                      .join('')}
                    <button type="button" class="btn-admin btn-admin-outline" style="align-self:flex-start;" onclick="FinSyncPMS.addDraftSop()">+ Add SOP Step</button>
                  </div>`
            }
          </div>

          <div class="pms-box" style="border-color:#a7f3d0; background:#ecfdf540;">
            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
              <div>
                <h4 style="margin:0; font-size:0.95rem; color:#0f172a;">ODS Client Document Checklist &amp; WhatsApp Draft</h4>
                <small style="color:#065f46;">Linked Playbook: ${esc(activeSheet?.sheet_name || 'Standard Checklist')}</small>
              </div>
              <div style="display:flex; gap:6px;">
                <button type="button" class="pms-tab-pill ${this.drawer.clientType === 'regular' ? 'active' : ''}" onclick="FinSyncPMS.setDrawerClientType('regular')">Regular Client</button>
                <button type="button" class="pms-tab-pill ${this.drawer.clientType === 'new' ? 'active' : ''}" onclick="FinSyncPMS.setDrawerClientType('new')">New Client (+KYC Form)</button>
              </div>
            </div>

            <div style="margin-bottom:10px;">
              <label class="form-label-admin">Tick Received Documents (Unchecked items stay in WA Request)</label>
              <div style="display:grid; gap:6px; max-height:170px; overflow-y:auto; padding:8px; background:#fff; border:1px solid #cbd5e1; border-radius:8px;">
                ${docItems
                  .map(
                    (doc, idx) => `
                  <label style="display:flex; gap:8px; align-items:flex-start; font-size:0.78rem; cursor:pointer;">
                    <input type="checkbox" ${this.drawer.checkedDocs[idx] ? 'checked' : ''} onchange="FinSyncPMS.toggleDrawerDoc(${idx}, this.checked)">
                    <span style="${this.drawer.checkedDocs[idx] ? 'text-decoration:line-through; color:#94a3b8;' : 'color:#0f172a;'}">${esc(doc)}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>
            </div>

            <label class="form-label-admin">Ready-to-Send WhatsApp Message</label>
            <textarea rows="7" class="form-input-admin" style="font-family:monospace; font-size:0.76rem; background:#0f172a; color:#6ee7b7;"
              oninput="FinSyncPMS.setDrawerWaDraft(this.value)">${esc(waMessage)}</textarea>
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
              <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.copyText(FinSyncPMS.getCurrentDrawerWa())">
                <i class="fa-regular fa-copy"></i> Copy Draft
              </button>
              <button type="button" class="btn-admin" style="background:#059669; color:#fff;" onclick="FinSyncPMS.sendDrawerWa('${esc(task.id)}')">
                <i class="fa-brands fa-whatsapp"></i> Queue WA Reminder (Office Bot)
              </button>
            </div>
          </div>

          <div class="pms-box">
            <h4 style="margin:0 0 10px; font-size:0.95rem;">Append-Only Work &amp; Audit History (${logs.length})</h4>
            ${
              logs.length === 0
                ? `<p style="font-size:0.78rem; color:#94a3b8;">No stage updates logged yet.</p>`
                : logs
                    .map(
                      (l) => `
                  <div style="border-left:3px solid #2563eb; padding:6px 10px; margin-bottom:8px; background:#f8fafc; border-radius:0 6px 6px 0; font-size:0.78rem;">
                    <div style="display:flex; justify-content:space-between;">
                      <strong>${esc(l.status)} (+${Number(l.time_spent_minutes || 0)} mins)</strong>
                      <span style="color:#64748b;">${new Date(l.created_at).toLocaleString()}</span>
                    </div>
                    <div style="color:#334155; margin-top:3px;">${esc(l.remark)}</div>
                  </div>
                `
                    )
                    .join('')
            }
          </div>
        `;
      } else {
        const dQuery = String(this.drawer.odsSearchQuery || '').trim();
        tabBody = `
          <div class="pms-box pms-box-muted">
            <label class="form-label-admin">Search Across All 13 ODS Playbooks (e.g. GSTR 1, 26Q, PTRC, Audit)</label>
            <input type="text" class="form-input-admin" placeholder="Search topic or step (e.g. GSTR1, TDS, Tally, OTP)..."
              value="${esc(dQuery)}" oninput="FinSyncPMS.onDrawerOdsSearchInput(this.value)" style="margin-bottom:10px;">
            <label class="form-label-admin">Or Browse Sheet (1,200 Rows Total)</label>
            <select class="form-input-admin" onchange="FinSyncPMS.setDrawerOdsSheet(this.value)">
              ${sheets.map((s) => `<option value="${esc(s.id)}" ${activeSheet?.id === s.id ? 'selected' : ''}>Sheet ${s.sheet_index + 1}: ${esc(s.sheet_name)} (${s.raw_row_count} rows)</option>`).join('')}
            </select>
            ${activeSheet?.note ? `<p style="margin:8px 0 0; font-size:0.78rem; color:#475569;">${esc(activeSheet.note)}</p>` : ''}
            ${
              (activeSheet?.portal_urls || []).length
                ? `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;">
                    ${(activeSheet.portal_urls || []).map((u) => `<a href="${esc(u)}" target="_blank" class="pms-badge" style="text-decoration:none; background:#dbeafe; color:#1e40af;">${esc(u)}</a>`).join('')}
                  </div>`
                : ''
            }
          </div>

          <div id="pmsDrawerOdsSearchResults">
            ${dQuery ? this.renderDrawerSearchResultsHtml(dQuery, task.id) : ''}
          </div>

          ${(activeSheet?.sections || [])
            .map((sec, idx) => {
              const isOpen = this.drawer.expandedSections[idx] ?? idx < 2;
              const secTitle = sec.title || sec.heading || 'Playbook Section';
              const secItems = sec.items || [];
              return `
                <div class="pms-box" style="padding:0; overflow:hidden;">
                  <button type="button" onclick="FinSyncPMS.toggleOdsSection(${idx})"
                    style="width:100%; text-align:left; padding:12px 16px; background:#f8fafc; border:none; font-weight:700; font-size:0.84rem; color:#0f172a; display:flex; justify-content:space-between; align-items:center; gap:10px; cursor:pointer;">
                    <span>${esc(secTitle)} (${secItems.length})</span>
                    <span>${isOpen ? '−' : '+'}</span>
                  </button>
                  ${
                    isOpen
                      ? `<ul style="margin:0; padding:12px 18px 12px 30px; font-size:0.78rem; color:#334155; display:flex; flex-direction:column; gap:5px;">
                          ${
                            secItems.length
                              ? secItems
                                  .map((item) => {
                                    const text = typeof item === 'string' ? item : item?.text || '';
                                    const indent = typeof item === 'object' && item?.level > 2 ? (item.level - 2) * 16 : 0;
                                    return `<li style="margin-left:${indent}px; line-height:1.45;">${esc(text)}</li>`;
                                  })
                                  .join('')
                              : `<li style="list-style:none; color:#94a3b8; margin-left:-12px;">Checklist header / milestone</li>`
                          }
                        </ul>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        `;
      }

      overlay.innerHTML = `
        <div class="pms-drawer-backdrop" onclick="if(event.target===this) FinSyncPMS.closeOverlay()">
          <aside class="pms-drawer-panel">
            <div class="pms-drawer-header">
              <div>
                <div style="font-size:0.72rem; color:#fbbf24; font-weight:700; text-transform:uppercase;">Help / Process SOP Drawer</div>
                <h3 style="margin:2px 0; font-size:1.05rem;">${esc(task.client_name)} — ${esc(task.task_name)}</h3>
                <div style="font-size:0.75rem; color:#cbd5e1;">Status: ${esc(task.status)} • Time Logged: ${formatMins(task.time_spent_minutes)}</div>
              </div>
              <button type="button" onclick="FinSyncPMS.closeOverlay()" style="background:none; border:none; color:#ffffff; font-size:1.4rem; cursor:pointer;">&times;</button>
            </div>
            <div class="pms-drawer-tabs">
              <button type="button" class="pms-tab-pill ${this.drawer.activeTab === 'sop' ? 'active' : ''}" onclick="FinSyncPMS.setDrawerTab('sop')">Core SOP &amp; WA Reminder</button>
              <button type="button" class="pms-tab-pill ${this.drawer.activeTab === 'ods' ? 'active' : ''}" onclick="FinSyncPMS.setDrawerTab('ods')">13 ODS Workflow Playbooks (${activeSheet?.raw_row_count || 0} rows)</button>
            </div>
            <div class="pms-drawer-body">${tabBody}</div>
          </aside>
        </div>
      `;
    },

    setDrawerTab(tab) {
      this.drawer.activeTab = tab;
      this.renderDrawerOverlay();
    },

    setDrawerOdsSheet(sheetId) {
      this.drawer.odsSheetId = sheetId;
      this.drawer.checkedDocs = {};
      this.drawer.waEdited = false;
      this.renderDrawerOverlay();
    },

    toggleOdsSection(idx) {
      this.drawer.expandedSections[idx] = !(this.drawer.expandedSections[idx] ?? idx < 2);
      this.renderDrawerOverlay();
    },

    setDrawerClientType(clientType) {
      this.drawer.clientType = clientType;
      this.drawer.waEdited = false;
      this.renderDrawerOverlay();
    },

    toggleDrawerDoc(idx, checked) {
      this.drawer.checkedDocs[idx] = checked;
      this.drawer.waEdited = false;
      this.renderDrawerOverlay();
    },

    setDrawerWaDraft(val) {
      this.drawer.customWaDraft = val;
      this.drawer.waEdited = true;
    },

    getCurrentDrawerWa() {
      const task = (this.state?.clientTasks || []).find((t) => t.id === this.drawer.taskId);
      const sheet = this.getOdsSheet(this.drawer.odsSheetId, task);
      const docs = sheet?.client_documents_required || [];
      const pending = docs.filter((_, idx) => !this.drawer.checkedDocs[idx]);
      return this.drawer.waEdited
        ? this.drawer.customWaDraft
        : this.buildWaChecklistDraft({
            clientName: task?.client_name,
            taskName: task?.task_name,
            sheet,
            clientType: this.drawer.clientType,
            customItems: pending.length ? pending : docs,
            dueDate: task?.due_date,
            periodLabel: task?.period_label,
          });
    },

    toggleEditSop(on) {
      const task = (this.state?.clientTasks || []).find((t) => t.id === this.drawer.taskId);
      if (on && task) {
        this.drawer.draftSop = (task.sop_steps || []).map((s, i) => ({ order: i + 1, step: s.step }));
      }
      this.drawer.editingSop = on;
      this.renderDrawerOverlay();
    },

    updateDraftSop(idx, val) {
      if (this.drawer.draftSop[idx]) this.drawer.draftSop[idx].step = val;
    },

    moveDraftSop(idx, dir) {
      const next = idx + dir;
      if (next < 0 || next >= this.drawer.draftSop.length) return;
      const arr = this.drawer.draftSop;
      [arr[idx], arr[next]] = [arr[next], arr[idx]];
      this.renderDrawerOverlay();
    },

    removeDraftSop(idx) {
      this.drawer.draftSop.splice(idx, 1);
      this.renderDrawerOverlay();
    },

    addDraftSop() {
      this.drawer.draftSop.push({ order: this.drawer.draftSop.length + 1, step: '' });
      this.renderDrawerOverlay();
    },

    async saveSopSteps(taskMasterId) {
      try {
        const cleaned = this.drawer.draftSop
          .map((s, idx) => ({ order: idx + 1, step: String(s.step || '').trim() }))
          .filter((s) => s.step);
        await this.api('sop', 'PATCH', { taskMasterId, sopSteps: cleaned });
        this.drawer.editingSop = false;
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async handleReassign(clientTaskId, newAssigneeId) {
      try {
        await this.api('reassign', 'POST', { clientTaskId, newAssigneeId: newAssigneeId || null });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async handleFollowUpSave(clientTaskId) {
      const el = document.getElementById('pmsDrawerFollowUpDate');
      const dueDate = el ? el.value : '';
      if (!dueDate) return alert('Select a Follow-Up Date first.');
      try {
        const res = await this.api('followup', 'POST', { clientTaskId, dueDate });
        this.drawer.calendarRes = res;
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    downloadIcs() {
      if (!this.drawer.calendarRes?.icsContent) return;
      const blob = new Blob([this.drawer.calendarRes.icsContent], { type: 'text/calendar;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `finsync-followup-${Date.now()}.ics`;
      a.click();
    },

    async sendDrawerWa(taskId) {
      const task = (this.state?.clientTasks || []).find((t) => t.id === taskId);
      if (!task) return;
      const phone = task.client_phone || prompt(`Enter WhatsApp number for ${task.client_name}:`, '');
      if (!phone) return;
      try {
        const res = await this.api('whatsapp', 'POST', {
          phone,
          clientName: task.client_name,
          taskName: task.task_name,
          sheetId: this.drawer.odsSheetId,
          message: this.getCurrentDrawerWa(),
        });
        alert(res.hostNote || 'WhatsApp reminder queued for Office Bot!');
      } catch (err) {
        alert(err.message);
      }
    },

    copyText(txt) {
      navigator.clipboard?.writeText(txt).then(
        () => alert('Copied to clipboard!'),
        () => alert('Copy failed — please copy manually.')
      );
    },

    // ================= 3. PROGRESS & NEW ENGAGEMENT MODALS =================
    getAdminSwKey(taskId) {
      return `kks_admin_sw_${taskId}`;
    },

    loadAdminSw(taskId) {
      try {
        const raw = JSON.parse(localStorage.getItem(this.getAdminSwKey(taskId)) || 'null');
        if (raw && typeof raw === 'object') return raw;
      } catch {}
      return { elapsedSec: 0, running: false, startedAt: null, expired: false };
    },

    saveAdminSw(taskId, sw) {
      try {
        localStorage.setItem(this.getAdminSwKey(taskId), JSON.stringify(sw));
      } catch {}
    },

    computeAdminSwSec(taskId) {
      const sw = this.loadAdminSw(taskId);
      let sec = Number(sw.elapsedSec || 0);
      if (sw.running && sw.startedAt) {
        sec += Math.max(0, Math.floor((Date.now() - Number(sw.startedAt)) / 1000));
      }
      if (sec >= 28800) {
        sec = 28800;
        if (!sw.expired || sw.running) {
          this.saveAdminSw(taskId, { elapsedSec: 28800, running: false, startedAt: null, expired: true });
        }
      }
      return sec;
    },

    formatSwHms(sec) {
      const h = String(Math.floor(sec / 3600)).padStart(2, '0');
      const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return `${h}:${m}:${s}`;
    },

    renderAdminSwUi() {
      const taskId = this.progressDraft?.taskId;
      if (!taskId) return;
      const sec = this.computeAdminSwSec(taskId);
      const sw = this.loadAdminSw(taskId);
      const disp = document.getElementById('pmsSwDisplay');
      const badge = document.getElementById('pmsSwExpiredBadge');
      const btn = document.getElementById('pmsSwStartPauseBtn');
      const minsInp = document.getElementById('pmsProgMins');
      const otpBox = document.getElementById('pmsManualOtpBox');
      const manualBtn = document.getElementById('pmsManualToggleBtn');
      const manualMode = Boolean(this.progressDraft?.manualMode);

      if (disp) disp.textContent = this.formatSwHms(sec);
      if (badge) badge.style.display = sw.expired ? 'inline-block' : 'none';
      if (sw.expired && minsInp) {
        minsInp.value = '480';
        this.validateProgressBtn();
        this.progressDraft.appliedFromStopwatch = true;
      }
      if (btn) {
        btn.disabled = Boolean(sw.expired);
        btn.disabled = Boolean(sw.expired) || manualMode;
        btn.innerHTML = sw.running
          ? '<i class="fa-solid fa-pause"></i> Pause'
          : '<i class="fa-solid fa-play"></i> Start';
      }
      if (minsInp) {
        minsInp.readOnly = !manualMode;
        minsInp.style.background = manualMode ? '#fff' : '#f1f5f9';
      }
      document.querySelectorAll('.pms-preset-btn').forEach((b) => {
        b.disabled = !manualMode;
        b.style.opacity = manualMode ? '1' : '0.45';
      });
      if (otpBox) otpBox.style.display = manualMode ? 'grid' : 'none';
      if (manualBtn) {
        manualBtn.innerHTML = manualMode
          ? '<i class="fa-solid fa-stopwatch"></i> Back to Stopwatch'
          : '<i class="fa-solid fa-lock"></i> Forgot Timer / Manual Entry (OTP)';
      }
      this.validateProgressBtn();
    },

    toggleAdminStopwatch() {
      const taskId = this.progressDraft?.taskId;
      if (!taskId) return;
      const sw = this.loadAdminSw(taskId);
      if (sw.expired) return;
      if (sw.running) {
        const total = this.computeAdminSwSec(taskId);
        this.saveAdminSw(taskId, { elapsedSec: total, running: false, startedAt: null, expired: total >= 28800 });
      } else {
        this.saveAdminSw(taskId, { elapsedSec: Number(sw.elapsedSec || 0), running: true, startedAt: Date.now(), expired: false });
      }
      this.renderAdminSwUi();
    },

    stopAndApplyAdminStopwatch() {
      const taskId = this.progressDraft?.taskId;
      if (!taskId) return;
      const total = this.computeAdminSwSec(taskId);
      const sw = this.loadAdminSw(taskId);
      this.saveAdminSw(taskId, { elapsedSec: total, running: false, startedAt: null, expired: Boolean(sw.expired) });
      const mins = Math.max(1, Math.min(480, Math.round(total / 60)));
      const inp = document.getElementById('pmsProgMins');
      if (inp) inp.value = String(mins);
      this.progressDraft.appliedFromStopwatch = true;
      this.renderAdminSwUi();
      this.validateProgressBtn();
    },

    toggleAdminManualMode() {
      if (!this.progressDraft) return;
      this.progressDraft.manualMode = !this.progressDraft.manualMode;
      const inp = document.getElementById('pmsProgMins');
      if (this.progressDraft.manualMode && inp && !inp.value) inp.value = '30';
      this.renderAdminSwUi();
    },

    async requestAdminManualOtp() {
      const taskId = this.progressDraft?.taskId;
      const requestedMinutes = Number(document.getElementById('pmsProgMins')?.value || 30);
      const msgEl = document.getElementById('pmsOtpStatusMsg');
      if (!taskId || requestedMinutes <= 0) return alert('Enter valid minutes first.');
      if (msgEl) msgEl.textContent = 'Generating 6-digit CA OTP...';
      try {
        const res = await this.api('request-time-otp', 'POST', { clientTaskId: taskId, requestedMinutes });
        this.progressDraft.otpChallengeId = res.challengeId;
        if (msgEl) {
          msgEl.style.color = '#047857';
          msgEl.textContent = `OTP sent to CA email & Live OTP Bar (${res.activeOtp ? `Code: ${res.activeOtp}` : 'Check CA Admin OTP Bar'}).`;
        }
        await this.ensureLoaded(true);
      } catch (err) {
        if (msgEl) { msgEl.style.color = '#b91c1c'; msgEl.textContent = err.message; }
      }
    },

    async verifyAdminManualOtp() {
      const otpCode = String(document.getElementById('pmsManualOtpInput')?.value || '').trim();
      const msgEl = document.getElementById('pmsOtpStatusMsg');
      if (!this.progressDraft?.otpChallengeId || otpCode.length !== 6) {
        return alert('Request OTP first and enter the 6-digit code.');
      }
      try {
        const res = await this.api('verify-time-otp', 'POST', {
          challengeId: this.progressDraft.otpChallengeId,
          otpCode,
          clientTaskId: this.progressDraft.taskId,
        });
        this.progressDraft.otpVerified = true;
        this.progressDraft.otpApprovalToken = res.otpApprovalToken;
        if (msgEl) {
          msgEl.style.color = '#047857';
          msgEl.textContent = '✓ CA OTP Verified! You can now Save Progress.';
        }
        this.validateProgressBtn();
      } catch (err) {
        if (msgEl) { msgEl.style.color = '#b91c1c'; msgEl.textContent = err.message; }
      }
    },

    openProgressModal(taskId) {
      const task = (this.state?.clientTasks || []).find((t) => t.id === taskId);
      if (!task) return;
      const overlay = document.getElementById('pmsOverlayRoot');
      if (!overlay) return;
      const sw = this.loadAdminSw(taskId);
      const preMins = sw.expired ? 480 : (sw.elapsedSec > 0 && !sw.running ? Math.max(1, Math.round(sw.elapsedSec / 60)) : '');
      this.progressDraft = {
        taskId,
        status: task.status,
        mins: Number(preMins || 0),
        appliedFromStopwatch: Boolean(preMins),
        manualMode: false,
        otpChallengeId: null,
        otpVerified: false,
        otpApprovalToken: null,
      };

      overlay.innerHTML = `
        <div class="admin-modal-overlay active" style="z-index:12000;">
          <div class="admin-modal" style="max-width:560px; width:95%;">
            <div class="modal-header">
              <div>
                <h3 style="margin:0;">Update Progress (Mandatory Stopwatch / CA OTP)</h3>
                <small style="color:#64748b;">${esc(task.client_name)} — ${esc(task.task_name)}</small>
              </div>
              <button type="button" class="modal-close-btn" onclick="FinSyncPMS.closeOverlay()">&times;</button>
            </div>
            <form onsubmit="FinSyncPMS.submitProgress(event)">
              <div class="form-group-admin">
                <label class="form-label-admin">Next Compliance Status</label>
                <select id="pmsProgStatus" class="form-input-admin">
                  ${TASK_STATUSES.map((s) => `<option value="${esc(s)}" ${s === task.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group-admin">
                <label class="form-label-admin">Live Task Stopwatch (Compulsory • Max 8h Cap)</label>
                <div style="margin:6px 0 8px; padding:10px 12px; border:1px solid #cbd5e1; border-radius:10px; background:#f8fafc; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span id="pmsSwDisplay" style="font-family:ui-monospace,monospace; font-size:1.1rem; font-weight:800; color:#0f172a;">00:00:00</span>
                    <span id="pmsSwExpiredBadge" class="pms-badge" style="display:none; background:#fee2e2; color:#b91c1c; font-size:0.68rem;">Max 8h limit reached (Auto-expired)</span>
                  </div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" id="pmsSwStartPauseBtn" class="btn-admin btn-admin-primary" style="padding:5px 11px; font-size:0.75rem;" onclick="FinSyncPMS.toggleAdminStopwatch()">
                      <i class="fa-solid fa-play"></i> Start
                    </button>
                    <button type="button" class="btn-admin btn-admin-outline" style="padding:5px 11px; font-size:0.75rem;" onclick="FinSyncPMS.stopAndApplyAdminStopwatch()">
                      <i class="fa-solid fa-check"></i> Stop &amp; Apply
                    </button>
                    <button type="button" id="pmsManualToggleBtn" class="btn-admin btn-admin-outline" style="padding:5px 10px; font-size:0.74rem;" onclick="FinSyncPMS.toggleAdminManualMode()">
                      <i class="fa-solid fa-lock"></i> Forgot Timer / Manual Entry (OTP)
                    </button>
                  </div>
                </div>
                <div class="pms-preset-row">
                  ${TIME_PRESETS.map(
                    (m) => `<button type="button" class="pms-preset-btn" onclick="FinSyncPMS.pickTimePreset(${m}, this)">+${m === 60 ? '1 hr' : `${m}m`}</button>`
                  ).join('')}
                  <input type="number" id="pmsProgMins" min="1" max="480" value="${esc(preMins)}" placeholder="Run stopwatch" class="form-input-admin" style="width:125px;" oninput="FinSyncPMS.validateProgressBtn()">
                </div>
                <div id="pmsManualOtpBox" style="display:none; margin-top:10px; padding:12px; border:1px solid #fcd34d; background:#fffbeb; border-radius:10px; gap:8px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                    <strong style="font-size:0.78rem; color:#92400e;"><i class="fa-solid fa-shield-halved"></i> CA Admin OTP Required for Custom/Manual Time</strong>
                    <button type="button" class="btn-admin btn-admin-primary" style="padding:5px 10px; font-size:0.74rem; background:#b45309;" onclick="FinSyncPMS.requestAdminManualOtp()">Request OTP</button>
                  </div>
                  <div style="display:flex; gap:8px; align-items:center;">
                    <input type="text" id="pmsManualOtpInput" class="form-input-admin" maxlength="6" placeholder="Enter 6-digit CA OTP" style="letter-spacing:3px; font-weight:700;">
                    <button type="button" class="btn-admin btn-admin-primary" style="padding:8px 14px; font-size:0.78rem; white-space:nowrap;" onclick="FinSyncPMS.verifyAdminManualOtp()">Verify OTP</button>
                  </div>
                  <div id="pmsOtpStatusMsg" style="font-size:0.74rem; color:#78350f;">Request OTP — code goes to CA Admin &amp; CA Email. Submit unlocks after OTP verification.</div>
                </div>
              </div>
              <div class="form-group-admin">
                <label class="form-label-admin">Mandatory Work / Stage Remark</label>
                <textarea id="pmsProgRemark" rows="3" class="form-input-admin" required placeholder="What was completed or awaited? (Required)" oninput="FinSyncPMS.validateProgressBtn()"></textarea>
              </div>
              <div style="display:flex; justify-content:flex-end; align-items:center; gap:10px; flex-wrap:wrap;">
                <span id="pmsProgDisabledHint" style="font-size:0.75rem; color:#92400e; margin-right:auto;"></span>
                <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.closeOverlay()">Cancel</button>
                <button type="submit" id="pmsProgSubmitBtn" class="btn-admin btn-admin-primary" disabled title="Run stopwatch (or verify CA OTP) and enter a remark to save.">Save Progress</button>
              </div>
            </form>
          </div>
        </div>
      `;
      this.renderAdminSwUi();
      if (this.swInterval) clearInterval(this.swInterval);
      this.swInterval = setInterval(() => this.renderAdminSwUi(), 1000);
      this.validateProgressBtn();
    },

    pickTimePreset(mins, btn) {
      if (!this.progressDraft?.manualMode) return;
      const inp = document.getElementById('pmsProgMins');
      if (inp) inp.value = String(mins);
      document.querySelectorAll('.pms-preset-btn').forEach((b) => b.classList.remove('active'));
      if (btn) btn.classList.add('active');
      this.validateProgressBtn();
    },

    validateProgressBtn() {
      const mins = Number(document.getElementById('pmsProgMins')?.value || 0);
      const remark = String(document.getElementById('pmsProgRemark')?.value || '').trim();
      const btn = document.getElementById('pmsProgSubmitBtn');
      const hint = document.getElementById('pmsProgDisabledHint');
      const d = this.progressDraft || {};
      const timeAllowed = d.manualMode ? Boolean(d.otpVerified) : Boolean(d.appliedFromStopwatch);
      const reasons = [];
      if (d.manualMode && !d.otpVerified) reasons.push('Verify CA OTP');
      else if (!d.manualMode && !d.appliedFromStopwatch) reasons.push('Apply stopwatch time');
      if (!(mins > 0)) reasons.push('Enter minutes > 0');
      if (!remark.length) reasons.push('Add a work remark');

      if (btn) {
        btn.disabled = reasons.length > 0;
        btn.title = reasons.length ? `Required to enable: ${reasons.join(' • ')}` : 'Ready to save progress';
        if (d.manualMode && !d.otpVerified) {
          btn.textContent = 'Verify CA OTP to Save';
        } else {
          btn.textContent = 'Save Progress';
        }
      }
      if (hint) {
        hint.textContent = reasons.length ? `Disabled: ${reasons.join(' • ')}` : '';
      }
    },

    async submitProgress(e) {
      e.preventDefault();
      const d = this.progressDraft || {};
      if (d.manualMode && !d.otpVerified) {
        return alert('Verify CA OTP before saving custom/manual time.');
      }
      if (!d.manualMode && !d.appliedFromStopwatch) {
        return alert('Run Stopwatch and click "Stop & Apply" first, or use "Forgot Timer / Manual Entry (OTP)".');
      }
      const status = document.getElementById('pmsProgStatus')?.value;
      const timeSpentMinutes = Number(document.getElementById('pmsProgMins')?.value || 0);
      const remark = String(document.getElementById('pmsProgRemark')?.value || '').trim();
      try {
        await this.api('update-progress', 'POST', {
          clientTaskId: this.progressDraft.taskId,
          clientTaskId: d.taskId,
          status,
          timeSpentMinutes,
          remark,
          entryType: d.manualMode ? 'MANUAL_OTP_VERIFIED' : 'STOPWATCH',
          otpApprovalToken: d.otpApprovalToken || undefined,
        });
        try { localStorage.removeItem(this.getAdminSwKey(this.progressDraft.taskId)); } catch {}
        try { localStorage.removeItem(this.getAdminSwKey(d.taskId)); } catch {}
        this.closeOverlay();
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    openViewStatusModal(taskId) {
      const task = (this.state?.clientTasks || []).find((t) => t.id === taskId);
      const overlay = document.getElementById('pmsOverlayRoot');
      if (!task || !overlay) return;
      const logs = this.state?.logsByTaskId?.[task.id] || [];
      const subs = task.subassignments || [];

      overlay.innerHTML = `
        <div class="admin-modal-overlay active" style="z-index:12000;" onclick="if(event.target===this) FinSyncPMS.closeOverlay()">
          <div class="admin-modal" style="max-width:680px; width:96%;">
            <div class="modal-header">
              <div>
                <h3 style="margin:0;"><i class="fa-solid fa-clock-rotate-left" style="color:#2563eb;"></i> View Status &amp; Employee Work Log</h3>
                <small style="color:#64748b;">${esc(task.client_name)} — ${esc(task.task_name)}</small>
              </div>
              <button type="button" class="modal-close-btn" onclick="FinSyncPMS.closeOverlay()">&times;</button>
            </div>
            <div class="modal-body" style="display:flex; flex-direction:column; gap:14px; max-height:76vh; overflow-y:auto;">
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; background:#f8fafc; padding:12px; border-radius:10px; border:1px solid #e2e8f0;">
                <div><span style="font-size:0.7rem; color:#64748b; display:block;">CURRENT STAGE</span><strong style="font-size:0.84rem; color:${task.status === 'Pending by CA Kiran Shinde Sir' ? '#b45309' : '#0f172a'};">${esc(task.status)}</strong></div>
                <div><span style="font-size:0.7rem; color:#64748b; display:block;">PRIMARY ASSIGNEE</span><strong style="font-size:0.84rem;">${esc(task.assignee_name)}</strong></div>
                <div><span style="font-size:0.7rem; color:#64748b; display:block;">TOTAL TIME LOGGED</span><strong style="font-size:0.84rem; color:#059669;">${formatMins(task.time_spent_minutes)}</strong></div>
                <div><span style="font-size:0.7rem; color:#64748b; display:block;">DUE DATE</span><strong style="font-size:0.84rem;">${esc(task.due_date || 'Not set')}</strong></div>
              </div>

              ${
                subs.length > 0
                  ? `<div style="border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px;">
                      <strong style="font-size:0.82rem; color:#5b21b6;">Split Task Parts (${subs.filter((s) => s.status === 'Done').length}/${subs.length} Done)</strong>
                      <div style="margin-top:8px; display:flex; flex-direction:column; gap:6px;">
                        ${subs
                          .map(
                            (sa) => `
                          <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.78rem; padding:6px 8px; background:#f8fafc; border-radius:6px;">
                            <span><strong>${esc(sa.title)}</strong> (${esc(sa.assignee_name || 'Unassigned')})</span>
                            <span class="pms-badge" style="background:${sa.status === 'Done' ? '#dcfce7' : '#ede9fe'}; color:${sa.status === 'Done' ? '#166534' : '#5b21b6'};">${esc(sa.status)}</span>
                          </div>
                        `
                          )
                          .join('')}
                      </div>
                    </div>`
                  : ''
              }

              <div>
                <strong style="font-size:0.86rem; color:#0f172a;">Date-Wise Employee Progress Updates (${logs.length})</strong>
                <div style="margin-top:8px; display:flex; flex-direction:column; gap:8px;">
                  ${
                    logs.length === 0
                      ? `<p style="font-size:0.8rem; color:#64748b; padding:14px; border:1px dashed #cbd5e1; border-radius:8px; text-align:center;">Abhi tak koi employee update log nahi hua hai.</p>`
                      : logs
                          .map((l) => {
                            const dt = new Date(l.created_at);
                            const dateStr = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
                            const timeStr = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
                            const isCa = l.status === 'Pending by CA Kiran Shinde Sir';
                            return `
                            <div style="border-left:4px solid ${isCa ? '#d97706' : '#2563eb'}; background:${isCa ? '#fffbeb' : '#f8fafc'}; padding:10px 12px; border-radius:0 8px 8px 0;">
                              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                  <strong style="font-size:0.82rem; color:#0f172a;">${esc(l.actor_name || 'Staff')}</strong>
                                  <span class="pms-badge" style="background:${isCa ? '#fef3c7' : '#dbeafe'}; color:${isCa ? '#92400e' : '#1e40af'};">${esc(l.status)}</span>
                                  <span class="pms-badge" style="background:#dcfce7; color:#166534;">+${Number(l.time_spent_minutes || 0)} mins</span>
                                  ${
                                    l.entry_type === 'MANUAL_OTP_VERIFIED'
                                      ? `<span class="pms-badge" style="background:#fef3c7; color:#92400e;">MANUAL OTP VERIFIED</span>`
                                      : `<span class="pms-badge" style="background:#f1f5f9; color:#475569;">STOPWATCH</span>`
                                  }
                                </div>
                                <span style="font-size:0.74rem; color:#64748b; font-family:monospace;">${esc(dateStr)} • ${esc(timeStr)}</span>
                              </div>
                              <div style="margin-top:6px; font-size:0.8rem; color:#334155; line-height:1.45;">${esc(l.remark)}</div>
                            </div>
                          `;
                          })
                          .join('')
                  }
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    },

    openSplitTaskModal(taskId) {
      const task = (this.state?.clientTasks || []).find((t) => t.id === taskId);
      const overlay = document.getElementById('pmsOverlayRoot');
      if (!task || !overlay) return;
      const activeEmps = (this.state?.employees || []).filter((e) => e.is_active);
      const subs = task.subassignments || [];
      const doneCount = subs.filter((s) => s.status === 'Done').length;

      overlay.innerHTML = `
        <div class="admin-modal-overlay active" style="z-index:12000;">
          <div class="admin-modal" style="max-width:680px; width:96%;">
            <div class="modal-header">
              <div>
                <h3 style="margin:0;"><i class="fa-solid fa-code-branch" style="color:#6d28d9;"></i> Split Task Among Staff</h3>
                <small style="color:#64748b;">${esc(task.client_name)} — ${esc(task.task_name)} (${doneCount}/${subs.length} Done)</small>
              </div>
              <button type="button" class="modal-close-btn" onclick="FinSyncPMS.closeOverlay()">&times;</button>
            </div>
            <div class="modal-body" style="display:flex; flex-direction:column; gap:14px; max-height:76vh; overflow-y:auto;">
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${
                  subs.length === 0
                    ? `<div style="padding:16px; border:1px dashed #cbd5e1; border-radius:10px; text-align:center; font-size:0.8rem; color:#64748b;">
                        Abhi is task mein koi split part nahi hai. Neeche se parts add karke alag-alag staff ko assign karo.
                      </div>`
                    : subs
                        .map(
                          (sa, idx) => `
                        <div style="border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; background:${sa.status === 'Done' ? '#f0fdf4' : '#ffffff'}; display:flex; flex-direction:column; gap:8px;">
                          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <strong style="font-size:0.84rem; color:#0f172a;">${idx + 1}. ${esc(sa.title)}</strong>
                            <button type="button" class="btn-admin btn-admin-outline" style="padding:2px 8px; font-size:0.72rem; color:#b91c1c; border-color:#fecaca;" onclick="FinSyncPMS.deleteSubassignment('${esc(sa.id)}', '${esc(task.id)}')">&times;</button>
                          </div>
                          <div style="display:grid; grid-template-columns:1fr 130px 130px; gap:8px; align-items:center;">
                            <select class="form-input-admin" style="padding:5px 8px; font-size:0.76rem;" onchange="FinSyncPMS.updateSubassignment('${esc(sa.id)}', { assigneeId: this.value }, '${esc(task.id)}')">
                              <option value="">Unassigned</option>
                              ${activeEmps.map((e) => `<option value="${esc(e.id)}" ${sa.assignee_id === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
                            </select>
                            <select class="form-input-admin" style="padding:5px 8px; font-size:0.76rem;" onchange="FinSyncPMS.updateSubassignment('${esc(sa.id)}', { status: this.value }, '${esc(task.id)}')">
                              ${['Pending', 'In Process', 'Done'].map((st) => `<option value="${st}" ${sa.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                            </select>
                            <input type="date" class="form-input-admin" style="padding:5px 8px; font-size:0.76rem;" value="${esc(sa.due_date || '')}" onchange="FinSyncPMS.updateSubassignment('${esc(sa.id)}', { dueDate: this.value }, '${esc(task.id)}')">
                          </div>
                        </div>
                      `
                        )
                        .join('')
                }
              </div>

              <form onsubmit="FinSyncPMS.addSubassignment(event, '${esc(task.id)}')" style="border-top:1px solid #e2e8f0; padding-top:14px; display:flex; flex-direction:column; gap:10px;">
                <label class="form-label-admin" style="margin:0;">+ Add New Split Part</label>
                <input type="text" id="pmsSplitTitle" class="form-input-admin" required placeholder="e.g. Data Entry in Tally / 2B Recon / Final Filing">
                <div style="display:grid; grid-template-columns:1fr 150px auto; gap:8px; align-items:center;">
                  <select id="pmsSplitAssignee" class="form-input-admin">
                    <option value="">Assign to Staff...</option>
                    ${activeEmps.map((e) => `<option value="${esc(e.id)}">${esc(e.name)} (${esc(e.designation || e.role)})</option>`).join('')}
                  </select>
                  <input type="date" id="pmsSplitDue" class="form-input-admin" value="${esc(task.due_date || '')}">
                  <button type="submit" class="btn-admin btn-admin-primary" style="white-space:nowrap;">
                    <i class="fa-solid fa-plus"></i> Add Part
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      `;
    },

    async addSubassignment(e, taskId) {
      e.preventDefault();
      const title = String(document.getElementById('pmsSplitTitle')?.value || '').trim();
      const assigneeId = document.getElementById('pmsSplitAssignee')?.value || null;
      const dueDate = document.getElementById('pmsSplitDue')?.value || null;
      if (!title) return;
      try {
        await this.api('subassign-add', 'POST', { clientTaskId: taskId, title, assigneeId, dueDate });
        await this.ensureLoaded(true);
        this.openSplitTaskModal(taskId);
      } catch (err) {
        alert(err.message);
      }
    },

    async updateSubassignment(subassignmentId, patch, taskId) {
      try {
        await this.api('subassign-update', 'POST', { subassignmentId, ...patch });
        await this.ensureLoaded(true);
        this.openSplitTaskModal(taskId);
      } catch (err) {
        alert(err.message);
      }
    },

    async deleteSubassignment(subassignmentId, taskId) {
      try {
        await this.api('subassign-delete', 'POST', { subassignmentId });
        await this.ensureLoaded(true);
        this.openSplitTaskModal(taskId);
      } catch (err) {
        alert(err.message);
      }
    },

    fuzzyScore(query, text) {
      const q = String(query || '').trim().toLowerCase();
      const t = String(text || '').toLowerCase();
      if (!q) return 1;
      if (t.includes(q)) return 100;
      const qWords = q.split(/\s+/).filter(Boolean);
      const tWords = t.split(/[\s\-/(),.]+/).filter(Boolean);
      const lev = (a, b) => {
        if (Math.abs(a.length - b.length) > 2) return 99;
        const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
        for (let j = 0; j <= b.length; j++) dp[0][j] = j;
        for (let i = 1; i <= a.length; i++) {
          for (let j = 1; j <= b.length; j++) {
            dp[i][j] = a[i - 1] === b[j - 1]
              ? dp[i - 1][j - 1]
              : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
          }
        }
        return dp[a.length][b.length];
      };
      let score = 0;
      for (const qw of qWords) {
        if (t.includes(qw)) { score += 30; continue; }
        const maxDist = qw.length <= 4 ? 1 : 2;
        if (tWords.some((tw) => tw.startsWith(qw) || lev(qw, tw.slice(0, qw.length + 1)) <= maxDist)) {
          score += 18;
          continue;
        }
        // Subsequence fallback (e.g. "gst" or "adit" in "audit")
        let qi = 0;
        for (let ti = 0; ti < t.length && qi < qw.length; ti++) {
          if (t[ti] === qw[qi]) qi++;
        }
        if (qi === qw.length) score += 8;
        else return 0;
      }
      return score;
    },

    classifyServiceBucket(m) {
      const n = `${m.name || ''} ${m.department_name || ''}`.toLowerCase();
      if (/\btan\b/.test(n)) return 'TAN';
      if (/\bpan\b/.test(n)) return 'PAN';
      if (/gst|vat|indirect/.test(n)) return 'GST';
      if (/audit|3cd|concurrent|statutory/.test(n)) return 'Audit';
      if (/roc|mca|incorporation|llp|company|din|aoc|mgt/.test(n)) return 'ROC / MCA';
      if (/certif|net worth|fixed assets|15cb|15ca/.test(n)) return 'Certifications';
      if (/itr|tds|26q|24q|27q|income tax|direct tax/.test(n)) return 'ITR / TDS';
      return 'Other';
    },

    filterCreateModalLists() {
      const qClient = document.getElementById('pmsNewClientSearch')?.value || '';
      const qSvc = document.getElementById('pmsNewSvcSearch')?.value || '';
      const bucket = this._createBucket || 'All';

      const clientSel = document.getElementById('pmsNewClient');
      if (clientSel) {
        const clients = (this.state?.clients || [])
          .map((c) => ({ c, s: this.fuzzyScore(qClient, `${c.name} ${c.phone || ''} ${c.gstin || ''}`) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s);
        clientSel.innerHTML = clients.length
          ? clients.map((x) => `<option value="${esc(x.c.id)}">${esc(x.c.name)}</option>`).join('')
          : '<option value="">No matching client</option>';
      }

      const svcSel = document.getElementById('pmsNewMaster');
      if (svcSel) {
        const activeMasters = (this.state?.tasksMaster || [])
          .filter((m) => m.is_active)
          .filter((m) => bucket === 'All' || this.classifyServiceBucket(m) === bucket)
          .map((m) => ({ m, s: this.fuzzyScore(qSvc, `${m.name} ${m.department_name}`) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s);
        svcSel.innerHTML = activeMasters.length
          ? activeMasters.map((x) => `<option value="${x.m.id}">${esc(x.m.name)} (${esc(x.m.department_name)} • ${(x.m.sop_steps || []).length} SOPs)</option>`).join('')
          : '<option value="">No matching service — try clearing filter</option>';
      }
    },

    setCreateBucket(bucket, btn) {
      this._createBucket = bucket;
      document.querySelectorAll('.pms-create-bucket-pill').forEach((b) => b.classList.remove('active'));
      if (btn) btn.classList.add('active');
      this.filterCreateModalLists();
    },

    openCreateModal() {
      const overlay = document.getElementById('pmsOverlayRoot');
      if (!overlay || !this.state) return;
      const activeMasters = (this.state.tasksMaster || []).filter((m) => m.is_active);
      const activeEmps = (this.state.employees || []).filter((e) => e.is_active);
      const today = new Date().toISOString().slice(0, 10);
      this._createBucket = 'All';
      const buckets = ['All', 'TAN', 'PAN', 'ITR / TDS', 'GST', 'Audit', 'ROC / MCA', 'Certifications'];

      overlay.innerHTML = `
        <div class="admin-modal-overlay active" style="z-index:12000;">
          <div class="admin-modal" style="max-width:600px; width:95%;">
            <div class="modal-header">
              <div>
                <h3 style="margin:0;">New Single-Task Engagement</h3>
                <small style="color:#64748b;">Bifurcated &amp; fuzzy-searchable (${activeMasters.length} active services)</small>
              </div>
              <button type="button" class="modal-close-btn" onclick="FinSyncPMS.closeOverlay()">&times;</button>
            </div>
            <form onsubmit="FinSyncPMS.submitCreate(event)">
              <div class="form-group-admin">
                <label class="form-label-admin">Client (Type to search)</label>
                <input type="text" id="pmsNewClientSearch" class="form-input-admin" style="margin-bottom:6px;" placeholder="Search client name, phone or GSTIN..." oninput="FinSyncPMS.filterCreateModalLists()">
                <select id="pmsNewClient" class="form-input-admin" required></select>
              </div>
              <div class="form-group-admin">
                <label class="form-label-admin">Master Service (Bifurcated &amp; Fuzzy Search — handles typos)</label>
                <div style="display:flex; flex-wrap:wrap; gap:5px; margin-bottom:6px;">
                  ${buckets
                    .map(
                      (b) => `<button type="button" class="pms-tab-pill pms-create-bucket-pill ${b === 'All' ? 'active' : ''}" style="padding:3px 9px; font-size:0.72rem;" onclick="FinSyncPMS.setCreateBucket('${esc(b)}', this)">${esc(b)}</button>`
                    )
                    .join('')}
                </div>
                <input type="text" id="pmsNewSvcSearch" class="form-input-admin" style="margin-bottom:6px;" placeholder="Search service (e.g. tan, pan, adit, gstr, incorp)..." oninput="FinSyncPMS.filterCreateModalLists()">
                <select id="pmsNewMaster" class="form-input-admin" required></select>
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                <div class="form-group-admin">
                  <label class="form-label-admin">Assign To</label>
                  <select id="pmsNewEmp" class="form-input-admin">
                    <option value="">Unassigned</option>
                    ${activeEmps.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group-admin">
                  <label class="form-label-admin">Due Date</label>
                  <input type="date" id="pmsNewDue" class="form-input-admin" value="${today}" required>
                </div>
              </div>
              <div class="pms-box pms-box-muted" style="margin-bottom:14px;">
                <label style="display:flex; align-items:center; gap:8px; font-weight:700; font-size:0.82rem; cursor:pointer;">
                  <input type="checkbox" id="pmsNewRec" onchange="document.getElementById('pmsNewFreqWrap').style.display=this.checked?'block':'none'">
                  Zero-Approval Recurring Cycle (Auto-create next cycle on schedule)
                </label>
                <div id="pmsNewFreqWrap" style="display:none; margin-top:8px;">
                  <select id="pmsNewFreq" class="form-input-admin">
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.closeOverlay()">Cancel</button>
                <button type="submit" class="btn-admin btn-admin-primary">Create Engagement</button>
              </div>
            </form>
          </div>
        </div>
      `;
      this.filterCreateModalLists();
    },

    async submitCreate(e) {
      e.preventDefault();
      try {
        await this.api('create-task', 'POST', {
          clientId: document.getElementById('pmsNewClient')?.value,
          taskMasterId: Number(document.getElementById('pmsNewMaster')?.value),
          assigneeId: document.getElementById('pmsNewEmp')?.value || null,
          dueDate: document.getElementById('pmsNewDue')?.value,
          makeRecurring: Boolean(document.getElementById('pmsNewRec')?.checked),
          frequency: document.getElementById('pmsNewFreq')?.value,
        });
        this.closeOverlay();
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async runRecurring() {
      try {
        const res = await this.api('recurring', 'POST', {});
        alert(`Recurring engine ran: ${res.createdCount || 0} due engagement(s) activated.`);
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    // ================= 4. MULTI-ENTITY BILLING & 6-DIGIT OTP =================
    renderBilling() {
      const root = document.getElementById('pmsBillingRoot');
      if (!root) return;
      if (this.error) {
        root.innerHTML = `<div class="admin-card" style="color:#b91c1c;">${esc(this.error)}</div>`;
        return;
      }
      if (!this.state) return;

      const readyTasks = (this.state.clientTasks || []).filter(
        (t) => t.status === 'Completed' && t.billing_status === 'unbilled'
      );
      const grouped = {};
      for (const t of readyTasks) {
        grouped[t.client_id] = grouped[t.client_id] || { clientName: t.client_name, tasks: [] };
        grouped[t.client_id].tasks.push(t);
      }
      const clientGroups = Object.entries(grouped);
      if (
        !this.billing.selectedClientId ||
        (!grouped[this.billing.selectedClientId] && clientGroups.length > 0)
      ) {
        this.billing.selectedClientId = clientGroups[0]?.[0] || null;
      }

      const entities = this.state.billingEntities || [];
      const activeEntity = entities.find((e) => e.id === this.billing.entityId) || entities[0];
      const activeGroup = this.billing.selectedClientId ? grouped[this.billing.selectedClientId] : null;
      const selectedItems = (activeGroup?.tasks || []).filter((t) => this.billing.selectedTaskIds[t.id]);
      const subtotal = selectedItems.reduce(
        (acc, t) => acc + Number(this.billing.feesByTaskId[t.id] ?? 2500),
        0
      );
      const isGst = Boolean(activeEntity?.gst_enabled);
      const cgst = isGst && this.billing.gstMode === 'cgst_sgst' ? Math.round(subtotal * 9) / 100 : 0;
      const sgst = isGst && this.billing.gstMode === 'cgst_sgst' ? Math.round(subtotal * 9) / 100 : 0;
      const igst = isGst && this.billing.gstMode === 'igst' ? Math.round(subtotal * 18) / 100 : 0;
      const total = subtotal + cgst + sgst + igst;

      const invoices = this.state.invoices || [];

      root.innerHTML = `
        <div class="pms-toolbar">
          <div>
            <h2 style="margin:0; font-size:1.18rem;">Ready to Bill &amp; 3-Entity GST Consolidation</h2>
            <p style="margin:3px 0 0; font-size:0.78rem; color:#64748b;">
              Separate FY sequences: KKS (18% GST) • SA (Non-GST) • KS (Non-GST) • Proforma -> Final Conversion • 6-Digit Email OTP Settlement
            </p>
          </div>
          <span class="pms-badge pms-badge-paid">${readyTasks.length} Completed Tasks Ready</span>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(380px, 1fr)); gap:16px;">
          <div class="admin-card">
            <h3 style="margin:0 0 10px; font-size:0.98rem;">1. Client Consolidation Bucket</h3>
            ${
              clientGroups.length === 0
                ? `<p style="font-size:0.82rem; color:#64748b;">No Completed + Unbilled tasks right now. Mark a task Completed on the Compliance Board to bill it here.</p>`
                : `
                <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;">
                  ${clientGroups
                    .map(
                      ([cid, grp]) => `
                    <button type="button" class="pms-tab-pill ${this.billing.selectedClientId === cid ? 'active' : ''}"
                      onclick="FinSyncPMS.selectBillingClient('${esc(cid)}')">
                      ${esc(grp.clientName)} (${grp.tasks.length})
                    </button>
                  `
                    )
                    .join('')}
                </div>
                <div style="display:flex; flex-direction:column; gap:8px;">
                  ${(activeGroup?.tasks || [])
                    .map((t) => {
                      const checked = Boolean(this.billing.selectedTaskIds[t.id]);
                      const fee = this.billing.feesByTaskId[t.id] ?? 2500;
                      return `
                        <div class="pms-box" style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 12px;">
                          <label style="display:flex; gap:8px; align-items:flex-start; cursor:pointer; flex:1;">
                            <input type="checkbox" ${checked ? 'checked' : ''} onchange="FinSyncPMS.toggleBillTask('${esc(t.id)}', this.checked)">
                            <div>
                              <strong style="font-size:0.82rem;">${esc(t.task_name)}</strong>
                              <div style="font-size:0.72rem; color:#64748b;">SAC ${esc(t.hsn_sac)} • ${formatMins(t.time_spent_minutes)} • ${esc(t.period_label || 'One-Time')}</div>
                            </div>
                          </label>
                          <div style="display:flex; align-items:center; gap:4px;">
                            <span style="font-size:0.78rem; color:#64748b;">₹</span>
                            <input type="number" class="form-input-admin" style="width:105px;" value="${fee}"
                              oninput="FinSyncPMS.setBillTaskFee('${esc(t.id)}', this.value)">
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
            }
          </div>

          <div class="admin-card">
            <h3 style="margin:0 0 10px; font-size:0.98rem;">2. Billing Entity &amp; Tax Config</h3>
            <div class="form-group-admin">
              <label class="form-label-admin">Billing Entity</label>
              <select class="form-input-admin" onchange="FinSyncPMS.setBillingEntity(this.value)">
                ${entities
                  .map(
                    (e) =>
                      `<option value="${esc(e.id)}" ${e.id === activeEntity?.id ? 'selected' : ''}>${esc(e.name)} (${esc(e.prefix)}) — ${e.gst_enabled ? '18% GST' : 'Non-GST'}</option>`
                  )
                  .join('')}
              </select>
            </div>
            ${
              isGst
                ? `<div class="form-group-admin">
                    <label class="form-label-admin">GST Place of Supply Mode</label>
                    <select class="form-input-admin" onchange="FinSyncPMS.setBillingGstMode(this.value)">
                      <option value="cgst_sgst" ${this.billing.gstMode === 'cgst_sgst' ? 'selected' : ''}>Intra-State: 9% CGST + 9% SGST</option>
                      <option value="igst" ${this.billing.gstMode === 'igst' ? 'selected' : ''}>Inter-State: 18% IGST</option>
                    </select>
                  </div>`
                : `<div class="pms-badge" style="margin-bottom:12px;">Non-GST Entity Selected (0% Tax)</div>`
            }

            <div class="pms-box pms-box-muted" style="font-size:0.82rem; margin-bottom:12px;">
              <div style="display:flex; justify-content:space-between;"><span>Subtotal:</span><strong>₹ ${subtotal.toFixed(2)}</strong></div>
              ${isGst && this.billing.gstMode === 'cgst_sgst' ? `<div style="display:flex; justify-content:space-between;"><span>CGST (9%) + SGST (9%):</span><strong>₹ ${(cgst + sgst).toFixed(2)}</strong></div>` : ''}
              ${isGst && this.billing.gstMode === 'igst' ? `<div style="display:flex; justify-content:space-between;"><span>IGST (18%):</span><strong>₹ ${igst.toFixed(2)}</strong></div>` : ''}
              <div style="display:flex; justify-content:space-between; font-size:1rem; margin-top:6px; padding-top:6px; border-top:1px solid #cbd5e1;">
                <strong>Grand Total:</strong><strong>₹ ${total.toFixed(2)}</strong>
              </div>
            </div>

            <label style="display:flex; gap:8px; align-items:center; font-size:0.78rem; font-weight:600; margin-bottom:12px; cursor:pointer;">
              <input type="checkbox" ${this.billing.pushToTally ? 'checked' : ''} onchange="FinSyncPMS.billing.pushToTally=this.checked">
              Push Final Invoice as Sales Voucher to Tally Queue
            </label>

            <div style="display:flex; gap:8px;">
              <button type="button" class="btn-admin btn-admin-outline" style="flex:1;" ${selectedItems.length ? '' : 'disabled'} onclick="FinSyncPMS.submitInvoice('proforma')">
                Issue Proforma (PRO)
              </button>
              <button type="button" class="btn-admin btn-admin-primary" style="flex:1;" ${selectedItems.length ? '' : 'disabled'} onclick="FinSyncPMS.submitInvoice('final')">
                Issue Final Invoice
              </button>
            </div>
          </div>
        </div>

        <div class="pms-table-wrap">
          <div style="padding:14px 16px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <h3 style="margin:0; font-size:0.98rem;">Invoices &amp; OTP-Gated Settlement Register (${invoices.length})</h3>
            <button type="button" class="btn-admin btn-admin-outline" style="font-size:0.76rem;" onclick="FinSyncPMS.openFirmSettingsTab()">
              <i class="fa-solid fa-sliders"></i> Billing &amp; Firm Settings
            </button>
          </div>
          <table class="pms-table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Entity / Client</th>
                <th>Services</th>
                <th>Amount &amp; GST</th>
                <th>Pay Link</th>
                <th>Settlement</th>
                <th>OTP Protected Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                invoices.length === 0
                  ? `<tr><td colspan="7" style="text-align:center; padding:20px; color:#64748b;">No FinSync invoices generated yet.</td></tr>`
                  : invoices
                      .map((inv) => {
                        const payUrl = buildPayLink(inv.invoice_number, inv.total || inv.amount, inv.client_name, inv.service);
                        const settled = inv.settlement_status === 'settled' || inv.status === 'Paid';
                        return `
                      <tr>
                        <td>
                          <strong>${esc(inv.invoice_number)}</strong>
                          <div><span class="pms-badge ${inv.invoice_type === 'proforma' ? 'pms-badge-proforma' : ''}">${esc(inv.invoice_type)}</span></div>
                        </td>
                        <td>
                          <strong>${esc(inv.client_name)}</strong>
                          <div style="font-size:0.72rem; color:#64748b;">${esc(inv.billing_entity_name)}</div>
                        </td>
                        <td style="max-width:250px;">${esc(inv.service)}</td>
                        <td>
                          <strong>₹ ${Number(inv.total || inv.amount || 0).toFixed(2)}</strong>
                          <div style="font-size:0.7rem; color:#64748b;">${esc(inv.gst_mode || 'none')}</div>
                        </td>
                        <td><a href="${esc(payUrl)}" target="_blank" style="color:#2563eb; font-weight:700;">Open /pay</a></td>
                        <td>
                          <span class="pms-badge ${settled ? 'pms-badge-paid' : ''}">${settled ? 'Settled / Paid' : esc(inv.status || 'Unpaid')}</span>
                          ${inv.payment_reference ? `<div style="font-size:0.7rem; color:#64748b;">Ref: ${esc(inv.payment_reference)}</div>` : ''}
                        </td>
                        <td>
                          <div style="display:flex; flex-wrap:wrap; gap:5px;">
                            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:0.72rem; border-color:#16a34a; color:#15803d;" onclick="FinSyncPMS.sendInvoiceWaAndEmail('${esc(inv.id)}')">
                              <i class="fa-brands fa-whatsapp"></i> + Email
                            </button>
                            ${
                              inv.invoice_type === 'proforma' && inv.status !== 'Converted to Final'
                                ? `<button type="button" class="btn-admin btn-admin-primary" style="padding:4px 8px; font-size:0.72rem;" onclick="FinSyncPMS.convertProforma('${esc(inv.id)}')">Convert -> Final</button>`
                                : ''
                            }
                            ${
                              settled
                                ? `<button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:0.72rem;" onclick="FinSyncPMS.openOtpModal('${esc(inv.id)}', 'edit_payment')">Edit (OTP)</button>
                                   <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:0.72rem; color:#dc2626;" onclick="FinSyncPMS.openOtpModal('${esc(inv.id)}', 'unmark')">Unmark (OTP)</button>`
                                : `<button type="button" class="btn-admin" style="padding:4px 8px; font-size:0.72rem; background:#059669; color:#fff;" onclick="FinSyncPMS.openOtpModal('${esc(inv.id)}', 'mark_settled')">Mark Settled (OTP)</button>`
                            }
                          </div>
                        </td>
                      </tr>
                    `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      `;
    },

    selectBillingClient(cid) {
      this.billing.selectedClientId = cid;
      this.billing.selectedTaskIds = {};
      this.renderBilling();
    },

    goToBillingForClient(cid, tid) {
      this.billing.selectedClientId = cid;
      this.billing.selectedTaskIds = tid ? { [tid]: true } : {};
      document.querySelector('[data-target="tab-pms-billing"]')?.click();
      this.renderBilling();
    },

    openFirmSettingsTab() {
      document.querySelector('[data-target="tab-pms-settings"]')?.click();
      this.renderSettings();
    },

    async sendInvoiceWaAndEmail(invId) {
      const inv = (this.state?.invoices || []).find((i) => i.id === invId);
      if (!inv) return;
      const client = (this.state?.clients || []).find((c) => c.id === inv.client_id) || {};
      const payUrl = buildPayLink(inv.invoice_number, inv.total || inv.amount, inv.client_name, inv.service);
      const phone = String(client.phone || '').replace(/\D/g, '');
      const email = String(client.email || '').trim();

      if (phone) {
        const waText = `Namaste ${inv.client_name} ji,\nYour invoice *${inv.invoice_number}* for *${inv.service}* (₹${Number(inv.total || inv.amount || 0).toFixed(2)}) is ready.\nPay / View online: ${payUrl}\n— ${inv.billing_entity_name || 'Kiran K. Shinde & Co.'}`;
        window.open(`https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${encodeURIComponent(waText)}`, '_blank', 'noopener');
      }
      try {
        const mailRes = await this.api('send-invoice-email', 'POST', {
          invoiceId: inv.id,
          email,
          clientName: inv.client_name,
          invoiceNumber: inv.invoice_number,
          total: inv.total || inv.amount,
          service: inv.service,
          payUrl,
          billingEntityName: inv.billing_entity_name,
        });
        if (mailRes.deliveryMode === 'smtp') {
          alert(`Invoice emailed to ${mailRes.sentTo}${phone ? ' & WhatsApp opened!' : '!'}`);
        } else if (mailRes.mailtoUrl) {
          window.open(mailRes.mailtoUrl, '_blank', 'noopener');
        }
      } catch (err) {
        alert(err.message);
      }
    },

    renderExcelPanel() {
      const root = document.getElementById('pmsExcelRoot');
      if (!root) return;
      if (!this.excelImport) {
        this.excelImport = {
          fileName: '',
          sheets: {},
          selectedSheets: {},
          allSheets: true,
          allCols: true,
          selectedCols: {},
        };
      }
      const clients = this.state?.clients || [];
      const importedClients = clients.filter((c) => String(c.id || '').startsWith('xls-'));
      root.innerHTML = `
        <div class="pms-toolbar">
          <div>
            <h2 style="margin:0; font-size:1.18rem;"><i class="fa-solid fa-file-excel" style="color:#059669;"></i> Excel Multi-Table &amp; Client Workspace</h2>
            <p style="margin:3px 0 0; font-size:0.78rem; color:#64748b;">
              Upload any client Excel (.xlsx / .xls / .csv), tick All Tables/Columns or specific ones, preview &amp; manage imported clients here.
            </p>
          </div>
        </div>
        <div class="admin-card" style="margin-bottom:16px;">
          <div style="margin-bottom:12px;">
            <label class="form-label-admin">Upload Excel Workbook (.xlsx / .xls / .csv)</label>
            <input type="file" id="pmsExcelInput" accept=".xlsx,.xls,.csv" class="form-input-admin" onchange="FinSyncPMS.handleExcelFileSelect(this)">
          </div>
          <div id="pmsExcelBody">
            <div style="padding:24px; text-align:center; color:#64748b; border:1px dashed #cbd5e1; border-radius:12px;">Choose an Excel workbook above to detect all sheets, tables &amp; columns.</div>
          </div>
        </div>
        <div class="pms-table-wrap">
          <div style="padding:14px 16px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center;">
            <h3 style="margin:0; font-size:0.98rem;">Imported Excel Clients (${importedClients.length})</h3>
          </div>
          <table class="pms-table">
            <thead>
              <tr><th>Client Name</th><th>Sheet / Entity</th><th>Phone</th><th>Email</th><th>GSTIN</th></tr>
            </thead>
            <tbody>
              ${
                importedClients.length === 0
                  ? '<tr><td colspan="5" style="text-align:center; padding:16px; color:#64748b;">No Excel-imported clients yet. Upload a workbook above!</td></tr>'
                  : importedClients
                      .map((c) => `<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(c.entity || '')}</td><td>${esc(c.phone || '—')}</td><td>${esc(c.email || '—')}</td><td>${esc(c.gstin || '—')}</td></tr>`)
                      .join('')
              }
            </tbody>
          </table>
        </div>
      `;
      if (this.excelImport.fileName && Object.keys(this.excelImport.sheets || {}).length) {
        this.renderExcelImporterBody();
      }
    },

    openExcelImporterModal() {
      document.querySelector('[data-target="tab-pms-excel"]')?.click();
      this.renderExcelPanel();
    },

    handleExcelFileSelect(inputEl) {
      const file = inputEl?.files?.[0];
      if (!file || typeof XLSX === 'undefined') {
        return alert('Excel parser (XLSX) not ready or no file selected.');
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
          const sheets = {};
          const selectedSheets = {};
          const selectedCols = {};
          wb.SheetNames.forEach((name) => {
            const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: '' });
            if (rows.length) {
              sheets[name] = rows;
              selectedSheets[name] = true;
              Object.keys(rows[0] || {}).forEach((col) => {
                selectedCols[col] = true;
              });
            }
          });
          this.excelImport = {
            fileName: file.name,
            sheets,
            selectedSheets,
            allSheets: true,
            allCols: true,
            selectedCols,
          };
          this.renderExcelImporterBody();
        } catch (err) {
          alert(`Excel parse error: ${err.message}`);
        }
      };
      reader.readAsArrayBuffer(file);
    },

    toggleAllExcelSheets(checked) {
      const st = this.excelImport;
      if (!st) return;
      st.allSheets = checked;
      Object.keys(st.sheets).forEach((s) => { st.selectedSheets[s] = checked; });
      this.renderExcelImporterBody();
    },

    toggleSingleExcelSheet(name, checked) {
      const st = this.excelImport;
      if (!st) return;
      st.selectedSheets[name] = checked;
      st.allSheets = Object.keys(st.sheets).every((s) => st.selectedSheets[s]);
      this.renderExcelImporterBody();
    },

    toggleAllExcelCols(checked) {
      const st = this.excelImport;
      if (!st) return;
      st.allCols = checked;
      Object.keys(st.selectedCols).forEach((c) => { st.selectedCols[c] = checked; });
      this.renderExcelImporterBody();
    },

    toggleSingleExcelCol(col, checked) {
      const st = this.excelImport;
      if (!st) return;
      st.selectedCols[col] = checked;
      st.allCols = Object.keys(st.selectedCols).every((c) => st.selectedCols[c]);
      this.renderExcelImporterBody();
    },

    renderExcelImporterBody() {
      const body = document.getElementById('pmsExcelBody');
      const st = this.excelImport;
      if (!body || !st) return;
      const sheetNames = Object.keys(st.sheets);
      if (!sheetNames.length) {
        body.innerHTML = `<div style="padding:18px; color:#b91c1c;">No non-empty tables found in ${esc(st.fileName)}.</div>`;
        return;
      }
      const activeSheets = sheetNames.filter((s) => st.selectedSheets[s]);
      const allCols = Object.keys(st.selectedCols);
      const activeCols = allCols.filter((c) => st.selectedCols[c]);
      const combinedRows = activeSheets.flatMap((s) => st.sheets[s].map((r) => ({ __sheet: s, ...r })));

      body.innerHTML = `
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <strong style="font-size:0.84rem;">1. Select Tables / Sheets (${activeSheets.length}/${sheetNames.length})</strong>
            <label style="font-size:0.78rem; font-weight:700; cursor:pointer;">
              <input type="checkbox" ${st.allSheets ? 'checked' : ''} onchange="FinSyncPMS.toggleAllExcelSheets(this.checked)"> All Tables
            </label>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            ${sheetNames
              .map(
                (s) => `<label style="font-size:0.76rem; background:#fff; border:1px solid #cbd5e1; padding:4px 9px; border-radius:8px; cursor:pointer;">
                  <input type="checkbox" ${st.selectedSheets[s] ? 'checked' : ''} onchange="FinSyncPMS.toggleSingleExcelSheet('${esc(s)}', this.checked)"> ${esc(s)} (${st.sheets[s].length})
                </label>`
              )
              .join('')}
          </div>
        </div>

        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <strong style="font-size:0.84rem;">2. Select Columns (${activeCols.length}/${allCols.length})</strong>
            <label style="font-size:0.78rem; font-weight:700; cursor:pointer;">
              <input type="checkbox" ${st.allCols ? 'checked' : ''} onchange="FinSyncPMS.toggleAllExcelCols(this.checked)"> All Columns
            </label>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:6px; max-height:110px; overflow:auto;">
            ${allCols
              .map(
                (c) => `<label style="font-size:0.74rem; background:#fff; border:1px solid #cbd5e1; padding:3px 8px; border-radius:6px; cursor:pointer;">
                  <input type="checkbox" ${st.selectedCols[c] ? 'checked' : ''} onchange="FinSyncPMS.toggleSingleExcelCol('${esc(c)}', this.checked)"> ${esc(c)}
                </label>`
              )
              .join('')}
          </div>
        </div>

        <div style="max-height:220px; overflow:auto; border:1px solid #e2e8f0; border-radius:10px; margin-bottom:12px;">
          <table class="pms-table">
            <thead>
              <tr>
                <th>Sheet</th>
                ${activeCols.map((c) => `<th>${esc(c)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${combinedRows
                .slice(0, 25)
                .map(
                  (r) => `<tr>
                    <td><span class="pms-badge">${esc(r.__sheet)}</span></td>
                    ${activeCols.map((c) => `<td>${esc(r[c] ?? '')}</td>`).join('')}
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <span style="font-size:0.78rem; color:#475569;">Showing preview of <strong>${combinedRows.length}</strong> selected row(s).</span>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.closeOverlay()">Cancel</button>
            <button type="button" class="btn-admin btn-admin-primary" style="background:#059669;" onclick="FinSyncPMS.submitExcelImport()">
              <i class="fa-solid fa-cloud-arrow-up"></i> Import ${combinedRows.length} Rows to Clients
            </button>
          </div>
        </div>
      `;
    },

    async submitExcelImport() {
      const st = this.excelImport;
      if (!st) return;
      const activeSheets = Object.keys(st.sheets).filter((s) => st.selectedSheets[s]);
      const activeCols = Object.keys(st.selectedCols).filter((c) => st.selectedCols[c]);
      const rows = activeSheets.flatMap((s) =>
        st.sheets[s].map((raw) => {
          const picked = {};
          activeCols.forEach((c) => { picked[c] = raw[c]; });
          const findVal = (rx) => {
            const k = Object.keys(picked).find((col) => rx.test(col));
            return k ? picked[k] : '';
          };
          return {
            clientName: findVal(/client|party|name|firm|company/i) || Object.values(picked)[0] || '',
            phone: findVal(/phone|mobile|whatsapp|contact/i),
            email: findVal(/email|mail/i),
            gstin: findVal(/gst/i),
            entity: s,
          };
        })
      );
      try {
        const res = await this.api('bulk-import-excel', 'POST', { rows });
        alert(`Excel Import Complete! Added ${res.createdClients} new client(s), skipped ${res.skipped} existing/blank.`);
        this.closeOverlay();
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    toggleBillTask(tid, checked) {
      this.billing.selectedTaskIds[tid] = checked;
      this.renderBilling();
    },

    setBillTaskFee(tid, fee) {
      this.billing.feesByTaskId[tid] = Number(fee || 0);
      this.renderBilling();
    },

    setBillingEntity(id) {
      this.billing.entityId = id;
      this.renderBilling();
    },

    setBillingGstMode(mode) {
      this.billing.gstMode = mode;
      this.renderBilling();
    },

    async submitInvoice(invoiceType) {
      const tasks = (this.state?.clientTasks || []).filter(
        (t) => t.client_id === this.billing.selectedClientId && this.billing.selectedTaskIds[t.id]
      );
      if (!tasks.length) return alert('Select at least one Completed task.');
      try {
        await this.api('create-invoice', 'POST', {
          invoiceType,
          billingEntityId: this.billing.entityId,
          clientId: this.billing.selectedClientId,
          gstMode: this.billing.gstMode,
          pushToTally: this.billing.pushToTally,
          lineItems: tasks.map((t) => ({
            client_task_id: t.id,
            description: t.task_name,
            hsn_sac: t.hsn_sac || '998232',
            fee: Number(this.billing.feesByTaskId[t.id] ?? 2500),
            quantity: 1,
          })),
        });
        this.billing.selectedTaskIds = {};
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async convertProforma(proformaId) {
      const pro = (this.state?.invoices || []).find((i) => i.id === proformaId);
      if (!pro) return;
      try {
        await this.api('create-invoice', 'POST', {
          invoiceType: 'final',
          billingEntityId: pro.billing_entity_id,
          clientId: pro.client_id,
          gstMode: pro.gst_mode === 'none' ? 'none' : pro.gst_mode || 'cgst_sgst',
          lineItems: pro.line_items?.length
            ? pro.line_items
            : [{ description: pro.service, hsn_sac: '998232', fee: pro.subtotal || pro.amount, quantity: 1 }],
          convertFromProformaId: pro.id,
          pushToTally: true,
        });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    openOtpModal(invoiceId, action) {
      const overlay = document.getElementById('pmsOverlayRoot');
      if (!overlay) return;
      this.otpState = { invoiceId, action, challengeId: null, targetEmail: '' };
      overlay.innerHTML = `
        <div class="admin-modal-overlay active" style="z-index:12000;">
          <div class="admin-modal" style="max-width:460px; width:95%;">
            <div class="modal-header">
              <div>
                <h3 style="margin:0;">6-Digit Email OTP Settlement Guard</h3>
                <small style="color:#64748b;">Invoice: ${esc(invoiceId)} • Action: ${esc(action)}</small>
              </div>
              <button type="button" class="modal-close-btn" onclick="FinSyncPMS.closeOverlay()">&times;</button>
            </div>
            <div id="pmsOtpStep1">
              ${
                action !== 'unmark'
                  ? `<div class="form-group-admin">
                      <label class="form-label-admin">Payment Mode</label>
                      <select id="pmsOtpPayMode" class="form-input-admin">
                        <option value="UPI / QR">UPI / QR</option>
                        <option value="NEFT / RTGS">NEFT / RTGS</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Cash">Cash</option>
                      </select>
                    </div>
                    <div class="form-group-admin">
                      <label class="form-label-admin">UTR / Transaction Reference</label>
                      <input type="text" id="pmsOtpPayRef" class="form-input-admin" placeholder="e.g. UTR501928374">
                    </div>`
                  : ''
              }
              <button type="button" class="btn-admin btn-admin-primary" style="width:100%;" onclick="FinSyncPMS.requestOtp()">
                Send 6-Digit OTP to info@cakiran.co.in
              </button>
            </div>
            <div id="pmsOtpStep2" style="display:none; margin-top:14px; border-top:1px solid #e2e8f0; padding-top:14px;">
              <p id="pmsOtpInfoMsg" style="font-size:0.78rem; color:#059669; font-weight:700;"></p>
              <div class="form-group-admin">
                <label class="form-label-admin">Enter 6-Digit OTP</label>
                <input type="text" id="pmsOtpCode" maxlength="6" class="form-input-admin" style="font-family:monospace; font-size:1.1rem; letter-spacing:4px;" placeholder="000000">
              </div>
              <button type="button" class="btn-admin" style="width:100%; background:#059669; color:#fff;" onclick="FinSyncPMS.verifyOtpConfirm()">
                Verify OTP &amp; Confirm
              </button>
            </div>
          </div>
        </div>
      `;
    },

    async requestOtp() {
      try {
        const res = await this.api('otp-request', 'POST', {
          invoiceId: this.otpState.invoiceId,
          action: this.otpState.action,
        });
        this.otpState.challengeId = res.challengeId;
        const step2 = document.getElementById('pmsOtpStep2');
        const msg = document.getElementById('pmsOtpInfoMsg');
        if (step2) step2.style.display = 'block';
        if (msg) {
          msg.textContent = res.sent
            ? `OTP sent to ${res.targetEmail}. Valid for 10 minutes.`
            : `Challenge created for ${res.targetEmail}, but SMTP_PASS is not yet configured in Vercel (${res.deliveryMode}).`;
        }
      } catch (err) {
        alert(err.message);
      }
    },

    async verifyOtpConfirm() {
      try {
        await this.api('otp-verify', 'POST', {
          challengeId: this.otpState.challengeId,
          otpCode: document.getElementById('pmsOtpCode')?.value,
          invoiceId: this.otpState.invoiceId,
          action: this.otpState.action,
          paymentMode: document.getElementById('pmsOtpPayMode')?.value,
          paymentReference: document.getElementById('pmsOtpPayRef')?.value,
        });
        this.closeOverlay();
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    // ================= 5. TEAM EXIT TRANSFER & RECURRING =================
    renderTeam() {
      const root = document.getElementById('pmsTeamRoot');
      if (!root || !this.state) return;
      const employees = this.state.employees || [];
      const templates = this.state.recurrenceTemplates || [];
      const tasks = this.state.clientTasks || [];
      const videos = this.state.trainingVideos || [];

      root.innerHTML = `
        <div class="pms-toolbar">
          <div>
            <h2 style="margin:0; font-size:1.18rem;">Team Directory, Managed Passwords &amp; Training</h2>
            <p style="margin:3px 0 0; font-size:0.78rem; color:#64748b;">
              Employees are never deleted. Disabling a member atomically transfers active tasks AND future recurrence templates.
            </p>
          </div>
        </div>

        <div class="pms-table-wrap">
          <table class="pms-table">
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Work Email / Role</th>
                <th>Managed Password (Admin)</th>
                <th>Status</th>
                <th>Active Tasks</th>
                <th>Recurring</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${employees
                .map((emp) => {
                  const activeT = tasks.filter((t) => t.assignee_id === emp.id && t.status !== 'Completed').length;
                  const activeR = templates.filter((r) => r.assignee_id === emp.id && r.is_active).length;
                  const hasAuth = Boolean(emp.auth_user_id);
                  return `
                    <tr>
                      <td><strong>${esc(emp.name)}</strong><div style="font-size:0.72rem; color:#64748b;">${esc(emp.designation || '')}</div></td>
                      <td>${esc(emp.work_email || '')}<div style="font-size:0.7rem; text-transform:uppercase; color:#64748b;">${esc(emp.role)}</div></td>
                      <td>
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                          <span style="background:#f1f5f9; padding:3px 7px; border-radius:6px; font-size:0.74rem; color:#475569;">
                            ${hasAuth ? 'Supabase Auth (Hidden)' : 'No Auth Linked'}
                          </span>
                          <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 7px; font-size:0.72rem;" onclick="FinSyncPMS.promptStaffPwd('${esc(emp.id)}', '${esc(emp.name)}')">Reset Password</button>
                        </div>
                      </td>
                      <td>${emp.is_active ? `<span class="pms-badge pms-badge-paid">Active</span>` : `<span class="pms-badge">Exited (${esc(emp.exit_date || 'Disabled')})</span>`}</td>
                      <td><strong>${activeT}</strong></td>
                      <td><strong>${activeR}</strong></td>
                      <td>
                        ${
                          emp.is_active && emp.role !== 'admin'
                            ? `<button type="button" class="btn-admin btn-admin-outline" style="color:#dc2626;" onclick="FinSyncPMS.openDisableStaffModal('${esc(emp.id)}')">Disable &amp; Reassign</button>`
                            : `<span style="color:#94a3b8;">—</span>`
                        }
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="pms-table-wrap" style="margin-top:16px;">
          <div style="padding:14px 16px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h3 style="margin:0; font-size:0.98rem;">Private / Unlisted YouTube Training Videos (${videos.length})</h3>
              <p style="margin:2px 0 0; font-size:0.75rem; color:#64748b;">Staff can watch these directly inside the Employee Portal without leaving FinSync.</p>
            </div>
          </div>
          <form onsubmit="FinSyncPMS.saveTrainingVideo(event)" style="padding:14px 16px; background:#f8fafc; border-bottom:1px solid #e2e8f0; display:grid; grid-template-columns:1.2fr 0.8fr 1.5fr auto; gap:8px; align-items:center;">
            <input type="text" id="tvTitle" class="form-input-admin" placeholder="Video Title (e.g. GSTR-3B Filing SOP)" required>
            <select id="tvCategory" class="form-input-admin">
              <option value="Tally Entry">Tally Entry</option>
              <option value="GST Filing">GST Filing</option>
              <option value="ITR Computation">ITR Computation</option>
              <option value="FinSync PMS">FinSync PMS</option>
              <option value="General">General</option>
            </select>
            <input type="url" id="tvUrl" class="form-input-admin" placeholder="Unlisted YouTube URL (https://youtu.be/...)" required>
            <button type="submit" class="btn-admin btn-admin-primary">+ Add Video</button>
          </form>
          <table class="pms-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>YouTube ID</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${
                videos.length === 0
                  ? `<tr><td colspan="4" style="text-align:center; padding:14px; color:#64748b;">No training videos added yet. Paste any unlisted YouTube link above.</td></tr>`
                  : videos
                      .map(
                        (v) => `
                    <tr>
                      <td><strong>${esc(v.title)}</strong></td>
                      <td><span class="pms-badge" style="background:#e0e7ff; color:#1e40af;">${esc(v.category)}</span></td>
                      <td><a href="${esc(v.youtube_url)}" target="_blank" style="font-family:monospace; color:#2563eb;">${esc(v.youtube_id)}</a></td>
                      <td><button type="button" class="btn-admin btn-admin-outline" style="color:#dc2626; padding:3px 8px; font-size:0.72rem;" onclick="FinSyncPMS.deleteTrainingVideo('${esc(v.id)}')">Remove</button></td>
                    </tr>
                  `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>

        <div class="pms-table-wrap" style="margin-top:16px;">
          <div style="padding:12px 16px; border-bottom:1px solid #e2e8f0;">
            <h3 style="margin:0; font-size:0.98rem;">Persistent Recurrence Templates (${templates.length})</h3>
          </div>
          <table class="pms-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Recurring Service</th>
                <th>Frequency</th>
                <th>Persistent Assignee</th>
                <th>Next Auto-Run</th>
              </tr>
            </thead>
            <tbody>
              ${
                templates.length === 0
                  ? `<tr><td colspan="5" style="text-align:center; padding:16px; color:#64748b;">No recurring templates registered yet.</td></tr>`
                  : templates
                      .map(
                        (r) => `
                    <tr>
                      <td><strong>${esc(r.client_name)}</strong></td>
                      <td>${esc(r.task_name)}</td>
                      <td style="text-transform:capitalize; font-weight:700; color:#4338ca;">${esc(r.frequency)}</td>
                      <td><strong>${esc(r.assignee_name)}</strong></td>
                      <td style="font-family:monospace;">${esc(r.next_run_date)}</td>
                    </tr>
                  `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      `;
    },

    async promptStaffPwd(empId, empName) {
      const pwd = window.prompt(`Enter new Supabase Auth password for ${empName} (min 8 characters):`);
      if (!pwd) return;
      if (pwd.trim().length < 8) return alert('Password must be at least 8 characters.');
      try {
        await this.api('save-staff-password', 'POST', { employeeId: empId, password: pwd.trim() });
        alert(`Supabase login password updated for ${empName}.`);
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async saveTrainingVideo(e) {
      e.preventDefault();
      try {
        await this.api('training-video-save', 'POST', {
          title: document.getElementById('tvTitle')?.value,
          category: document.getElementById('tvCategory')?.value,
          youtubeUrl: document.getElementById('tvUrl')?.value,
        });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async deleteTrainingVideo(id) {
      if (!window.confirm('Remove this training video?')) return;
      try {
        await this.api('training-video-delete', 'POST', { id });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async syncUpcomingAlerts() {
      try {
        const res = await this.api('sync-upcoming-due-alerts', 'POST', {});
        alert(`Synced upcoming due alerts (${res.created || 0} new notifications created for Staff & Admin).`);
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    renderHrPanel() {
      const root = document.getElementById('pmsHrRoot');
      if (!root || !this.state) return;
      const monthKey = this.hrMonth || new Date().toISOString().slice(0, 7);
      const employees = (this.state.employees || []).filter((e) => e.is_active);
      const tasks = this.state.clientTasks || [];
      const logsByTask = this.state.logsByTaskId || {};
      const allLogs = Object.values(logsByTask).flat();
      const attendance = this.state.attendanceLogs || [];
      const reviews = this.state.monthlyReviews || [];

      const rows = employees.map((emp) => {
        const empMonthLogs = allLogs.filter((l) => l.user_id === emp.id && String(l.created_at || '').startsWith(monthKey));
        const taskMinutes = empMonthLogs.reduce((s, l) => s + Number(l.time_spent_minutes || 0), 0);
        const empMonthAtt = attendance.filter((a) => a.employee_id === emp.id && String(a.work_date || '').startsWith(monthKey));
        const attDays = new Set(empMonthAtt.map((a) => a.work_date)).size;
        const bankAuditDays = empMonthAtt.filter((a) => a.attendance_type === 'BANK_AUDIT').length;
        const otMins = empMonthAtt.reduce((s, a) => s + Number(a.overtime_minutes || 0), 0);
        const otHours = Number((otMins / 60).toFixed(2));
        const totalHours = Number(((taskMinutes + otMins) / 60).toFixed(2));

        const completedTasks = tasks.filter(
          (t) => t.assignee_id === emp.id && t.status === 'Completed' && String(t.completed_at || t.updated_at || '').startsWith(monthKey)
        );
        const avgCompletionMins = completedTasks.length
          ? Math.round(completedTasks.reduce((s, t) => s + Number(t.time_spent_minutes || 0), 0) / completedTasks.length)
          : 0;

        const saved = reviews.find((r) => r.employee_id === emp.id && r.month_key === monthKey) || {};
        const stars = Number(saved.rating_stars || 0);
        const baseSalary = Number(saved.base_salary ?? emp.base_salary ?? 0);
        const otRate = Number(emp.overtime_rate_per_hour || 0);
        const overtimePay = Number(saved.overtime_pay ?? Math.round(otHours * otRate));
        const incentive = Number(saved.incentive_amount ?? 0);
        const deductions = Number(saved.deductions ?? 0);
        const netSalary = Math.max(0, baseSalary + overtimePay + incentive - deductions);

        return {
          emp,
          totalHours,
          otHours,
          attDays,
          bankAuditDays,
          completedCount: completedTasks.length,
          avgCompletionMins,
          saved,
          stars,
          baseSalary,
          otRate,
          overtimePay,
          incentive,
          deductions,
          netSalary,
        };
      });

      const totalPayroll = rows.reduce((s, r) => s + r.netSalary, 0);
      const totalTeamHours = rows.reduce((s, r) => s + r.totalHours, 0).toFixed(1);
      const totalTeamOt = rows.reduce((s, r) => s + r.otHours, 0).toFixed(1);
      const totalBankAudits = rows.reduce((s, r) => s + r.bankAuditDays, 0);
      const publishedCount = rows.filter((r) => r.saved.slip_status === 'PUBLISHED').length;

      const todayIso = new Date().toISOString().slice(0, 10);
      const punches = this.state.biometricPunches || [];
      const empNameMap = new Map(employees.map((e) => [e.id, e.name]));
      const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—');
      const onlineCount = employees.filter((e) => e.is_online).length;

      root.innerHTML = `
        <div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%); color:#fff; border-radius:16px; padding:20px 24px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; box-shadow:0 10px 25px rgba(15,23,42,0.12);">
          <div>
            <div style="font-size:0.72rem; letter-spacing:1.2px; text-transform:uppercase; color:#fbbf24; font-weight:700;">CA ADMIN PAYROLL, BIOMETRIC &amp; LIVE PRESENCE DESK</div>
            <h2 style="margin:4px 0 2px; font-size:1.3rem; color:#fff;">Live Attendance, Biometric Machine, 5-Star Rating &amp; Incentives</h2>
            <p style="margin:0; font-size:0.8rem; color:#cbd5e1;">Real-time Online/Login/Logout timestamps, Thumbprint &amp; RFID Card taps, Projects Done, Overtime &amp; Salary Slips.</p>
          </div>
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            <button type="button" class="btn-admin btn-admin-outline" style="background:#fff; color:#0f172a;" onclick="FinSyncPMS.ensureLoaded(true)">
              <i class="fa-solid fa-rotate"></i> Refresh Live
            </button>
            <div style="display:flex; gap:10px; align-items:center; background:rgba(255,255,255,0.08); padding:8px 14px; border-radius:12px; border:1px solid rgba(255,255,255,0.14);">
              <label style="font-size:0.8rem; font-weight:700; color:#e2e8f0;"><i class="fa-regular fa-calendar"></i> Month:</label>
              <input type="month" class="form-input-admin" style="width:auto; background:#fff; color:#0f172a; font-weight:700; border:none;" value="${esc(monthKey)}" onchange="FinSyncPMS.setHrMonth(this.value)">
            </div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:12px; margin-bottom:18px;">
          <div style="background:#fff; border:1px solid #e2e8f0; border-left:4px solid #10b981; border-radius:12px; padding:14px 16px;">
            <div style="font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase;">Staff Online Now</div>
            <div style="font-size:1.35rem; font-weight:800; color:#059669; margin-top:4px;">${onlineCount} / ${employees.length} <span style="font-size:0.82rem; color:#64748b;">logged in</span></div>
          </div>
          <div style="background:#fff; border:1px solid #e2e8f0; border-left:4px solid #059669; border-radius:12px; padding:14px 16px;">
            <div style="font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase;">Est. Monthly Payroll</div>
            <div style="font-size:1.35rem; font-weight:800; color:#0f172a; margin-top:4px;">₹ ${totalPayroll.toLocaleString('en-IN')}</div>
          </div>
          <div style="background:#fff; border:1px solid #e2e8f0; border-left:4px solid #2563eb; border-radius:12px; padding:14px 16px;">
            <div style="font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase;">Team Hours / Overtime</div>
            <div style="font-size:1.35rem; font-weight:800; color:#0f172a; margin-top:4px;">${totalTeamHours}h <span style="font-size:0.85rem; color:#2563eb;">(${totalTeamOt}h OT)</span></div>
          </div>
          <div style="background:#fff; border:1px solid #e2e8f0; border-left:4px solid #8b5cf6; border-radius:12px; padding:14px 16px;">
            <div style="font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase;">Bank Audit Check-Ins</div>
            <div style="font-size:1.35rem; font-weight:800; color:#0f172a; margin-top:4px;">${totalBankAudits} <span style="font-size:0.85rem; color:#64748b;">verified days</span></div>
          </div>
          <div style="background:#fff; border:1px solid #e2e8f0; border-left:4px solid #f59e0b; border-radius:12px; padding:14px 16px;">
            <div style="font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase;">Salary Slips Published</div>
            <div style="font-size:1.35rem; font-weight:800; color:#0f172a; margin-top:4px;">${publishedCount} / ${rows.length} <span style="font-size:0.85rem; color:#d97706;">staff</span></div>
          </div>
        </div>

        <!-- LIVE BIOMETRIC & PORTAL PRESENCE MONITOR -->
        <div class="pms-table-wrap" style="margin-bottom:18px; border:1px solid #cbd5e1;">
          <div style="padding:14px 16px; background:#f8fafc; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h3 style="margin:0; font-size:0.98rem; color:#0f172a;"><i class="fa-solid fa-fingerprint" style="color:#2563eb;"></i> Live Staff Presence, Biometric Machine (Thumb / Card) &amp; Projects Done</h3>
              <p style="margin:2px 0 0; font-size:0.74rem; color:#64748b;">Every thumbprint/RFID tap &amp; portal login/logout is logged with exact timestamps. Map each employee's Biometric Machine ID below.</p>
            </div>
          </div>
          <table class="pms-table">
            <thead>
              <tr>
                <th>Employee &amp; Live Status</th>
                <th>Login / Logout Timestamps</th>
                <th>Today's Work &amp; Mode</th>
                <th>Projects Done (Real-Time)</th>
                <th>Biometric Machine ID &amp; Quick Tap</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map((r) => {
                  const e = r.emp;
                  const id = esc(e.id);
                  const todayAtt = attendance.find((a) => a.employee_id === e.id && a.work_date === todayIso && a.attendance_type === 'OFFICE');
                  const todayPunches = punches.filter((p) => p.employee_id === e.id && p.work_date === todayIso);
                  const todayHours = todayAtt?.total_minutes ? `${(todayAtt.total_minutes / 60).toFixed(1)}h` : '0h';
                  const doneToday = tasks.filter((t) => t.assignee_id === e.id && t.status === 'Completed' && String(t.completed_at || '').startsWith(todayIso)).length;
                  const workMode = todayPunches[0]?.source || todayAtt?.notes || 'Not punched today';
                  return `
                    <tr>
                      <td>
                        <div style="display:flex; align-items:center; gap:8px;">
                          <span style="width:10px; height:10px; border-radius:50%; background:${e.is_online ? '#10b981' : '#94a3b8'}; display:inline-block;"></span>
                          <strong>${esc(e.name)}</strong>
                        </div>
                        <div style="margin-top:3px;">
                          ${
                            e.is_online
                              ? `<span class="pms-badge pms-badge-paid" style="font-size:0.68rem;">ONLINE / LOGGED IN</span>`
                              : `<span class="pms-badge" style="font-size:0.68rem; background:#f1f5f9; color:#64748b;">LOGGED OUT</span>`
                          }
                        </div>
                      </td>
                      <td style="font-size:0.76rem;">
                        <div><span style="color:#059669; font-weight:700;">Login:</span> ${esc(fmtTime(e.last_login_at))}</div>
                        <div><span style="color:#dc2626; font-weight:700;">Logout:</span> ${esc(fmtTime(e.last_logout_at))}</div>
                      </td>
                      <td style="font-size:0.76rem;">
                        <div>Today: <strong>${todayHours}</strong> • Month: <strong>${r.totalHours}h</strong></div>
                        <div style="color:#475569;">${esc(workMode)} (${todayPunches.length} taps)</div>
                      </td>
                      <td style="font-size:0.78rem;">
                        <div><strong>${doneToday}</strong> done today</div>
                        <div style="color:#64748b;"><strong>${r.completedCount}</strong> done in ${esc(monthKey)}</div>
                      </td>
                      <td>
                        <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;">
                          <input type="text" id="bio_id_${id}" class="form-input-admin" style="width:76px; padding:4px 6px; font-size:0.74rem;" value="${esc(e.biometric_user_id || '')}" placeholder="ID e.g. 101">
                          <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 7px; font-size:0.7rem;" onclick="FinSyncPMS.saveBiometricId('${id}')">Map</button>
                          <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 7px; font-size:0.7rem; color:#059669;" onclick="FinSyncPMS.triggerBioTap('${id}', 'IN')">Tap IN</button>
                          <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 7px; font-size:0.7rem; color:#dc2626;" onclick="FinSyncPMS.triggerBioTap('${id}', 'OUT')">Tap OUT</button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
          ${
            punches.length > 0
              ? `<div style="padding:10px 16px; background:#f8fafc; border-top:1px solid #e2e8f0; max-height:130px; overflow:auto;">
                  <div style="font-size:0.72rem; font-weight:800; color:#475569; margin-bottom:4px;">RECENT BIOMETRIC &amp; PORTAL PUNCH LOGS (EVERY TAP)</div>
                  ${punches
                    .slice(0, 12)
                    .map(
                      (p) => `<div style="font-size:0.74rem; color:#334155; padding:2px 0; border-bottom:1px dashed #e2e8f0;">
                        <strong>${esc(empNameMap.get(p.employee_id) || 'Staff')}</strong>
                        <span style="font-weight:700; color:${p.punch_direction === 'IN' ? '#059669' : '#dc2626'};">[${esc(p.punch_direction)}]</span>
                        via <em>${esc(p.source)}</em> • ${new Date(p.punched_at).toLocaleString('en-IN')}
                      </div>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(460px, 1fr)); gap:16px;">
          ${rows
            .map((r) => {
              const id = esc(r.emp.id);
              const initials = String(r.emp.name || 'S').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
              const isPublished = r.saved.slip_status === 'PUBLISHED';
              const starHtml = [1, 2, 3, 4, 5]
                .map(
                  (n) =>
                    `<button type="button" onclick="FinSyncPMS.setHrStar('${id}', ${n})" style="background:none; border:none; cursor:pointer; font-size:1.35rem; line-height:1; padding:0 2px; transition:transform .12s; color:${n <= r.stars ? '#f59e0b' : '#cbd5e1'};">★</button>`
                )
                .join('');
              return `
                <div style="background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:18px; box-shadow:0 6px 18px rgba(15,23,42,0.04); display:flex; flex-direction:column; gap:14px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; border-bottom:1px solid #f1f5f9; padding-bottom:12px;">
                    <div style="display:flex; align-items:center; gap:12px;">
                      <div style="width:44px; height:44px; border-radius:12px; background:linear-gradient(135deg,#0f172a,#334155); color:#fbbf24; font-weight:800; display:flex; align-items:center; justify-content:center; font-size:0.95rem;">${esc(initials)}</div>
                      <div>
                        <strong style="font-size:1.02rem; color:#0f172a;">${esc(r.emp.name)}</strong>
                        <div style="font-size:0.76rem; color:#64748b;">${esc(r.emp.designation || r.emp.role)}</div>
                      </div>
                    </div>
                    <span class="pms-badge ${isPublished ? 'pms-badge-paid' : ''}" style="padding:5px 10px; font-weight:700; ${isPublished ? '' : 'background:#f1f5f9; color:#475569;'}">
                      ${isPublished ? '✓ PUBLISHED' : 'DRAFT'}
                    </span>
                  </div>

                  <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px;">
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:8px 10px; text-align:center;">
                      <div style="font-size:0.68rem; color:#64748b; font-weight:700;">TOTAL HRS</div>
                      <strong style="font-size:0.95rem; color:#0f172a;">${r.totalHours}h</strong>
                    </div>
                    <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:10px; padding:8px 10px; text-align:center;">
                      <div style="font-size:0.68rem; color:#1d4ed8; font-weight:700;">OVERTIME</div>
                      <strong style="font-size:0.95rem; color:#1e40af;">${r.otHours}h</strong>
                    </div>
                    <div style="background:#f5f3ff; border:1px solid #ddd6fe; border-radius:10px; padding:8px 10px; text-align:center;">
                      <div style="font-size:0.68rem; color:#6d28d9; font-weight:700;">ATTENDANCE</div>
                      <strong style="font-size:0.95rem; color:#5b21b6;">${r.attDays}d <span style="font-size:0.7rem;">(${r.bankAuditDays} BA)</span></strong>
                    </div>
                    <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px; padding:8px 10px; text-align:center;">
                      <div style="font-size:0.68rem; color:#047857; font-weight:700;">TASKS DONE</div>
                      <strong style="font-size:0.95rem; color:#065f46;">${r.completedCount} <span style="font-size:0.7rem;">(${r.avgCompletionMins}m)</span></strong>
                    </div>
                  </div>

                  <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:12px; padding:10px 12px; display:flex; flex-direction:column; gap:8px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <span style="font-size:0.75rem; font-weight:700; color:#92400e;">CA 5-Star Performance Rating</span>
                      <div style="display:flex; align-items:center; gap:6px;">
                        <div id="hr_stars_wrap_${id}" data-stars="${r.stars}">${starHtml}</div>
                        <span id="hr_star_score_${id}" style="font-size:0.76rem; font-weight:800; color:#b45309; background:#fef3c7; padding:2px 7px; border-radius:999px;">${r.stars}/5</span>
                      </div>
                    </div>
                    <input type="text" id="hr_remark_${id}" class="form-input-admin" style="background:#fff; font-size:0.78rem; padding:6px 10px;" value="${esc(r.saved.rating_remark || '')}" placeholder="Write CA appreciation or improvement remark...">
                  </div>

                  <div style="display:grid; grid-template-columns:repeat(5, 1fr); gap:8px;">
                    <div>
                      <label style="display:block; font-size:0.68rem; font-weight:700; color:#64748b; margin-bottom:3px;">Base (₹)</label>
                      <input type="number" id="hr_cfg_base_${id}" class="form-input-admin" style="padding:6px 8px; font-size:0.8rem;" value="${r.baseSalary}" oninput="FinSyncPMS.recalcHrRow('${id}')">
                    </div>
                    <div>
                      <label style="display:block; font-size:0.68rem; font-weight:700; color:#64748b; margin-bottom:3px;">OT/hr (₹)</label>
                      <input type="number" id="hr_cfg_ot_${id}" class="form-input-admin" style="padding:6px 8px; font-size:0.8rem;" value="${r.otRate}">
                    </div>
                    <div>
                      <label style="display:block; font-size:0.68rem; font-weight:700; color:#64748b; margin-bottom:3px;">OT Pay (₹)</label>
                      <input type="number" id="hr_otpay_${id}" class="form-input-admin" style="padding:6px 8px; font-size:0.8rem;" value="${r.overtimePay}" oninput="FinSyncPMS.recalcHrRow('${id}')">
                    </div>
                    <div>
                      <label style="display:block; font-size:0.68rem; font-weight:700; color:#059669; margin-bottom:3px;">Incentive (₹)</label>
                      <input type="number" id="hr_inc_${id}" class="form-input-admin" style="padding:6px 8px; font-size:0.8rem;" value="${r.incentive}" oninput="FinSyncPMS.recalcHrRow('${id}')">
                    </div>
                    <div>
                      <label style="display:block; font-size:0.68rem; font-weight:700; color:#dc2626; margin-bottom:3px;">Deduct (₹)</label>
                      <input type="number" id="hr_ded_${id}" class="form-input-admin" style="padding:6px 8px; font-size:0.8rem;" value="${r.deductions}" oninput="FinSyncPMS.recalcHrRow('${id}')">
                    </div>
                  </div>

                  <input type="hidden" id="hr_meta_${id}" value='${JSON.stringify({
                    totalHours: r.totalHours,
                    otHours: r.otHours,
                    attDays: r.attDays,
                    bankAuditDays: r.bankAuditDays,
                    completedCount: r.completedCount,
                    avgCompletionMins: r.avgCompletionMins,
                  })}'>

                  <div style="background:#f8fafc; border-radius:12px; padding:10px 14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div>
                      <span style="font-size:0.72rem; color:#64748b; font-weight:700; text-transform:uppercase;">Net Payable</span>
                      <div id="hr_net_${id}" style="font-size:1.18rem; font-weight:800; color:#059669;">₹ ${r.netSalary.toLocaleString('en-IN')}</div>
                    </div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      <button type="button" class="btn-admin btn-admin-outline" style="padding:6px 10px; font-size:0.75rem;" onclick="FinSyncPMS.saveHrConfig('${id}')">Save Rate</button>
                      <button type="button" class="btn-admin btn-admin-outline" style="padding:6px 10px; font-size:0.75rem;" onclick="FinSyncPMS.saveHrPayroll('${id}', 'DRAFT')">Save Draft</button>
                      <button type="button" class="btn-admin btn-admin-primary" style="padding:6px 12px; font-size:0.75rem; background:#059669;" onclick="FinSyncPMS.saveHrPayroll('${id}', 'PUBLISHED')"><i class="fa-solid fa-paper-plane"></i> Publish Slip</button>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    },

    setHrMonth(monthKey) {
      this.hrMonth = monthKey;
      this.renderHrPanel();
    },

    async saveBiometricId(empId) {
      try {
        const bioId = document.getElementById(`bio_id_${empId}`)?.value?.trim() || '';
        await this.api('biometric-map-employee', 'POST', { employeeId: empId, biometricUserId: bioId });
        alert('Biometric Machine ID saved!');
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async triggerBioTap(empId, direction) {
      try {
        await this.api('biometric-punch', 'POST', {
          employeeId: empId,
          direction,
          source: 'BIOMETRIC_THUMB',
          deviceName: 'Admin Manual / Biometric Tap',
        });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    setHrStar(empId, stars) {
      const wrap = document.getElementById(`hr_stars_wrap_${empId}`);
      if (!wrap) return;
      wrap.setAttribute('data-stars', String(stars));
      [...wrap.querySelectorAll('button')].forEach((btn, idx) => {
        btn.style.color = idx + 1 <= stars ? '#f59e0b' : '#cbd5e1';
      });
      const scoreEl = document.getElementById(`hr_star_score_${empId}`);
      if (scoreEl) scoreEl.textContent = `${stars}/5`;
    },

    recalcHrRow(empId) {
      const base = Number(document.getElementById(`hr_cfg_base_${empId}`)?.value || 0);
      const ot = Number(document.getElementById(`hr_otpay_${empId}`)?.value || 0);
      const inc = Number(document.getElementById(`hr_inc_${empId}`)?.value || 0);
      const ded = Number(document.getElementById(`hr_ded_${empId}`)?.value || 0);
      const net = Math.max(0, base + ot + inc - ded);
      const el = document.getElementById(`hr_net_${empId}`);
      if (el) el.textContent = `₹ ${net.toLocaleString('en-IN')}`;
    },

    async saveHrConfig(empId) {
      try {
        await this.api('hr-save-employee-config', 'POST', {
          employeeId: empId,
          baseSalary: Number(document.getElementById(`hr_cfg_base_${empId}`)?.value || 0),
          overtimeRatePerHour: Number(document.getElementById(`hr_cfg_ot_${empId}`)?.value || 0),
        });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async saveHrPayroll(empId, slipStatus) {
      try {
        const monthKey = this.hrMonth || new Date().toISOString().slice(0, 7);
        const stars = Number(document.getElementById(`hr_stars_wrap_${empId}`)?.getAttribute('data-stars') || 0);
        const meta = JSON.parse(document.getElementById(`hr_meta_${empId}`)?.value || '{}');
        await this.api('hr-save-monthly-review', 'POST', {
          employeeId: empId,
          monthKey,
          ratingStars: stars,
          ratingRemark: document.getElementById(`hr_remark_${empId}`)?.value || '',
          totalHours: meta.totalHours || 0,
          overtimeHours: meta.otHours || 0,
          attendanceDays: meta.attDays || 0,
          bankAuditDays: meta.bankAuditDays || 0,
          tasksCompleted: meta.completedCount || 0,
          avgCompletionMinutes: meta.avgCompletionMins || 0,
          baseSalary: Number(document.getElementById(`hr_cfg_base_${empId}`)?.value || 0),
          overtimePay: Number(document.getElementById(`hr_otpay_${empId}`)?.value || 0),
          incentiveAmount: Number(document.getElementById(`hr_inc_${empId}`)?.value || 0),
          deductions: Number(document.getElementById(`hr_ded_${empId}`)?.value || 0),
          slipStatus,
        });
        alert(slipStatus === 'PUBLISHED' ? 'Salary Slip published to Employee Portal!' : 'Monthly HR draft saved!');
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    openDisableStaffModal(empId) {
      const exited = (this.state?.employees || []).find((e) => e.id === empId);
      const replacements = (this.state?.employees || []).filter((e) => e.is_active && e.id !== empId);
      const overlay = document.getElementById('pmsOverlayRoot');
      if (!exited || !overlay) return;
      overlay.innerHTML = `
        <div class="admin-modal-overlay active" style="z-index:12000;">
          <div class="admin-modal" style="max-width:460px; width:95%;">
            <div class="modal-header">
              <div>
                <h3 style="margin:0;">Disable &amp; Reassign Staff</h3>
                <small style="color:#64748b;">Exited: ${esc(exited.name)}</small>
              </div>
              <button type="button" class="modal-close-btn" onclick="FinSyncPMS.closeOverlay()">&times;</button>
            </div>
            <form onsubmit="FinSyncPMS.confirmDisableStaff(event, '${esc(exited.id)}')">
              <div class="form-group-admin">
                <label class="form-label-admin">Transfer Active Tasks &amp; Recurring Templates To</label>
                <select id="pmsReplaceEmpId" class="form-input-admin" required>
                  ${replacements.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group-admin">
                <label class="form-label-admin">Exit Date</label>
                <input type="date" id="pmsExitDate" class="form-input-admin" value="${new Date().toISOString().slice(0, 10)}" required>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.closeOverlay()">Cancel</button>
                <button type="submit" class="btn-admin" style="background:#dc2626; color:#fff;">Confirm Disable &amp; Transfer</button>
              </div>
            </form>
          </div>
        </div>
      `;
    },

    async confirmDisableStaff(e, exitedEmployeeId) {
      e.preventDefault();
      try {
        await this.api('disable-employee', 'POST', {
          exitedEmployeeId,
          replacementEmployeeId: document.getElementById('pmsReplaceEmpId')?.value,
          exitDate: document.getElementById('pmsExitDate')?.value,
        });
        this.closeOverlay();
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    // ================= 6. 13 ODS WORKFLOW PLAYBOOKS + LOCAL VAULT & WA BOT =================
    renderVault() {
      const root = document.getElementById('pmsVaultRoot');
      if (!root || !this.state) return;
      const sheets = this.state.odsWorkflows || [];
      const clients = this.state.clients || [];
      const selectedClient = clients.find((c) => c.id === this.vault.selectedClientId) || clients[0];
      const selectedSheet = sheets.find((s) => s.id === this.vault.selectedSheetId) || sheets[0];
      const waDraft = this.vault.waEdited
        ? this.vault.waDraft
        : this.buildWaChecklistDraft({
            clientName: selectedClient?.name || 'Valued Client',
            taskName: selectedSheet?.title || 'Compliance Return Filing',
            sheet: selectedSheet,
            clientType: this.vault.clientType,
          });

      root.innerHTML = `
        <div class="pms-toolbar">
          <div>
            <h2 style="margin:0; font-size:1.18rem;">13 ODS Workflow Playbooks, FY Local Vault &amp; WA Bot</h2>
            <p style="margin:3px 0 0; font-size:0.78rem; color:#64748b;">
              1,200 rows imported from Work_Flow_Process_and_Questions_updated_on_20_10_2021.ods • Office PC Electron Loopback :49752
            </p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <a href="../portal/upload.html" target="_blank" class="btn-admin btn-admin-outline" style="text-decoration:none;">Client Upload Desk</a>
            <a href="../portal/documents.html" target="_blank" class="btn-admin btn-admin-outline" style="text-decoration:none; border-color:#059669; color:#059669;">Client Final Docs Portal</a>
            <a href="${FORM_LINKS.basic}" target="_blank" class="btn-admin btn-admin-outline" style="text-decoration:none;">Basic Details MS Form</a>
            <a href="${FORM_LINKS.itr}" target="_blank" class="btn-admin btn-admin-outline" style="text-decoration:none;">ITR Checklist MS Form</a>
          </div>
        </div>

        <div class="admin-card" style="margin-bottom:16px; border-left:4px solid #059669;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <div>
              <h3 style="margin:0; font-size:0.98rem;">Publish Client Final_Shareable Document (${(this.state.clientDocuments || []).length})</h3>
              <p style="margin:2px 0 0; font-size:0.75rem; color:#64748b;">Clients can download published ITR-V, Balance Sheet, Audit Report &amp; GST Ack via OTP at <code>/portal/documents.html</code>.</p>
            </div>
          </div>
          <form onsubmit="FinSyncPMS.publishClientDoc(event)" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:8px; align-items:end;">
            <div>
              <label class="form-label-admin">Client *</label>
              <select id="cdClientId" class="form-input-admin" required>
                ${clients.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label-admin">FY</label>
              <input type="text" id="cdFy" class="form-input-admin" value="2025-26" required>
            </div>
            <div>
              <label class="form-label-admin">Category</label>
              <select id="cdCat" class="form-input-admin">
                <option value="ITR">ITR</option>
                <option value="Audit">Audit</option>
                <option value="GST">GST</option>
                <option value="ROC">ROC</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label class="form-label-admin">Document Title *</label>
              <input type="text" id="cdTitle" class="form-input-admin" placeholder="e.g. ITR-V FY 2025-26" required>
            </div>
            <div>
              <label class="form-label-admin">Upload PDF or Paste Link</label>
              <input type="file" id="cdFile" class="form-input-admin" style="padding:6px;">
            </div>
            <div>
              <label class="form-label-admin">Or External Share Link</label>
              <input type="url" id="cdUrl" class="form-input-admin" placeholder="https://1drv.ms/... (optional)">
            </div>
            <button type="submit" class="btn-admin btn-admin-primary" style="background:#059669;">Publish to Client Portal</button>
          </form>
          ${
            (this.state.clientDocuments || []).length > 0
              ? `<div style="margin-top:12px; max-height:190px; overflow:auto; border-top:1px solid #e2e8f0; padding-top:8px;">
                  ${(this.state.clientDocuments || [])
                    .slice(0, 12)
                    .map(
                      (d) => `<div style="display:flex; justify-content:space-between; align-items:center; padding:5px 0; border-bottom:1px dashed #e2e8f0; font-size:0.78rem;">
                        <span><strong>${esc(d.client_name)}</strong> • ${esc(d.title)} <span style="color:#64748b;">(FY ${esc(d.fy_code)} • ${esc(d.category)})</span></span>
                        <button type="button" class="btn-admin btn-admin-outline" style="color:#dc2626; padding:2px 7px; font-size:0.7rem;" onclick="FinSyncPMS.deleteClientDoc('${esc(d.id)}')">Delete</button>
                      </div>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(360px, 1fr)); gap:16px;">
          <div class="admin-card">
            <h3 style="margin:0 0 8px; font-size:0.98rem;">FY Local HDD Vault Hook (127.0.0.1:49752)</h3>
            <p style="font-size:0.76rem; color:#64748b; margin-bottom:12px;">
              Saves working &amp; final documents straight into office HDD: storage/clients/&lt;Client&gt;/FY_&lt;FY&gt;/&lt;01..05&gt;/&lt;Working|Final_Shareable&gt;
            </p>
            <form onsubmit="FinSyncPMS.saveToVault(event)" style="display:flex; flex-direction:column; gap:10px;">
              <input type="text" id="pmsVaultClient" class="form-input-admin" value="${esc(this.vault.clientName)}" placeholder="Client Folder Name">
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <select id="pmsVaultCat" class="form-input-admin">
                  <option value="kyc">01_KYC_and_Certificates</option>
                  <option value="financials">02_Financial_Statements</option>
                  <option value="gst" selected>03_Tax_Computations_and_Returns</option>
                  <option value="notices">04_Notices_and_Assessments</option>
                  <option value="workpapers">05_CA_Employee_Work_Papers</option>
                </select>
                <select id="pmsVaultVis" class="form-input-admin">
                  <option value="working">Working</option>
                  <option value="final" selected>Final_Shareable</option>
                </select>
              </div>
              <input type="text" id="pmsVaultFile" class="form-input-admin" value="${esc(this.vault.fileName)}">
              <button type="submit" class="btn-admin btn-admin-primary">Save to Office PC Local Vault</button>
            </form>
            ${this.vault.statusMsg ? `<div style="margin-top:10px; font-size:0.78rem; color:#059669; font-weight:700;">${esc(this.vault.statusMsg)}</div>` : ''}
          </div>

          <div class="admin-card">
            <h3 style="margin:0 0 8px; font-size:0.98rem;">Single-Host WhatsApp Web QR Composer</h3>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
              <select class="form-input-admin" onchange="FinSyncPMS.setVaultWaField('selectedClientId', this.value)">
                ${clients.map((c) => `<option value="${esc(c.id)}" ${c.id === selectedClient?.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.phone || 'No Phone')})</option>`).join('')}
              </select>
              <select class="form-input-admin" onchange="FinSyncPMS.setVaultWaField('selectedSheetId', this.value)">
                ${sheets.map((s) => `<option value="${esc(s.id)}" ${s.id === selectedSheet?.id ? 'selected' : ''}>${esc(s.sheet_name)}</option>`).join('')}
              </select>
            </div>
            <div style="display:flex; gap:6px; margin-bottom:8px;">
              <button type="button" class="pms-tab-pill ${this.vault.clientType === 'regular' ? 'active' : ''}" onclick="FinSyncPMS.setVaultWaField('clientType', 'regular')">Regular Client</button>
              <button type="button" class="pms-tab-pill ${this.vault.clientType === 'new' ? 'active' : ''}" onclick="FinSyncPMS.setVaultWaField('clientType', 'new')">New Client (+KYC Form)</button>
            </div>
            <textarea id="pmsVaultWaBox" rows="6" class="form-input-admin" style="font-family:monospace; font-size:0.74rem; background:#0f172a; color:#6ee7b7;"
              oninput="FinSyncPMS.vault.waDraft=this.value; FinSyncPMS.vault.waEdited=true;">${esc(waDraft)}</textarea>
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
              <button type="button" class="btn-admin btn-admin-outline" onclick="FinSyncPMS.copyText(document.getElementById('pmsVaultWaBox').value)">Copy</button>
              <button type="button" class="btn-admin" style="background:#059669; color:#fff;" onclick="FinSyncPMS.queueVaultWa()">
                <i class="fa-solid fa-robot"></i> Queue via Single-Host Bot
              </button>
              <button type="button" class="btn-admin" style="background:#16a34a; color:#fff;" onclick="FinSyncPMS.openVaultWaDirect()">
                <i class="fa-brands fa-whatsapp"></i> Open WhatsApp
              </button>
            </div>
          </div>
        </div>

        <div class="admin-card">
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px;">
            <div>
              <h3 style="margin:0; font-size:1rem;"><i class="fa-solid fa-magnifying-glass" style="color:#2563eb;"></i> Smart Playbook Search &amp; Personalized WhatsApp</h3>
              <p style="margin:2px 0 0; font-size:0.75rem; color:#64748b;">
                Koi bhi kaam search karo (e.g. GSTR 1, GSTR 3B, 26Q, PTRC, 3CD) — turant uske steps dikhenge aur ek click mein client ke liye personalized WhatsApp draft banega.
              </p>
            </div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
            <input type="text" id="pmsVaultOdsSearchInput" class="form-input-admin" style="flex:1; min-width:240px;"
              placeholder="Search e.g. GSTR 1, GSTR 3B, TDS 26Q, PTRC, Audit, Winman, KYC..."
              value="${esc(this.vault.odsSearchQuery)}"
              oninput="FinSyncPMS.onVaultOdsSearchInput(this.value)">
            ${['GSTR 1', 'GSTR 3B', 'TDS 26Q', 'PTRC', '3CD Audit', 'New Client'].map((chip) => `<button type="button" class="btn-admin btn-admin-outline" style="padding:5px 10px; font-size:0.73rem;" onclick="FinSyncPMS.setVaultSearchChip('${chip}')">${chip}</button>`).join('')}
          </div>
          <div id="pmsVaultOdsSearchResults">
            ${this.renderOdsSearchResultsHtml(this.vault.odsSearchQuery)}
          </div>
        </div>

        <div class="admin-card">
          <h3 style="margin:0 0 10px; font-size:1rem;">Master ODS Workflow Checklists (All 13 Sheets)</h3>
          <div class="pms-ods-grid">
            ${sheets
              .map(
                (s) => `
              <div class="pms-box" style="display:flex; flex-direction:column; justify-content:space-between; gap:8px;">
                <div>
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span class="pms-badge pms-badge-dept">Sheet ${s.sheet_index + 1}</span>
                    <span class="pms-badge">${s.raw_row_count} rows</span>
                  </div>
                  <h4 style="margin:6px 0 2px; font-size:0.9rem;">${esc(s.sheet_name)}</h4>
                  <p style="margin:0; font-size:0.75rem; color:#64748b;">${esc(s.title)}</p>
                  <div style="margin-top:6px; font-size:0.74rem; font-weight:600; color:#334155;">
                    ${(s.client_documents_required || []).length} client docs • ${(s.closing_deliverables || []).length} deliverables
                  </div>
                </div>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="btn-admin btn-admin-outline" style="flex:1; font-size:0.74rem;" onclick="FinSyncPMS.setVaultWaField('selectedSheetId', '${esc(s.id)}')">
                    Load WA
                  </button>
                  <button type="button" class="btn-admin btn-admin-primary" style="flex:1; font-size:0.74rem;" onclick="FinSyncPMS.openPlaybookModal('${esc(s.id)}')">
                    Inspect Playbook
                  </button>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    },

    setVaultWaField(key, val) {
      this.vault[key] = val;
      this.vault.waEdited = false;
      this.renderVault();
    },

    onVaultOdsSearchInput(val) {
      this.vault.odsSearchQuery = val;
      clearTimeout(this._vaultSearchTimer);
      this._vaultSearchTimer = setTimeout(() => {
        const box = document.getElementById('pmsVaultOdsSearchResults');
        if (box) box.innerHTML = this.renderOdsSearchResultsHtml(val);
      }, 180);
    },

    setVaultSearchChip(term) {
      this.vault.odsSearchQuery = term;
      const inp = document.getElementById('pmsVaultOdsSearchInput');
      if (inp) inp.value = term;
      this.onVaultOdsSearchInput(term);
    },

    loadSearchSectionToWa(sheetId, sectionIndex) {
      const sheet = this.getOdsSheet(sheetId, null);
      if (!sheet) return;
      const sec = (sheet.sections || [])[sectionIndex];
      const clients = this.state?.clients || [];
      const selectedClient = clients.find((c) => c.id === this.vault.selectedClientId) || clients[0];
      const secTitle = sec?.title || sec?.heading || sheet.title;
      const items = (sec?.items || []).map((it) => (typeof it === 'string' ? it : it?.text || '')).filter(Boolean);
      const draft = this.buildWaChecklistDraft({
        clientName: selectedClient?.name || 'Valued Client',
        taskName: secTitle,
        sheet,
        clientType: this.vault.clientType,
        customItems: items.length ? items : undefined,
      });
      this.vault.selectedSheetId = sheet.id;
      this.vault.waDraft = draft;
      this.vault.waEdited = true;
      this.renderVault();
      document.getElementById('pmsVaultWaBox')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },

    openVaultWaDirect() {
      const clients = this.state?.clients || [];
      const selectedClient = clients.find((c) => c.id === this.vault.selectedClientId) || clients[0];
      const msg = document.getElementById('pmsVaultWaBox')?.value || '';
      const rawPhone = selectedClient?.phone || prompt(`Enter WhatsApp number for ${selectedClient?.name || 'Client'}:`, '');
      if (!rawPhone || !msg) return;
      let digits = String(rawPhone).replace(/\D/g, '');
      if (digits.length === 10) digits = `91${digits}`;
      window.open(`https://wa.me/${digits}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    },

    onDrawerOdsSearchInput(val) {
      this.drawer.odsSearchQuery = val;
      clearTimeout(this._drawerSearchTimer);
      this._drawerSearchTimer = setTimeout(() => {
        const box = document.getElementById('pmsDrawerOdsSearchResults');
        if (box) box.innerHTML = val.trim() ? this.renderDrawerSearchResultsHtml(val, this.drawer.taskId) : '';
      }, 180);
    },

    renderDrawerSearchResultsHtml(query, taskId) {
      const hits = this.searchOdsPlaybooks(query);
      if (hits.length === 0) {
        return `<div class="pms-box" style="color:#b91c1c; font-size:0.78rem;">"${esc(query)}" ke liye koi playbook step nahi mila.</div>`;
      }
      return hits
        .slice(0, 12)
        .map(
          (h) => `
          <div class="pms-box" style="border-color:#bfdbfe; background:#eff6ff;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <div>
                <span class="pms-badge pms-badge-dept">Sheet ${h.sheet.sheet_index + 1}: ${esc(h.sheet.sheet_name)}</span>
                <strong style="margin-left:6px; font-size:0.84rem; color:#0f172a;">${esc(h.sectionTitle)}</strong>
              </div>
              <button type="button" class="btn-admin" style="background:#059669; color:#fff; padding:4px 10px; font-size:0.72rem;"
                onclick="FinSyncPMS.useSearchSectionInDrawerWa('${esc(h.sheet.id)}', ${h.sectionIndex}, '${esc(taskId)}')">
                <i class="fa-brands fa-whatsapp"></i> Use in WA Reminder
              </button>
            </div>
            <ul style="margin:8px 0 0; padding-left:18px; font-size:0.76rem; color:#1e293b; display:flex; flex-direction:column; gap:3px;">
              ${h.items.slice(0, 8).map((txt) => `<li>${esc(txt)}</li>`).join('')}
            </ul>
          </div>
        `
        )
        .join('');
    },

    useSearchSectionInDrawerWa(sheetId, sectionIndex, taskId) {
      const task = (this.state?.clientTasks || []).find((t) => t.id === taskId);
      const sheet = this.getOdsSheet(sheetId, task);
      if (!task || !sheet) return;
      const sec = (sheet.sections || [])[sectionIndex];
      const items = (sec?.items || []).map((it) => (typeof it === 'string' ? it : it?.text || '')).filter(Boolean);
      this.drawer.odsSheetId = sheet.id;
      this.drawer.customWaDraft = this.buildWaChecklistDraft({
        clientName: task.client_name,
        taskName: sec?.title || sec?.heading || task.task_name,
        sheet,
        clientType: this.drawer.clientType,
        customItems: items.length ? items : undefined,
        dueDate: task.due_date,
        periodLabel: task.period_label,
      });
      this.drawer.waEdited = true;
      this.drawer.activeTab = 'sop';
      this.renderDrawerOverlay();
    },

    openPlaybookModal(sheetId) {
      const sheet = this.getOdsSheet(sheetId, null);
      const overlay = document.getElementById('pmsOverlayRoot');
      if (!sheet || !overlay) return;
      overlay.innerHTML = `
        <div class="pms-drawer-backdrop" onclick="if(event.target===this) FinSyncPMS.closeOverlay()">
          <aside class="pms-drawer-panel">
            <div class="pms-drawer-header">
              <div>
                <div style="font-size:0.72rem; color:#38bdf8; font-weight:700;">ODS SHEET ${sheet.sheet_index + 1} • ${sheet.raw_row_count} ROWS</div>
                <h3 style="margin:2px 0;">${esc(sheet.sheet_name)}</h3>
                <div style="font-size:0.75rem; color:#cbd5e1;">${esc(sheet.title)}</div>
              </div>
              <button type="button" onclick="FinSyncPMS.closeOverlay()" style="background:none; border:none; color:#fff; font-size:1.4rem; cursor:pointer;">&times;</button>
            </div>
            <div class="pms-drawer-body">
              ${(sheet.sections || [])
                .map(
                  (sec) => {
                    const secTitle = sec.title || sec.heading || 'Playbook Items';
                    const secItems = sec.items || [];
                    return `
                  <div class="pms-box">
                    <h4 style="margin:0 0 8px; font-size:0.86rem; color:#0f172a;">${esc(secTitle)} (${secItems.length})</h4>
                    <ul style="margin:0; padding-left:18px; font-size:0.78rem; color:#334155; display:flex; flex-direction:column; gap:4px;">
                      ${
                        secItems.length
                          ? secItems
                              .map((item) => {
                                const text = typeof item === 'string' ? item : item?.text || '';
                                const indent = typeof item === 'object' && item?.level > 2 ? (item.level - 2) * 16 : 0;
                                return `<li style="margin-left:${indent}px; line-height:1.45;">${esc(text)}</li>`;
                              })
                              .join('')
                          : `<li style="list-style:none; color:#94a3b8; margin-left:-18px;">Checklist header / milestone</li>`
                      }
                    </ul>
                  </div>
                `;
                  }
                )
                .join('')}
            </div>
          </aside>
        </div>
      `;
    },

    async saveToVault(e) {
      e.preventDefault();
      const clientName = document.getElementById('pmsVaultClient')?.value || 'Client';
      const category = document.getElementById('pmsVaultCat')?.value || 'gst';
      const visibility = document.getElementById('pmsVaultVis')?.value || 'final';
      const fileName = document.getElementById('pmsVaultFile')?.value || 'record.txt';
      const catMap = {
        kyc: '01_KYC_and_Certificates',
        financials: '02_Financial_Statements',
        gst: '03_Tax_Computations_and_Returns',
        notices: '04_Notices_and_Assessments',
        workpapers: '05_CA_Employee_Work_Papers',
      };
      const visFolder = visibility === 'working' ? 'Working' : 'Final_Shareable';
      const text = `CA Kiran K. Shinde & Co. FY Vault Record\nClient: ${clientName}\nCategory: ${catMap[category] || category}\nVisibility: ${visFolder}\nSaved: ${new Date().toISOString()}\n`;
      const dataBase64 = btoa(unescape(encodeURIComponent(text)));

      try {
        const res = await fetch('http://127.0.0.1:49752/vault/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientName,
            categoryFolder: catMap[category] || '03_Tax_Computations_and_Returns',
            visibilityFolder: visFolder,
            fileName,
            dataBase64,
          }),
        });
        const out = await res.json();
        if (out.ok) {
          this.vault.statusMsg = `Saved to Office PC HDD Vault: ${out.savedPath}`;
          this.renderVault();
          return;
        }
      } catch {
        // Fallback: download cleanly if accessed outside office Electron PC
      }

      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      a.click();
      this.vault.statusMsg = 'Office PC Electron Vault bridge (:49752) not reachable from this browser — downloaded file locally.';
      this.renderVault();
    },

    async queueVaultWa() {
      const clients = this.state?.clients || [];
      const selectedClient = clients.find((c) => c.id === this.vault.selectedClientId) || clients[0];
      const msg = document.getElementById('pmsVaultWaBox')?.value || '';
      const phone = selectedClient?.phone || prompt(`Enter WhatsApp number for ${selectedClient?.name || 'Client'}:`, '');
      if (!phone || !msg) return;
      try {
        const res = await this.api('whatsapp', 'POST', {
          phone,
          clientName: selectedClient?.name || 'Client',
          taskName: this.vault.selectedSheetId,
          sheetId: this.vault.selectedSheetId,
          message: msg,
        });
        alert(res.hostNote || 'Queued for Office WA Bot!');
      } catch (err) {
        alert(err.message);
      }
    },

    // ================= 7. NOTIFICATIONS DRAWER (DATE-WISE SORTED + CHIME) =================
    openNotificationsDrawer() {
      const overlay = document.getElementById('pmsOverlayRoot');
      if (!overlay) return;
      const all = this.getSortedNotifications();
      const filter = this.notif.filter || 'all';
      const list = all.filter((n) => {
        if (filter === 'unread') return !n.is_read;
        if (filter === 'new_client') return Boolean(n.is_new_client);
        if (filter === 'prior') return n.kind === 'prior_notice' || n.kind === 'task_due';
        return true;
      });
      const unreadCount = all.filter((n) => !n.is_read).length;

      overlay.innerHTML = `
        <div class="pms-drawer-backdrop" onclick="if(event.target===this) FinSyncPMS.closeOverlay()">
          <aside class="pms-drawer-panel">
            <div class="pms-drawer-header">
              <div>
                <div style="font-size:0.72rem; color:#fbbf24; font-weight:700; text-transform:uppercase;">Review Notifications &amp; Prior Notices</div>
                <h3 style="margin:2px 0; font-size:1.05rem;">Sorted Date-Wise (Upcoming / Earliest Date First)</h3>
                <div style="font-size:0.75rem; color:#cbd5e1;">${unreadCount} Unread • ${all.length} Total Alerts</div>
              </div>
              <button type="button" onclick="FinSyncPMS.closeOverlay()" style="background:none; border:none; color:#ffffff; font-size:1.4rem; cursor:pointer;">&times;</button>
            </div>
            <div class="pms-drawer-tabs" style="flex-wrap:wrap;">
              ${[
                ['all', 'All'],
                ['unread', `Unread (${unreadCount})`],
                ['new_client', 'New Clients'],
                ['prior', 'Prior Notices'],
              ]
                .map(
                  ([k, label]) =>
                    `<button type="button" class="pms-tab-pill ${filter === k ? 'active' : ''}" onclick="FinSyncPMS.notif.filter='${k}'; FinSyncPMS.openNotificationsDrawer();">${label}</button>`
                )
                .join('')}
              <div style="margin-left:auto; display:flex; gap:6px;">
                <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 9px; font-size:0.72rem;" onclick="FinSyncPMS.playNotifChime()">
                  <i class="fa-solid fa-bell"></i> Test Ting
                </button>
                <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 9px; font-size:0.72rem;" onclick="FinSyncPMS.markNotificationRead(null, true)">
                  Mark All Read
                </button>
              </div>
            </div>
            <div class="pms-drawer-body">
              <form onsubmit="FinSyncPMS.createPriorNotice(event)" class="pms-box pms-box-muted" style="display:flex; flex-direction:column; gap:8px;">
                <label class="form-label-admin" style="margin:0;">+ Add Prior Notice / Date Reminder (Auto-Sorted Date-Wise)</label>
                <div style="display:grid; grid-template-columns:1fr 145px auto; gap:8px;">
                  <input type="text" id="pmsNotifNewTitle" class="form-input-admin" required placeholder="e.g. GSTR-1 Due / Client Follow-up...">
                  <input type="date" id="pmsNotifNewDate" class="form-input-admin" required value="${new Date().toISOString().slice(0, 10)}">
                  <button type="submit" class="btn-admin btn-admin-primary" style="white-space:nowrap;">Add</button>
                </div>
              </form>

              ${
                list.length === 0
                  ? `<div class="pms-box" style="text-align:center; color:#64748b; padding:24px;">No notifications in this view.</div>`
                  : list
                      .map((n) => {
                        const dtLabel = n.event_date || '';
                        return `
                        <div class="pms-box" style="border-left:4px solid ${n.is_new_client ? '#059669' : n.kind === 'task_due' || n.kind === 'prior_notice' ? '#d97706' : '#2563eb'}; background:${n.is_read ? '#f8fafc' : '#ffffff'};">
                          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; flex-wrap:wrap;">
                            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                              <span class="pms-badge" style="background:#0f172a; color:#fff; font-family:monospace;">${esc(dtLabel)}</span>
                              ${n.is_new_client ? `<span class="pms-badge" style="background:#dcfce7; color:#166534;">NEW CLIENT</span>` : ''}
                              ${n.kind === 'prior_notice' || n.kind === 'task_due' ? `<span class="pms-badge" style="background:#fef3c7; color:#92400e;">PRIOR NOTICE</span>` : ''}
                              ${!n.is_read ? `<span class="pms-badge" style="background:#fee2e2; color:#b91c1c;">UNREAD</span>` : ''}
                            </div>
                            ${
                              !n.is_virtual && !n.is_read
                                ? `<button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:0.7rem;" onclick="FinSyncPMS.markNotificationRead('${esc(n.id)}', false)">Mark Read</button>`
                                : ''
                            }
                          </div>
                          <h4 style="margin:8px 0 4px; font-size:0.88rem; color:#0f172a;">${esc(n.title)}</h4>
                          <p style="margin:0; font-size:0.78rem; color:#475569; line-height:1.45;">${esc(n.message)}</p>
                          ${
                            n.metadata?.phone
                              ? `<div style="margin-top:6px; font-size:0.72rem; color:#64748b;">Phone: <strong>${esc(n.metadata.phone)}</strong>${n.metadata.email ? ` • Email: ${esc(n.metadata.email)}` : ''}</div>`
                              : ''
                          }
                          ${
                            Array.isArray(n.metadata?.uploadedFiles) && n.metadata.uploadedFiles.length > 0
                              ? `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;">
                                  ${n.metadata.uploadedFiles
                                    .map((uf) => {
                                      const href = uf.downloadUrl || uf.webUrl || '';
                                      return href
                                        ? `<a href="${esc(href)}" target="_blank" rel="noopener" class="btn-admin btn-admin-outline" style="padding:3px 9px; font-size:0.72rem; text-decoration:none; border-color:#93c5fd; color:#1d4ed8;">
                                            <i class="fa-solid fa-cloud-arrow-down"></i> ${esc(uf.name || 'Download File')}
                                          </a>`
                                        : `<span class="pms-badge">${esc(uf.name || 'File')}</span>`;
                                    })
                                    .join('')}
                                </div>`
                              : ''
                          }
                        </div>
                      `;
                      })
                      .join('')
              }
            </div>
          </aside>
        </div>
      `;
    },

    async markNotificationRead(notificationId, all) {
      const notifs = this.state?.notifications || [];
      const prevStates = notifs.map((n) => ({ id: n.id, is_read: n.is_read }));
      notifs.forEach((n) => {
        if (all || String(n.id) === String(notificationId)) n.is_read = true;
      });
      this.updateBadges();
      this.openNotificationsDrawer();
      try {
        await this.api('notification-read', 'POST', { notificationId, all });
      } catch (err) {
        const prevMap = new Map(prevStates.map((p) => [p.id, p.is_read]));
        notifs.forEach((n) => {
          if (prevMap.has(n.id)) n.is_read = prevMap.get(n.id);
        });
        this.updateBadges();
        this.openNotificationsDrawer();
        alert(`Could not update notification: ${err.message}`);
      }
    },

    async createPriorNotice(e) {
      e.preventDefault();
      const title = String(document.getElementById('pmsNotifNewTitle')?.value || '').trim();
      const eventDate = String(document.getElementById('pmsNotifNewDate')?.value || '').trim();
      if (!title || !eventDate) return;
      try {
        await this.api('notification-create', 'POST', { title, message: `Prior Notice scheduled for ${eventDate}`, eventDate, kind: 'prior_notice', priority: 1 });
        await this.ensureLoaded(true);
        this.openNotificationsDrawer();
      } catch (err) {
        alert(err.message);
      }
    },

    // ================= 8. BILLING & FIRM SETTINGS (UPI, BANK, GSTIN, LOGO) =================
    renderSettings() {
      const root = document.getElementById('pmsSettingsRoot');
      if (!root || !this.state) return;
      const entities = this.state.billingEntities || [];

      root.innerHTML = `
        <div class="pms-toolbar">
          <div>
            <h2 style="margin:0; font-size:1.18rem;">Billing &amp; Firm Settings (UPI, Bank Details, GSTIN, Logo)</h2>
            <p style="margin:3px 0 0; font-size:0.78rem; color:#64748b;">
              Yahan se teeno billing entities ke UPI ID, Bank Account, GSTIN, Prefix aur Bill Logo edit kar sakte ho.
            </p>
          </div>
          ${this.settingsStatusMsg ? `<span class="pms-badge" style="background:#dcfce7; color:#166534; padding:6px 12px;">${esc(this.settingsStatusMsg)}</span>` : ''}
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(360px, 1fr)); gap:16px;">
          ${entities
            .map((ent) => {
              const bd = ent.bank_details || {};
              return `
                <form class="admin-card" onsubmit="FinSyncPMS.saveBillingEntitySettings(event, '${esc(ent.id)}')" style="display:flex; flex-direction:column; gap:10px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; border-bottom:1px solid #e2e8f0; padding-bottom:8px;">
                    <div>
                      <strong style="font-size:0.95rem; color:#0f172a;">${esc(ent.name)}</strong>
                      <div style="font-size:0.72rem; color:#64748b;">ID: ${esc(ent.id)} ${ent.default ? '• Default Entity' : ''}</div>
                    </div>
                    ${
                      ent.logo_url
                        ? `<img id="pmsLogoPreview_${esc(ent.id)}" src="${esc(ent.logo_url)}" alt="Logo" style="height:38px; max-width:90px; object-fit:contain; border:1px solid #e2e8f0; border-radius:6px; padding:2px;">`
                        : `<img id="pmsLogoPreview_${esc(ent.id)}" src="" alt="" style="display:none; height:38px; max-width:90px; object-fit:contain; border:1px solid #e2e8f0; border-radius:6px; padding:2px;">`
                    }
                  </div>

                  <div>
                    <label class="form-label-admin">Firm / Entity Display Name</label>
                    <input type="text" id="set_name_${esc(ent.id)}" class="form-input-admin" value="${esc(ent.name)}" required>
                  </div>

                  <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                    <div>
                      <label class="form-label-admin">Invoice Prefix</label>
                      <input type="text" id="set_prefix_${esc(ent.id)}" class="form-input-admin" value="${esc(ent.prefix)}" required>
                    </div>
                    <div>
                      <label class="form-label-admin">State Code</label>
                      <input type="text" id="set_state_${esc(ent.id)}" class="form-input-admin" value="${esc(ent.state_code || '27')}" required>
                    </div>
                  </div>

                  <div style="display:grid; grid-template-columns:auto 1fr; gap:10px; align-items:center;">
                    <label style="font-size:0.78rem; font-weight:700; display:flex; align-items:center; gap:6px; cursor:pointer;">
                      <input type="checkbox" id="set_gst_${esc(ent.id)}" ${ent.gst_enabled ? 'checked' : ''}> GST Enabled
                    </label>
                    <input type="text" id="set_gstin_${esc(ent.id)}" class="form-input-admin" value="${esc(ent.gstin || '')}" placeholder="GSTIN (e.g. 27ABCDE1234F1Z5)">
                  </div>

                  <div>
                    <label class="form-label-admin">UPI ID (For Payment QR &amp; Links)</label>
                    <input type="text" id="set_upi_${esc(ent.id)}" class="form-input-admin" value="${esc(ent.upi_id || '')}" placeholder="e.g. 7506647791@hdfcbank">
                  </div>

                  <div style="border-top:1px dashed #e2e8f0; padding-top:8px;">
                    <label class="form-label-admin">Bank Details (Printed on Invoice)</label>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                      <input type="text" id="set_bank_name_${esc(ent.id)}" class="form-input-admin" value="${esc(bd.bank_name || '')}" placeholder="Bank Name (e.g. HDFC Bank)">
                      <input type="text" id="set_bank_branch_${esc(ent.id)}" class="form-input-admin" value="${esc(bd.branch || '')}" placeholder="Branch (e.g. Boisar West)">
                      <input type="text" id="set_bank_accname_${esc(ent.id)}" class="form-input-admin" value="${esc(bd.account_name || '')}" placeholder="Account Holder Name">
                      <input type="text" id="set_bank_accno_${esc(ent.id)}" class="form-input-admin" value="${esc(bd.account_number || '')}" placeholder="Account Number">
                    </div>
                    <input type="text" id="set_bank_ifsc_${esc(ent.id)}" class="form-input-admin" style="margin-top:8px;" value="${esc(bd.ifsc || '')}" placeholder="IFSC Code (e.g. HDFC0001234)">
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
                      <input type="email" id="set_bank_email_${esc(ent.id)}" class="form-input-admin" value="${esc(bd.bank_email || '')}" placeholder="Bank Registered Email">
                      <input type="email" id="set_bank_stmt_email_${esc(ent.id)}" class="form-input-admin" value="${esc(bd.statement_email || '')}" placeholder="Statement Receiver Email">
                    </div>
                  </div>

                  <div style="border-top:1px dashed #e2e8f0; padding-top:8px;">
                    <label class="form-label-admin">Bill Logo URL or Upload Image</label>
                    <div style="display:flex; gap:8px; align-items:center;">
                      <input type="text" id="set_logo_${esc(ent.id)}" class="form-input-admin" value="${esc(ent.logo_url || '')}" placeholder="https://... or upload image">
                      <label class="btn-admin btn-admin-outline" style="white-space:nowrap; cursor:pointer; margin:0;">
                        Upload
                        <input type="file" accept="image/*" style="display:none;" onchange="FinSyncPMS.handleEntityLogoUpload(this, '${esc(ent.id)}')">
                      </label>
                    </div>
                  </div>

                  <button type="submit" class="btn-admin btn-admin-primary" style="margin-top:4px;">
                    <i class="fa-solid fa-floppy-disk"></i> Save ${esc(ent.prefix)} Settings
                  </button>
                </form>
              `;
            })
            .join('')}
        </div>

        <div class="pms-table-wrap" style="margin-top:20px;">
          <div style="padding:14px 16px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h3 style="margin:0; font-size:0.98rem;">Office &amp; Personal Maintenance Reminders (${(this.state.officeReminders || []).length})</h3>
              <p style="margin:2px 0 0; font-size:0.75rem; color:#64748b;">AC Servicing, Inverter Water Check, AMC / Insurance Renewals — marking Done auto-schedules the next due date.</p>
            </div>
          </div>
          <form onsubmit="FinSyncPMS.saveOfficeReminder(event)" style="padding:14px 16px; background:#f8fafc; border-bottom:1px solid #e2e8f0; display:grid; grid-template-columns:1.3fr 0.9fr 0.8fr 0.9fr 1fr auto; gap:8px; align-items:center;">
            <input type="text" id="remTitle" class="form-input-admin" placeholder="Reminder (e.g. AC Servicing)" required>
            <select id="remCat" class="form-input-admin">
              <option value="Office Maintenance">Office Maintenance</option>
              <option value="Personal">Personal</option>
              <option value="AMC / Renewal">AMC / Renewal</option>
              <option value="Utility">Utility</option>
            </select>
            <select id="remFreq" class="form-input-admin">
              <option value="Monthly">Monthly</option>
              <option value="Quarterly">Quarterly</option>
              <option value="Half-Yearly">Half-Yearly</option>
              <option value="Yearly">Yearly</option>
              <option value="One-Time">One-Time</option>
            </select>
            <input type="date" id="remDue" class="form-input-admin" value="${new Date().toISOString().slice(0, 10)}" required>
            <input type="text" id="remNotes" class="form-input-admin" placeholder="Notes (optional)">
            <button type="submit" class="btn-admin btn-admin-primary">+ Add Reminder</button>
          </form>
          <table class="pms-table">
            <thead>
              <tr>
                <th>Reminder</th>
                <th>Category</th>
                <th>Frequency</th>
                <th>Next Due Date</th>
                <th>Notes</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${
                (this.state.officeReminders || []).length === 0
                  ? `<tr><td colspan="6" style="text-align:center; padding:14px; color:#64748b;">No reminders added yet.</td></tr>`
                  : (this.state.officeReminders || [])
                      .map((r) => {
                        const isDueSoon = r.is_active && new Date(r.next_due_date).getTime() <= Date.now() + Number(r.remind_days_before || 3) * 86400000;
                        return `
                          <tr>
                            <td><strong>${esc(r.title)}</strong> ${!r.is_active ? '<span class="pms-badge">Closed</span>' : ''}</td>
                            <td>${esc(r.category)}</td>
                            <td><span class="pms-badge" style="background:#e0e7ff; color:#1e40af;">${esc(r.frequency)}</span></td>
                            <td style="font-family:monospace; font-weight:700; color:${isDueSoon ? '#dc2626' : '#0f172a'};">${esc(r.next_due_date)}${isDueSoon ? ' (Due Soon)' : ''}</td>
                            <td style="font-size:0.76rem; color:#64748b;">${esc(r.notes || '—')}</td>
                            <td style="display:flex; gap:6px;">
                              ${r.is_active ? `<button type="button" class="btn-admin btn-admin-outline" style="color:#059669; padding:3px 8px; font-size:0.72rem;" onclick="FinSyncPMS.completeOfficeReminder('${esc(r.id)}')">Mark Done</button>` : ''}
                              <button type="button" class="btn-admin btn-admin-outline" style="color:#dc2626; padding:3px 8px; font-size:0.72rem;" onclick="FinSyncPMS.deleteOfficeReminder('${esc(r.id)}')">Delete</button>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      `;
    },

    handleEntityLogoUpload(inputEl, entityId) {
      const file = inputEl.files?.[0];
      if (!file) return;
      if (file.size > 400 * 1024) {
        alert('Please choose a logo image under 400 KB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const urlInput = document.getElementById(`set_logo_${entityId}`);
        const prevImg = document.getElementById(`pmsLogoPreview_${entityId}`);
        if (urlInput) urlInput.value = dataUrl;
        if (prevImg) {
          prevImg.src = dataUrl;
          prevImg.style.display = 'block';
        }
      };
      reader.readAsDataURL(file);
    },

    async saveBillingEntitySettings(e, entityId) {
      e.preventDefault();
      try {
        await this.api('save-billing-entity', 'POST', {
          id: entityId,
          name: document.getElementById(`set_name_${entityId}`)?.value,
          prefix: document.getElementById(`set_prefix_${entityId}`)?.value,
          state_code: document.getElementById(`set_state_${entityId}`)?.value,
          gst_enabled: Boolean(document.getElementById(`set_gst_${entityId}`)?.checked),
          gstin: document.getElementById(`set_gstin_${entityId}`)?.value,
          upi_id: document.getElementById(`set_upi_${entityId}`)?.value,
          bank_name: document.getElementById(`set_bank_name_${entityId}`)?.value,
          branch: document.getElementById(`set_bank_branch_${entityId}`)?.value,
          account_name: document.getElementById(`set_bank_accname_${entityId}`)?.value,
          account_number: document.getElementById(`set_bank_accno_${entityId}`)?.value,
          ifsc: document.getElementById(`set_bank_ifsc_${entityId}`)?.value,
          logo_url: document.getElementById(`set_logo_${entityId}`)?.value,
          bank_email: document.getElementById(`set_bank_email_${entityId}`)?.value,
          statement_email: document.getElementById(`set_bank_stmt_email_${entityId}`)?.value,
        });
        this.settingsStatusMsg = `Saved ${entityId} settings!`;
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async publishClientDoc(e) {
      e.preventDefault();
      try {
        const clientId = document.getElementById('cdClientId')?.value;
        const fyCode = document.getElementById('cdFy')?.value?.trim() || '2025-26';
        const category = document.getElementById('cdCat')?.value || 'General';
        const title = document.getElementById('cdTitle')?.value?.trim();
        const fileEl = document.getElementById('cdFile');
        const extUrl = document.getElementById('cdUrl')?.value?.trim();
        const file = fileEl?.files?.[0] || null;
        if (!file && !extUrl) return alert('Please select a file or paste an external share link.');
        const client = (this.state?.clients || []).find((c) => c.id === clientId);
        let drivePath = null;
        let fileName = file ? file.name : `${title.replace(/\s+/g, '_')}.pdf`;

        if (file) {
          const sess = await this.api('onedrive-upload-session', 'POST', {
            clientName: client?.name || 'Client',
            category: `Final_Shareable/${category}`,
            fileName: file.name,
          });
          if (sess?.configured && sess?.uploadUrl) {
            const upRes = await fetch(sess.uploadUrl, {
              method: 'PUT',
              headers: { 'Content-Range': `bytes 0-${file.size - 1}/${file.size}` },
              body: file,
            });
            if (!upRes.ok) throw new Error('OneDrive upload failed');
            drivePath = sess.drivePath;
            fileName = sess.fileName || file.name;
          } else if (!extUrl) {
            return alert('OneDrive Azure credentials are not set yet. Paste a share link in "Or External Share Link" for now.');
          }
        }

        await this.api('client-doc-save', 'POST', {
          clientId,
          fyCode,
          category,
          title,
          fileName,
          folderType: 'Final_Shareable',
          drivePath,
          externalUrl: extUrl || null,
        });
        alert(`Published "${title}" to Client Final Docs Portal!`);
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async deleteClientDoc(id) {
      if (!window.confirm('Delete this document from Client Portal?')) return;
      try {
        await this.api('client-doc-delete', 'POST', { id });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async saveOfficeReminder(e) {
      e.preventDefault();
      try {
        await this.api('office-reminder-save', 'POST', {
          title: document.getElementById('remTitle')?.value,
          category: document.getElementById('remCat')?.value,
          frequency: document.getElementById('remFreq')?.value,
          nextDueDate: document.getElementById('remDue')?.value,
          notes: document.getElementById('remNotes')?.value,
        });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async completeOfficeReminder(id) {
      try {
        await this.api('office-reminder-complete', 'POST', { id });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },

    async deleteOfficeReminder(id) {
      if (!window.confirm('Delete this reminder?')) return;
      try {
        await this.api('office-reminder-delete', 'POST', { id });
        await this.ensureLoaded(true);
      } catch (err) {
        alert(err.message);
      }
    },
  };

  window.FinSyncPMS = FinSyncPMS;

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-target^="tab-pms-"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        FinSyncPMS.ensureLoaded(btn.getAttribute('data-target') === 'tab-pms-otps');
      });
    });

    const form = document.getElementById('adminAuthForm');
    if (form) {
      form.addEventListener('submit', () => {
        setTimeout(() => FinSyncPMS.ensureLoaded(true), 1200);
      });
    }

    setTimeout(async () => {
      const token = await FinSyncPMS.getToken().catch(() => null);
      if (token) {
        await FinSyncPMS.ensureLoaded();
        try {
          const sb = await window.createSupabaseClient?.();
          if (sb && typeof sb.channel === 'function') {
            sb.channel('finsync-realtime')
              .on('postgres_changes', { event: '*', schema: 'public', table: 'client_tasks' }, () => FinSyncPMS.ensureLoaded(true))
              .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'task_logs' }, () => FinSyncPMS.ensureLoaded(true))
              .on('postgres_changes', { event: '*', schema: 'public', table: 'task_subassignments' }, () => FinSyncPMS.ensureLoaded(true))
              .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'admin_notifications' }, () => FinSyncPMS.ensureLoaded(true))
              .on('postgres_changes', { event: '*', schema: 'public', table: 'otp_verifications' }, () => FinSyncPMS.ensureLoaded(true))
              .subscribe();
          }
        } catch {
          // Polling fallback remains active
        }
      }
    }, 800);

    setInterval(async () => {
      if (document.hidden || FinSyncPMS.loading) return;
      const token = await FinSyncPMS.getToken().catch(() => null);
      if (token) FinSyncPMS.ensureLoaded(true);
    }, 90000);

    window.addEventListener('beforeunload', (evt) => {
      const remark = document.getElementById('pmsProgRemark')?.value?.trim() || '';
      const overlayOpen = Boolean(document.getElementById('pmsProgSubmitBtn'));
      const swRunning = Boolean(FinSyncPMS.progressDraft && !FinSyncPMS.progressDraft.appliedFromStopwatch && FinSyncPMS.progressDraft.swStartedAt);
      if (overlayOpen && (remark.length > 0 || swRunning)) {
        evt.preventDefault();
        evt.returnValue = '';
      }
    });
  });
})();
