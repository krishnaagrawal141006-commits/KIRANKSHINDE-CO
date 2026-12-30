// FinSync Employee Workspace — Connected Live to /api/pms & Supabase Auth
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

  const EmpPortal = {
    supabase: null,
    state: null,
    soundEnabled: true,
    playedInitialSound: false,
    lastUnreadCount: 0,
    currentDrawerTaskId: null,
    waEdited: false,

    async getToken() {
      if (!this.supabase) this.supabase = await window.createSupabaseClient?.();
      if (!this.supabase) return null;
      const res = await this.supabase.auth.getSession();
      return res.data.session?.access_token || null;
    },

    async api(action, method = 'GET', body = undefined) {
      const token = await this.getToken();
      if (!token) throw new Error('Please sign in first.');
      const opts = {
        method,
        headers: { Authorization: `Bearer ${token}` },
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

    async refresh() {
      const data = await this.api('bootstrap', 'GET');
      this.state = data;
      this.renderAll();
    },

    getMyEmployeeId() {
      if (this.state?.actor?.employeeId) return this.state.actor.employeeId;
      const email = String(this.state?.actor?.email || '').toLowerCase();
      const hit = (this.state?.employees || []).find((e) => String(e.work_email || '').toLowerCase() === email);
      return hit?.id || null;
    },

    isTaskMine(task) {
      const myId = this.getMyEmployeeId();
      if (!myId) return true;
      if (task.assignee_id === myId) return true;
      return (task.subassignments || []).some((s) => s.assignee_id === myId);
    },

    getSortedNotifications() {
      const dbNotifs = (this.state?.notifications || []).map((n) => ({
        ...n,
        event_date: String(n.event_date || n.created_at || new Date().toISOString()).slice(0, 10),
        is_virtual: false,
      }));
      const today = new Date();
      const todayIso = today.toISOString().slice(0, 10);
      const tenDaysLater = new Date(today.getTime() + 10 * 86400000).toISOString().slice(0, 10);
      const taskNotices = (this.state?.clientTasks || [])
        .filter((t) => this.isTaskMine(t) && t.status !== 'Completed' && t.due_date && t.due_date <= tenDaysLater)
        .map((t) => ({
          id: `due-${t.id}`,
          kind: 'task_due',
          title: t.due_date < todayIso ? `Overdue: ${t.client_name}` : `Prior Notice: ${t.client_name}`,
          message: `${t.task_name} (${t.status}) — Due ${t.due_date}`,
          is_new_client: false,
          event_date: t.due_date,
          priority: t.due_date < todayIso ? 0 : 1,
          is_read: false,
          is_virtual: true,
        }));

      const merged = [...dbNotifs, ...taskNotices];
      merged.sort((a, b) => {
        const da = String(a.event_date || '9999-12-31');
        const db = String(b.event_date || '9999-12-31');
        if (da !== db) return da.localeCompare(db);
        return Number(a.priority ?? 1) - Number(b.priority ?? 1);
      });
      return merged;
    },

    playChime() {
      if (!this.soundEnabled) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const tone = (freq, off, dur) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, ctx.currentTime + off);
          gain.gain.setValueAtTime(0.001, ctx.currentTime + off);
          gain.gain.exponentialRampToValueAtTime(0.85, ctx.currentTime + off + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + off + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + off);
          osc.stop(ctx.currentTime + off + dur);
        };
        const ringBell = () => {
          tone(880, 0, 0.32);
          tone(1174.66, 0.16, 0.35);
          tone(1567.98, 0.32, 0.55);
        };
        if (ctx.state === 'suspended') {
          document.addEventListener('click', () => ctx.resume().then(ringBell).catch(() => {}), { once: true });
        } else {
          ringBell();
        }
      } catch {
        // Ignore browser audio blocks
      }
    },

    toggleSound() {
      this.soundEnabled = !this.soundEnabled;
      const icon = document.getElementById('empSoundIcon');
      if (icon) icon.className = this.soundEnabled ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
      if (this.soundEnabled) this.playChime();
    },

    renderAll() {
      if (!this.state) return;
      const actor = this.state.actor || {};
      const name = actor.employeeName || actor.email || 'Staff';
      document.getElementById('employeeWelcome').textContent = `Welcome, ${name}`;
      document.getElementById('employeeSub').textContent = `${actor.designation || 'CA Staff'} • ${actor.email || ''}`;
      document.getElementById('avatar').textContent = name.charAt(0).toUpperCase();

      this.renderOverview();
      this.renderAttendanceBox();
      this.renderWork();
      this.renderPlaybooks();
      this.renderAlerts();
      this.renderClients();
      this.renderSalary();
      this.renderTraining();
    },

    renderOverview() {
      const myId = this.getMyEmployeeId();
      const myTasks = (this.state.clientTasks || []).filter((t) => this.isTaskMine(t));
      const openTasks = myTasks.filter((t) => t.status !== 'Completed');
      const myPendingSplits = [];
      for (const t of myTasks) {
        for (const sa of t.subassignments || []) {
          if (sa.assignee_id === myId && sa.status !== 'Done') {
            myPendingSplits.push({ task: t, sub: sa });
          }
        }
      }
      const myClientIds = new Set(myTasks.map((t) => t.client_id));
      const alerts = this.getSortedNotifications();
      const unreadAlerts = alerts.filter((a) => !a.is_read).length;

      document.getElementById('openTaskCount').textContent = String(openTasks.length);
      document.getElementById('splitPartCount').textContent = String(myPendingSplits.length);
      document.getElementById('clientCount').textContent = String(myClientIds.size);
      document.getElementById('alertCount').textContent = String(unreadAlerts);

      const navTaskPill = document.getElementById('navTaskPill');
      if (navTaskPill) navTaskPill.textContent = String(openTasks.length);
      const navAlertPill = document.getElementById('navAlertPill');
      if (navAlertPill) {
        navAlertPill.textContent = String(unreadAlerts);
        navAlertPill.style.display = unreadAlerts > 0 ? 'inline-block' : 'none';
      }

      if (unreadAlerts > 0 && (!this.playedInitialSound || unreadAlerts > this.lastUnreadCount)) {
        this.playedInitialSound = true;
        this.playChime();
      }
      this.lastUnreadCount = unreadAlerts;

      const taskPreview = document.getElementById('taskPreview');
      taskPreview.innerHTML = openTasks.length
        ? openTasks
            .slice(0, 6)
            .map(
              (t) => `
            <div class="task">
              <div>
                <strong>${esc(t.client_name)} — ${esc(t.task_name)}</strong>
                <small>Due: ${esc(t.due_date || 'Not set')} • ${formatMins(t.time_spent_minutes)} logged</small>
              </div>
              <span class="badge badge-blue">${esc(t.status)}</span>
            </div>
          `
            )
            .join('')
        : '<p class="empty">No open tasks assigned to you.</p>';

      const todayEvents = document.getElementById('todayEvents');
      todayEvents.innerHTML = alerts.length
        ? alerts
            .slice(0, 5)
            .map(
              (a) => `
            <div class="event">
              <div style="display:flex; justify-content:space-between; gap:8px;">
                <strong>${esc(a.title)}</strong>
                <span class="badge ${a.is_new_client ? 'badge-green' : 'badge-amber'}">${esc(a.event_date)}</span>
              </div>
              <small>${esc(a.message)}</small>
            </div>
          `
            )
            .join('')
        : '<p class="empty">No alerts or prior notices.</p>';
    },

    renderWork() {
      const box = document.getElementById('taskTable');
      if (!box || !this.state) return;
      const myId = this.getMyEmployeeId();
      const q = String(document.getElementById('empTaskSearch')?.value || '').trim().toLowerCase();

      const rows = (this.state.clientTasks || []).filter((t) => {
        if (!this.isTaskMine(t)) return false;
        if (q) {
          const hay = `${t.client_name} ${t.task_name} ${t.department_name} ${t.status}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (rows.length === 0) {
        box.innerHTML = '<p class="empty">No matching tasks found.</p>';
        return;
      }

      box.innerHTML = rows
        .map((t) => {
          const subs = t.subassignments || [];
          return `
            <div class="emp-task-card">
              <div class="emp-task-head">
                <div>
                  <strong style="font-size:.96rem;">${esc(t.client_name)} — ${esc(t.task_name)}</strong>
                  <small style="color:#64748b;">${esc(t.department_name)} • Primary: ${esc(t.assignee_name)} • Due: ${esc(t.due_date || 'Not set')} ${t.period_label ? `(${esc(t.period_label)})` : ''}</small>
                </div>
                <div class="emp-badges">
                  <span class="badge ${t.status === 'Completed' ? 'badge-green' : 'badge-blue'}">${esc(t.status)}</span>
                  <span class="badge">${formatMins(t.time_spent_minutes)}</span>
                  ${t.udin_required ? '<span class="badge badge-amber">UDIN</span>' : ''}
                </div>
              </div>
              ${t.latest_remark ? `<div style="font-size:.8rem; color:#475569; background:#f8fafc; padding:8px 10px; border-radius:8px;">${esc(t.latest_remark)}</div>` : ''}
              ${
                subs.length > 0
                  ? `<div class="split-list">
                      <div style="font-size:.74rem; font-weight:800; color:#5b21b6;">SPLIT PARTS (${subs.filter((s) => s.status === 'Done').length}/${subs.length} Done)</div>
                      ${subs
                        .map(
                          (sa) => `
                        <div class="split-row">
                          <span><strong>${esc(sa.title)}</strong> <small style="color:#64748b;">(${esc(sa.assignee_name || 'Unassigned')})</small></span>
                          <div style="display:flex; gap:6px; align-items:center;">
                            ${
                              sa.assignee_id === myId || this.state.actor?.isAdmin
                                ? `<select class="emp-input" style="padding:4px 8px; width:auto; font-size:.76rem;" onchange="EmpPortal.updateSplitStatus('${esc(sa.id)}', this.value)">
                                    ${['Pending', 'In Process', 'Done'].map((st) => `<option value="${st}" ${sa.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                                  </select>`
                                : `<span class="badge badge-purple">${esc(sa.status)}</span>`
                            }
                          </div>
                        </div>
                      `
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              <div style="display:flex; flex-wrap:wrap; gap:8px;">
                <button type="button" class="ghost" onclick="EmpPortal.openSopDrawer('${esc(t.id)}')"><i class="fa-solid fa-book-open"></i> SOP &amp; Logs (${(t.sop_steps || []).length})</button>
                <button type="button" class="primary" onclick="EmpPortal.openUpdateModal('${esc(t.id)}')"><i class="fa-solid fa-pen-to-square"></i> Update Progress</button>
              </div>
            </div>
          `;
        })
        .join('');
    },

    async updateSplitStatus(subassignmentId, status) {
      const tasks = this.state?.clientTasks || [];
      let prev = null;
      let target = null;
      for (const t of tasks) {
        const hit = (t.subassignments || []).find((s) => String(s.id) === String(subassignmentId));
        if (hit) { target = hit; prev = hit.status; break; }
      }
      if (target) {
        target.status = status;
        this.renderWork?.();
      }
      try {
        await this.api('subassign-update', 'POST', { subassignmentId, status });
        await this.refresh();
      } catch (err) {
        if (target && prev !== null) {
          target.status = prev;
          this.renderWork?.();
        }
        alert(err.message);
      }
    },

    MAX_STOPWATCH_SEC: 8 * 3600, // 8 hours = 28800 seconds = 480 minutes
    stopwatchInterval: null,
    modalState: {
      taskId: null,
      manualMode: false,
      otpRequested: false,
      otpVerified: false,
      otpApprovalToken: null,
      appliedFromStopwatch: false,
    },

    getSwKey(taskId) {
      return `ks_sw_${taskId}`;
    },

    loadStopwatchState(taskId) {
      try {
        const raw = localStorage.getItem(this.getSwKey(taskId));
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            startEpochMs: parsed.startEpochMs || null,
            accumulatedSec: Number(parsed.accumulatedSec || 0),
            running: Boolean(parsed.running),
            expired: Boolean(parsed.expired),
          };
        }
      } catch {
        // Ignore storage errors
      }
      return { startEpochMs: null, accumulatedSec: 0, running: false, expired: false };
    },

    saveStopwatchState(taskId, st) {
      try {
        localStorage.setItem(this.getSwKey(taskId), JSON.stringify(st));
      } catch {
        // Ignore storage errors
      }
    },

    getElapsedSeconds(st) {
      let total = Number(st.accumulatedSec || 0);
      if (st.running && st.startEpochMs) {
        total += Math.floor((Date.now() - st.startEpochMs) / 1000);
      }
      if (total >= this.MAX_STOPWATCH_SEC) return this.MAX_STOPWATCH_SEC;
      return Math.max(0, total);
    },

    formatHms(totalSec) {
      const s = Math.max(0, Math.floor(totalSec));
      const h = String(Math.floor(s / 3600)).padStart(2, '0');
      const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
      const sec = String(s % 60).padStart(2, '0');
      return `${h}:${m}:${sec}`;
    },

    renderStopwatchAndControls() {
      const taskId = this.modalState.taskId;
      if (!taskId) return;
      const st = this.loadStopwatchState(taskId);
      const elapsed = this.getElapsedSeconds(st);

      // Enforce 8-hour auto-expiry cap
      if (elapsed >= this.MAX_STOPWATCH_SEC && !st.expired) {
        st.running = false;
        st.startEpochMs = null;
        st.accumulatedSec = this.MAX_STOPWATCH_SEC;
        st.expired = true;
        this.saveStopwatchState(taskId, st);
        this.modalState.appliedFromStopwatch = true;
        const minsInp = document.getElementById('empProgMins');
        if (minsInp) minsInp.value = '480';
      }

      const disp = document.getElementById('empSwDisplay');
      const startBtn = document.getElementById('empSwStartPauseBtn');
      const stopBtn = document.getElementById('empSwStopApplyBtn');
      const expBadge = document.getElementById('empSwExpiredBadge');
      const minsInp = document.getElementById('empProgMins');
      const pills = document.querySelectorAll('.emp-quick-pill');
      const otpBox = document.getElementById('empManualOtpBox');
      const manualBtn = document.getElementById('empManualToggleBtn');
      const saveBtn = document.getElementById('empProgSaveBtn');

      if (disp) disp.textContent = this.formatHms(elapsed);
      if (expBadge) expBadge.style.display = st.expired ? 'inline-block' : 'none';
      if (startBtn) {
        startBtn.disabled = st.expired || this.modalState.manualMode;
        startBtn.innerHTML = st.running
          ? '<i class="fa-solid fa-pause"></i> Pause'
          : '<i class="fa-solid fa-play"></i> Start';
      }
      if (stopBtn) {
        stopBtn.disabled = this.modalState.manualMode || (elapsed === 0 && !st.expired);
      }

      const canEditManual = this.modalState.manualMode;
      if (minsInp) {
        minsInp.readOnly = !canEditManual;
        minsInp.disabled = !canEditManual && !this.modalState.appliedFromStopwatch;
        if (st.expired && !canEditManual) minsInp.value = '480';
      }
      pills.forEach((p) => {
        p.disabled = !canEditManual;
        p.style.opacity = canEditManual ? '1' : '0.45';
      });
      if (otpBox) otpBox.style.display = canEditManual ? 'grid' : 'none';
      if (manualBtn) {
        manualBtn.style.background = canEditManual ? '#fef3c7' : '#eef2f6';
        manualBtn.style.color = canEditManual ? '#92400e' : '#172235';
      }
      if (saveBtn) {
        const blockedByOtp = canEditManual && !this.modalState.otpVerified;
        const blockedByZero = !canEditManual && (!minsInp || Number(minsInp.value || 0) <= 0);
        saveBtn.disabled = blockedByOtp || blockedByZero;
        saveBtn.textContent = blockedByOtp
          ? 'Verify CA OTP to save manual/next-day time'
          : 'Save Progress';
      }
    },

    toggleStopwatch() {
      const taskId = this.modalState.taskId;
      if (!taskId || this.modalState.manualMode) return;
      const st = this.loadStopwatchState(taskId);
      if (st.expired) return;

      if (st.running) {
        st.accumulatedSec = this.getElapsedSeconds(st);
        st.running = false;
        st.startEpochMs = null;
      } else {
        st.running = true;
        st.startEpochMs = Date.now();
      }
      this.saveStopwatchState(taskId, st);
      this.renderStopwatchAndControls();
    },

    stopAndApplyStopwatch() {
      const taskId = this.modalState.taskId;
      if (!taskId) return;
      const st = this.loadStopwatchState(taskId);
      const elapsed = this.getElapsedSeconds(st);
      st.accumulatedSec = elapsed;
      st.running = false;
      st.startEpochMs = null;
      if (elapsed >= this.MAX_STOPWATCH_SEC) st.expired = true;
      this.saveStopwatchState(taskId, st);

      const mins = Math.min(480, Math.max(1, Math.round(elapsed / 60)));
      const minsInp = document.getElementById('empProgMins');
      if (minsInp) minsInp.value = String(mins);
      this.modalState.appliedFromStopwatch = true;
      this.renderStopwatchAndControls();
    },

    toggleManualMode() {
      this.modalState.manualMode = !this.modalState.manualMode;
      if (this.modalState.manualMode) {
        const minsInp = document.getElementById('empProgMins');
        if (minsInp && !minsInp.value) minsInp.value = '30';
      }
      this.renderStopwatchAndControls();
    },

    async requestManualTimeOtp() {
      const taskId = this.modalState.taskId;
      const requestedMinutes = Number(document.getElementById('empProgMins')?.value || 30);
      const statusEl = document.getElementById('empOtpStatusMsg');
      const reqBtn = document.getElementById('empReqOtpBtn');
      if (!taskId || requestedMinutes <= 0) {
        alert('Please enter valid minutes first.');
        return;
      }
      if (reqBtn) reqBtn.disabled = true;
      if (statusEl) statusEl.textContent = 'Sending 6-digit OTP to CA email & Admin Panel...';
      try {
        const res = await this.api('request-time-otp', 'POST', { clientTaskId: taskId, requestedMinutes });
        this.modalState.otpRequested = true;
        if (statusEl) {
          statusEl.style.color = '#047857';
          statusEl.textContent = `OTP sent to ${res.targetEmail || 'CA Email'} & live on CA Admin Panel (valid 10 mins).`;
        }
      } catch (err) {
        if (statusEl) {
          statusEl.style.color = '#b91c1c';
          statusEl.textContent = err.message;
        }
      } finally {
        if (reqBtn) reqBtn.disabled = false;
      }
    },

    async verifyManualTimeOtp() {
      const taskId = this.modalState.taskId;
      const otp = String(document.getElementById('empManualOtpInput')?.value || '').trim();
      const statusEl = document.getElementById('empOtpStatusMsg');
      if (!/^\d{6}$/.test(otp)) {
        alert('Please enter the 6-digit numeric OTP from CA Admin.');
        return;
      }
      try {
        const res = await this.api('verify-time-otp', 'POST', { clientTaskId: taskId, otp });
        this.modalState.otpVerified = true;
        this.modalState.otpApprovalToken = res.approvalToken;
        if (statusEl) {
          statusEl.style.color = '#047857';
          statusEl.textContent = '✅ OTP Verified! You can now Save Progress.';
        }
        this.renderStopwatchAndControls();
      } catch (err) {
        if (statusEl) {
          statusEl.style.color = '#b91c1c';
          statusEl.textContent = err.message;
        }
      }
    },

    openUpdateModal(taskId) {
      const task = (this.state?.clientTasks || []).find((t) => t.id === taskId);
      const root = document.getElementById('empOverlayRoot');
      if (!task || !root) return;

      if (this.stopwatchInterval) clearInterval(this.stopwatchInterval);
      const st = this.loadStopwatchState(task.id);
      const elapsed = this.getElapsedSeconds(st);
      const prefilledMins = st.expired ? 480 : elapsed > 0 && !st.running ? Math.max(1, Math.round(elapsed / 60)) : '';

      this.modalState = {
        taskId: task.id,
        manualMode: false,
        otpRequested: false,
        otpVerified: false,
        otpApprovalToken: null,
        appliedFromStopwatch: Boolean(prefilledMins),
      };

      root.innerHTML = `
        <div class="emp-modal-wrap" onclick="if(event.target===this) EmpPortal.closeOverlay()">
          <div class="emp-modal">
            <div class="emp-drawer-head">
              <div>
                <strong>Update Task Progress</strong>
                <div style="font-size:.78rem; color:#cbd5e1;">${esc(task.client_name)} — ${esc(task.task_name)}</div>
              </div>
              <button type="button" onclick="EmpPortal.closeOverlay()" style="background:none; border:none; color:#fff; font-size:1.3rem; cursor:pointer;">&times;</button>
            </div>
            <form onsubmit="EmpPortal.submitProgress(event, '${esc(task.id)}')" style="padding:18px; display:grid; gap:12px;">
              <div>
                <label style="font-size:.78rem; font-weight:700;">Stage / Status</label>
                <select id="empProgStatus" class="emp-input" style="margin-top:4px;">
                  ${TASK_STATUSES.map((stOpt) => `<option value="${esc(stOpt)}" ${task.status === stOpt ? 'selected' : ''}>${esc(stOpt)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label style="font-size:.78rem; font-weight:700;">Time Spent (Minutes) *</label>

                <!-- Live Stopwatch Bar -->
                <div style="margin:6px 0; padding:10px 12px; border:1px solid #cbd5e1; border-radius:10px; background:#f8fafc; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span id="empSwDisplay" style="font-family:ui-monospace,monospace; font-size:1.05rem; font-weight:800; color:#0f172a;">00:00:00</span>
                    <span id="empSwExpiredBadge" class="badge badge-red" style="display:none; font-size:.68rem;">Max 8h limit reached (Auto-expired)</span>
                  </div>
                  <div style="display:flex; flex-wrap:wrap; gap:6px;">
                    <button type="button" id="empSwStartPauseBtn" class="primary" style="padding:5px 10px; font-size:.76rem;" onclick="EmpPortal.toggleStopwatch()">
                      <i class="fa-solid fa-play"></i> Start
                    </button>
                    <button type="button" id="empSwStopApplyBtn" class="ghost" style="padding:5px 10px; font-size:.76rem;" onclick="EmpPortal.stopAndApplyStopwatch()">
                      <i class="fa-solid fa-check"></i> Stop &amp; Apply
                    </button>
                    <button type="button" id="empManualToggleBtn" class="ghost" style="padding:5px 10px; font-size:.76rem;" onclick="EmpPortal.toggleManualMode()">
                      <i class="fa-solid fa-lock"></i> Forgot Timer / Manual Entry
                    </button>
                  </div>
                </div>

                <div style="display:flex; gap:6px; margin:6px 0;">
                  ${[15, 30, 45, 60].map((m) => `<button type="button" class="ghost emp-quick-pill" style="padding:5px 10px;" onclick="document.getElementById('empProgMins').value='${m}'">+${m}m</button>`).join('')}
                </div>
                <input type="number" id="empProgMins" class="emp-input" min="1" max="480" value="${prefilledMins}" placeholder="Use stopwatch or Manual Entry (OTP)" required>

                <!-- CA / Admin OTP Approval Box (Manual Mode) -->
                <div id="empManualOtpBox" style="display:none; margin-top:10px; padding:12px; border:1px solid #fcd34d; background:#fffbeb; border-radius:10px; gap:8px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                    <strong style="font-size:.78rem; color:#92400e;"><i class="fa-solid fa-shield-halved"></i> CA / Admin Approval Required (Manual / Next-Day Log)</strong>
                    <button type="button" id="empReqOtpBtn" class="primary" style="padding:5px 10px; font-size:.74rem; background:#b45309;" onclick="EmpPortal.requestManualTimeOtp()">Request OTP</button>
                  </div>
                  <div style="display:flex; gap:8px; align-items:center;">
                    <input type="text" id="empManualOtpInput" class="emp-input" maxlength="6" placeholder="Enter 6-digit CA OTP" style="letter-spacing:3px; font-weight:700;">
                    <button type="button" class="primary" style="padding:9px 14px; font-size:.78rem; white-space:nowrap;" onclick="EmpPortal.verifyManualTimeOtp()">Verify OTP</button>
                  </div>
                  <div id="empOtpStatusMsg" style="font-size:.74rem; color:#78350f;">Request OTP to send a 6-digit code to CA email &amp; CA Admin Panel.</div>
                </div>
              </div>
              <div>
                <label style="font-size:.78rem; font-weight:700;">Mandatory Remark *</label>
                <textarea id="empProgRemark" rows="3" class="emp-input" required placeholder="What work was done or what is pending..."></textarea>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" class="ghost" onclick="EmpPortal.closeOverlay()">Cancel</button>
                <button type="submit" id="empProgSaveBtn" class="primary">Save Progress</button>
              </div>
            </form>
          </div>
        </div>
      `;

      this.renderStopwatchAndControls();
      this.stopwatchInterval = setInterval(() => this.renderStopwatchAndControls(), 1000);
    },

    async submitProgress(e, clientTaskId) {
      e.preventDefault();
      if (this.modalState.manualMode && !this.modalState.otpVerified) {
        alert('Verify CA OTP to save manual/next-day time.');
        return;
      }
      try {
        await this.api('update-progress', 'POST', {
          clientTaskId,
          status: document.getElementById('empProgStatus').value,
          timeSpentMinutes: Number(document.getElementById('empProgMins').value || 0),
          remark: document.getElementById('empProgRemark').value.trim(),
          entryType: this.modalState.manualMode ? 'MANUAL_OTP_VERIFIED' : 'STOPWATCH',
          otpApprovalToken: this.modalState.otpApprovalToken,
        });
        try { localStorage.removeItem(this.getSwKey(clientTaskId)); } catch {}
        this.closeOverlay();
        await this.refresh();
      } catch (err) {
        alert(err.message);
      }
    },

    openSopDrawer(taskId) {
      const task = (this.state?.clientTasks || []).find((t) => t.id === taskId);
      const root = document.getElementById('empOverlayRoot');
      if (!task || !root) return;
      const logs = this.state?.logsByTaskId?.[task.id] || [];
      const steps = task.sop_steps || [];
      root.innerHTML = `
        <div class="emp-backdrop" onclick="if(event.target===this) EmpPortal.closeOverlay()">
          <aside class="emp-drawer">
            <div class="emp-drawer-head">
              <div>
                <div style="font-size:.7rem; color:#fbbf24; font-weight:800;">PROCESS SOP &amp; WORK LOGS</div>
                <strong style="font-size:1.05rem;">${esc(task.client_name)} — ${esc(task.task_name)}</strong>
              </div>
              <button type="button" onclick="EmpPortal.closeOverlay()" style="background:none; border:none; color:#fff; font-size:1.4rem; cursor:pointer;">&times;</button>
            </div>
            <div class="emp-drawer-body">
              <div class="emp-box">
                <strong style="font-size:.9rem;">Core SOP Steps (${steps.length})</strong>
                <ol style="margin:8px 0 0; padding-left:18px; font-size:.82rem; color:#334155; display:grid; gap:5px;">
                  ${steps.length ? steps.map((s) => `<li>${esc(s.step || s)}</li>`).join('') : '<li>No SOP steps attached.</li>'}
                </ol>
              </div>
              <div class="emp-box">
                <strong style="font-size:.9rem;">Work History Logs (${logs.length})</strong>
                <div style="margin-top:8px; display:grid; gap:6px;">
                  ${
                    logs.length
                      ? logs
                          .map(
                            (l) => `
                        <div style="border-left:3px solid #2563eb; padding:6px 10px; background:#f8fafc; font-size:.8rem;">
                          <strong>${esc(l.status)} (+${Number(l.time_spent_minutes || 0)}m)</strong>
                          <div style="color:#475569;">${esc(l.remark)}</div>
                        </div>
                      `
                          )
                          .join('')
                      : '<p class="empty">No logs yet.</p>'
                  }
                </div>
              </div>
            </div>
          </aside>
        </div>
      `;
    },

    closeOverlay() {
      if (this.stopwatchInterval) {
        clearInterval(this.stopwatchInterval);
        this.stopwatchInterval = null;
      }
      const root = document.getElementById('empOverlayRoot');
      if (root) root.innerHTML = '';
    },

    normalizeSearch(val) {
      return String(val || '').toLowerCase().replace(/[-_./]/g, ' ').replace(/\s+/g, ' ').trim();
    },

    searchOds(query) {
      const normQ = this.normalizeSearch(query);
      if (!normQ) return [];
      const tokens = normQ.split(' ').filter(Boolean);
      const matches = (txt) => {
        const h = this.normalizeSearch(txt);
        const c = h.replace(/\s+/g, '');
        return tokens.every((t) => h.includes(t) || c.includes(t));
      };
      const out = [];
      for (const sheet of this.state?.odsWorkflows || []) {
        for (let i = 0; i < (sheet.sections || []).length; i++) {
          const sec = sheet.sections[i];
          const title = sec.title || sec.heading || 'Playbook Section';
          const items = (sec.items || []).map((it) => (typeof it === 'string' ? it : it?.text || '')).filter(Boolean);
          const matchedItems = items.filter(matches);
          if (matches(title) || matchedItems.length > 0) {
            out.push({ sheet, sectionIndex: i, title, items: matches(title) ? items : matchedItems });
          }
        }
      }
      return out.slice(0, 15);
    },

    onTaskSearchDebounced() {
      clearTimeout(this._taskSearchTimer);
      this._taskSearchTimer = setTimeout(() => this.renderWork(), 180);
    },

    onOdsSearch(val) {
      clearTimeout(this._odsSearchTimer);
      this._odsSearchTimer = setTimeout(() => this._runOdsSearch(val), 180);
    },

    _runOdsSearch(val) {
      const box = document.getElementById('empOdsSearchResults');
      if (!box) return;
      if (!String(val || '').trim()) {
        box.innerHTML = `<div class="ks-empty-state">Search any topic above (e.g. <strong>GSTR 1</strong>, <strong>26Q</strong>, <strong>PTRC</strong>, <strong>3CD Audit</strong>) for step-by-step guidance.</div>`;
        return;
      }
      const hits = this.searchOds(val);
      box.innerHTML = hits.length
        ? hits
            .map(
              (h) => `
          <div class="emp-box" style="margin-bottom:10px; background:#f8fafc;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <div>
                <span class="badge badge-blue">Sheet ${h.sheet.sheet_index + 1}: ${esc(h.sheet.sheet_name)}</span>
                <strong style="margin-left:6px; font-size:.86rem;">${esc(h.title)}</strong>
              </div>
              <button type="button" class="primary" style="padding:5px 10px; font-size:.76rem; background:#16a34a;" onclick="EmpPortal.loadSectionToWa('${esc(h.sheet.id)}', ${h.sectionIndex})">
                <i class="fa-brands fa-whatsapp"></i> Load in WA
              </button>
            </div>
            <ul style="margin:8px 0 0; padding-left:18px; font-size:.78rem; color:#334155;">
              ${h.items.slice(0, 8).map((t) => `<li>${esc(t)}</li>`).join('')}
            </ul>
          </div>
        `
            )
            .join('')
        : '<p class="empty">No matching ODS playbook steps found.</p>';
    },

    setOdsChip(term) {
      const inp = document.getElementById('empOdsSearch');
      if (inp) inp.value = term;
      this.onOdsSearch(term);
    },

    renderPlaybooks() {
      const clSel = document.getElementById('empWaClient');
      const shSel = document.getElementById('empWaSheet');
      if (!clSel || !shSel || !this.state) return;
      const clients = this.state.clients || [];
      const sheets = this.state.odsWorkflows || [];
      if (!clSel.options.length) {
        clSel.innerHTML = clients.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.phone || 'No Phone')})</option>`).join('');
      }
      if (!shSel.options.length) {
        shSel.innerHTML = sheets.map((s) => `<option value="${esc(s.id)}">Sheet ${s.sheet_index + 1}: ${esc(s.sheet_name)}</option>`).join('');
      }
      this.buildWaFromSelection();
    },

    buildWaFromSelection(customTitle, customItems) {
      const clId = document.getElementById('empWaClient')?.value;
      const shId = document.getElementById('empWaSheet')?.value;
      const client = (this.state?.clients || []).find((c) => c.id === clId) || this.state?.clients?.[0];
      const sheet = (this.state?.odsWorkflows || []).find((s) => s.id === shId) || this.state?.odsWorkflows?.[0];
      const items = customItems || sheet?.client_documents_required || [];
      const uploadUrl = `https://www.cakiran.co.in/portal/upload.html?client=${encodeURIComponent(client?.name || 'Client')}`;
      const msg =
        `Namaste ${client?.name || 'Valued Client'} Ji,\n\n` +
        `Greetings from *Kiran K. Shinde & Co.*\n` +
        `Pending details for *${customTitle || sheet?.title || 'Compliance Filing'}*:\n` +
        items.map((it, i) => `${i + 1}. ${it}`).join('\n') +
        `\n\nUpload securely here:\n${uploadUrl}\n\nThank you,\n*CA Kiran K. Shinde & Co.*`;
      const box = document.getElementById('empWaDraft');
      if (box) box.value = msg;

      const prev = document.getElementById('empOdsSheetPreview');
      if (prev && sheet) {
        prev.innerHTML = (sheet.sections || [])
          .slice(0, 6)
          .map((sec) => {
            const title = sec.title || sec.heading || 'Section';
            const secItems = (sec.items || []).map((it) => (typeof it === 'string' ? it : it?.text || '')).filter(Boolean);
            return `<div class="emp-box" style="margin-bottom:8px;"><strong>${esc(title)} (${secItems.length})</strong><ul style="margin:6px 0 0; padding-left:18px; font-size:.78rem;">${secItems.slice(0, 8).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
          })
          .join('');
      }
    },

    loadSectionToWa(sheetId, secIdx) {
      const shSel = document.getElementById('empWaSheet');
      if (shSel) shSel.value = sheetId;
      const sheet = (this.state?.odsWorkflows || []).find((s) => s.id === sheetId);
      const sec = sheet?.sections?.[secIdx];
      const items = (sec?.items || []).map((it) => (typeof it === 'string' ? it : it?.text || '')).filter(Boolean);
      this.buildWaFromSelection(sec?.title || sec?.heading, items.length ? items : undefined);
    },

    copyWa() {
      const txt = document.getElementById('empWaDraft')?.value || '';
      navigator.clipboard?.writeText(txt);
      alert('WhatsApp message copied!');
    },

    openWaDirect() {
      const clId = document.getElementById('empWaClient')?.value;
      const client = (this.state?.clients || []).find((c) => c.id === clId);
      const msg = document.getElementById('empWaDraft')?.value || '';
      let digits = String(client?.phone || prompt('Enter Client WhatsApp Number:', '') || '').replace(/\D/g, '');
      if (!digits || !msg) return;
      if (digits.length === 10) digits = `91${digits}`;
      window.open(`https://wa.me/${digits}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    },

    renderAlerts() {
      const box = document.getElementById('empAlertsList');
      if (!box || !this.state) return;
      const list = this.getSortedNotifications();
      box.innerHTML = list.length
        ? list
            .map(
              (n) => `
          <div class="event" style="border-left:4px solid ${n.is_new_client ? '#059669' : '#d97706'};">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <div style="display:flex; gap:6px; align-items:center;">
                <span class="badge" style="background:#0f172a; color:#fff;">${esc(n.event_date)}</span>
                ${n.is_new_client ? '<span class="badge badge-green">NEW CLIENT</span>' : ''}
                ${!n.is_read ? '<span class="badge badge-red">UNREAD</span>' : ''}
              </div>
              ${!n.is_virtual && !n.is_read ? `<button type="button" class="ghost" style="padding:3px 9px; font-size:.74rem;" onclick="EmpPortal.markRead('${esc(n.id)}')">Mark Read</button>` : ''}
            </div>
            <strong style="margin-top:6px;">${esc(n.title)}</strong>
            <small>${esc(n.message)}</small>
            ${
              Array.isArray(n.metadata?.uploadedFiles) && n.metadata.uploadedFiles.length > 0
                ? `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;">
                    ${n.metadata.uploadedFiles
                      .map((uf) => {
                        const href = uf.downloadUrl || uf.webUrl || '';
                        return href
                          ? `<a href="${esc(href)}" target="_blank" rel="noopener" class="ghost" style="text-decoration:none; font-size:.76rem;"><i class="fa-solid fa-cloud-arrow-down"></i> ${esc(uf.name || 'Download')}</a>`
                          : `<span class="badge">${esc(uf.name)}</span>`;
                      })
                      .join('')}
                  </div>`
                : ''
            }
          </div>
        `
            )
            .join('')
        : '<p class="empty">No alerts or client uploads yet.</p>';
    },

    async markRead(notificationId) {
      await this.api('notification-read', 'POST', { notificationId, all: false });
      await this.refresh();
    },

    async markAllRead() {
      await this.api('notification-read', 'POST', { all: true });
      await this.refresh();
    },

    renderClients() {
      const box = document.getElementById('clientList');
      if (!box || !this.state) return;
      const myTasks = (this.state.clientTasks || []).filter((t) => this.isTaskMine(t));
      const myClientIds = new Set(myTasks.map((t) => t.client_id));
      const myId = this.getMyEmployeeId();
      const myClients = (this.state.clients || []).filter((c) => myClientIds.has(c.id) || c.assigned_employee_id === myId);

      box.innerHTML = myClients.length
        ? myClients
            .map((c) => {
              const count = myTasks.filter((t) => t.client_id === c.id).length;
              return `
              <article class="client-card">
                <strong>${esc(c.name)}</strong>
                <small>${esc(c.entity || 'Client')} • ${esc(c.phone || 'No Phone')}</small>
                <small>${esc(c.email || '')} ${c.gstin ? `• GSTIN: ${esc(c.gstin)}` : ''}</small>
                <div class="client-stage">${count} assigned task(s)</div>
              </article>
            `;
            })
            .join('')
        : '<p class="empty">No clients assigned yet.</p>';
    },

    renderTraining() {
      const grid = document.getElementById('empTrainingGrid');
      if (!grid || !this.state) return;
      const videos = (this.state.trainingVideos || []).filter((v) => v.is_active !== false);
      if (!videos.length) {
        grid.innerHTML = '<p class="empty">No training videos added yet by Admin. Ask CA Kiran Shinde Sir to add unlisted YouTube links in Team &amp; Training.</p>';
        return;
      }
      grid.innerHTML = videos
        .map(
          (v) => `
          <article class="panel" style="padding:14px; border:1px solid #e2e8f0;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
              <strong style="color:#0f172a; font-size:0.95rem;">${esc(v.title)}</strong>
              <span style="font-size:0.72rem; background:#e0e7ff; color:#1e40af; padding:2px 8px; border-radius:999px; font-weight:700;">${esc(v.category || 'General')}</span>
            </div>
            <div style="position:relative; padding-bottom:56.25%; height:0; overflow:hidden; border-radius:10px; background:#0f172a;">
              <iframe
                src="https://www.youtube.com/embed/${encodeURIComponent(v.youtube_id)}"
                title="${esc(v.title)}"
                style="position:absolute; top:0; left:0; width:100%; height:100%; border:0;"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen>
              </iframe>
            </div>
          </article>
        `
        )
        .join('');
    },

    renderAttendanceBox() {
      const box = document.getElementById('empAttendanceBody');
      if (!box || !this.state) return;
      const todayIso = new Date().toISOString().slice(0, 10);
      const logs = (this.state.attendanceLogs || []).filter((a) => a.work_date === todayIso);
      const officeLog = logs.find((a) => a.attendance_type === 'OFFICE');
      const bankAuditLog = logs.find((a) => a.attendance_type === 'BANK_AUDIT');
      const challengeId = this._bankAuditChallengeId || '';

      box.innerHTML = `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:14px;">
          <div style="padding:14px; border:1px solid #e2e8f0; border-radius:12px; background:#f8fafc;">
            <strong style="color:#0f172a;">Office Attendance &amp; Overtime (${todayIso})</strong>
            <div style="font-size:0.82rem; color:#475569; margin:6px 0 10px;">
              Status: ${officeLog ? `<span style="color:#059669; font-weight:700;">Present (Office)</span> • OT: ${officeLog.overtime_minutes || 0} mins` : '<span style="color:#d97706; font-weight:700;">Not checked in today</span>'}
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <button type="button" class="primary" onclick="EmpPortal.officeCheckIn()">
                <i class="fa-solid fa-user-check"></i> ${officeLog ? 'Update Office / OT' : 'Mark Office Present'}
              </button>
              <input type="number" id="empOvertimeMins" class="emp-input" style="width:120px;" min="0" value="${officeLog?.overtime_minutes || 0}" placeholder="OT mins">
            </div>
          </div>

          <div style="padding:14px; border:1px solid #bfdbfe; border-radius:12px; background:#eff6ff;">
            <strong style="color:#1e3a8a;"><i class="fa-solid fa-building-columns"></i> Bank Audit Field Check-In (CA OTP)</strong>
            <div style="font-size:0.82rem; color:#1e40af; margin:6px 0 10px;">
              ${bankAuditLog ? `Verified Present at <strong>${esc(bankAuditLog.bank_or_client_name)}</strong>` : 'Going for Bank Audit? Request CA OTP to mark present.'}
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <input type="text" id="empBankAuditName" class="emp-input" style="flex:1; min-width:150px;" placeholder="Bank / Branch Name (e.g. SBI Boisar)" value="${esc(this._bankAuditName || '')}">
              <button type="button" class="ghost" style="border-color:#2563eb; color:#1d4ed8;" onclick="EmpPortal.requestBankAuditOtp()">
                Request CA OTP
              </button>
            </div>
            ${
              challengeId
                ? `<div style="display:flex; gap:8px; margin-top:8px; align-items:center;">
                    <input type="text" id="empBankAuditOtpInput" class="emp-input" style="width:130px; letter-spacing:3px; font-weight:700;" maxlength="6" placeholder="6-digit OTP">
                    <button type="button" class="primary" style="background:#059669;" onclick="EmpPortal.verifyBankAuditOtp()">Verify &amp; Mark Present</button>
                  </div>`
                : ''
            }
          </div>
        </div>
      `;
    },

    async officeCheckIn() {
      try {
        const ot = Math.max(0, Number(document.getElementById('empOvertimeMins')?.value || 0));
        await this.api('attendance-checkin', 'POST', { attendanceType: 'OFFICE', overtimeMinutes: ot });
        await this.refresh();
      } catch (err) {
        alert(err.message);
      }
    },

    async requestBankAuditOtp() {
      const bankName = document.getElementById('empBankAuditName')?.value?.trim();
      if (!bankName) return alert('Please enter Bank / Audit Branch name first.');
      try {
        const res = await this.api('bank-audit-request-otp', 'POST', { bankOrClientName: bankName });
        this._bankAuditChallengeId = res.challengeId;
        this._bankAuditName = bankName;
        alert('Bank Audit OTP sent to CA Admin Panel & Email. Enter OTP to mark present.');
        this.renderAttendanceBox();
      } catch (err) {
        alert(err.message);
      }
    },

    async verifyBankAuditOtp() {
      const otpCode = document.getElementById('empBankAuditOtpInput')?.value?.trim();
      if (!this._bankAuditChallengeId || !otpCode) return alert('Enter 6-digit CA OTP.');
      try {
        await this.api('bank-audit-verify-otp', 'POST', {
          challengeId: this._bankAuditChallengeId,
          otpCode,
          bankOrClientName: this._bankAuditName,
        });
        this._bankAuditChallengeId = '';
        alert('Bank Audit attendance marked Present!');
        await this.refresh();
      } catch (err) {
        alert(err.message);
      }
    },

    renderSalary() {
      const root = document.getElementById('empSalaryRoot');
      if (!root || !this.state) return;
      const slips = this.state.monthlyReviews || [];
      if (!slips.length) {
        root.innerHTML = '<p class="empty">No published salary slips yet. Once CA Admin publishes your monthly slip, it will appear here.</p>';
        return;
      }
      root.innerHTML = slips
        .map((s) => {
          const stars = '★'.repeat(Number(s.rating_stars || 0)) + '☆'.repeat(5 - Number(s.rating_stars || 0));
          return `
            <article class="panel" style="border:1px solid #cbd5e1; margin-bottom:14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid #e2e8f0; padding-bottom:10px;">
                <div>
                  <strong style="font-size:1.05rem; color:#0f172a;">Salary Slip — ${esc(s.month_key)}</strong>
                  <div style="font-size:0.82rem; color:#d97706; font-weight:700;">CA Rating: ${stars} (${s.rating_stars}/5)${s.rating_remark ? ` • "${esc(s.rating_remark)}"` : ''}</div>
                </div>
                <button type="button" class="ghost" onclick="window.print()"><i class="fa-solid fa-print"></i> Print / Save PDF</button>
              </div>
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-top:12px; font-size:0.86rem;">
                <div><span style="color:#64748b;">Attendance</span><br><strong>${s.attendance_days}d (Audit: ${s.bank_audit_days}d)</strong></div>
                <div><span style="color:#64748b;">Hours / OT</span><br><strong>${s.total_hours}h (OT: ${s.overtime_hours}h)</strong></div>
                <div><span style="color:#64748b;">Base Salary</span><br><strong>₹ ${Number(s.base_salary || 0).toLocaleString('en-IN')}</strong></div>
                <div><span style="color:#64748b;">Overtime Pay</span><br><strong>₹ ${Number(s.overtime_pay || 0).toLocaleString('en-IN')}</strong></div>
                <div><span style="color:#64748b;">Incentive</span><br><strong style="color:#059669;">+ ₹ ${Number(s.incentive_amount || 0).toLocaleString('en-IN')}</strong></div>
                <div><span style="color:#64748b;">Deductions</span><br><strong style="color:#dc2626;">- ₹ ${Number(s.deductions || 0).toLocaleString('en-IN')}</strong></div>
                <div><span style="color:#64748b;">Net Payable</span><br><strong style="font-size:1.05rem; color:#0f172a;">₹ ${Number(s.net_salary || 0).toLocaleString('en-IN')}</strong></div>
              </div>
            </article>
          `;
        })
        .join('');
    },
  };

  window.EmpPortal = EmpPortal;

  // Navigation
  function showView(view) {
    document.querySelectorAll('.view').forEach((el) => el.classList.add('hidden'));
    const target = document.getElementById(`view-${view}`);
    if (target) target.classList.remove('hidden');
    document.querySelectorAll('.nav[data-view]').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === view));
  }

  document.querySelectorAll('.nav[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => showView(btn.dataset.view));
  });
  document.querySelectorAll('[data-view-link]').forEach((btn) => {
    btn.addEventListener('click', () => showView(btn.dataset.viewLink));
  });

  const loginForm = document.getElementById('loginForm');
  const loginCard = document.getElementById('loginCard');
  const portalCard = document.getElementById('portalCard');

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('loginSubmitBtn');
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    btn.disabled = true;
    btn.textContent = 'Signing in...';
    try {
      EmpPortal.supabase = await window.createSupabaseClient();
      if (!EmpPortal.supabase) throw new Error('Supabase configuration missing.');
      const res = await EmpPortal.supabase.auth.signInWithPassword({ email, password });
      if (res.error) throw new Error(res.error.message);
      await EmpPortal.api('portal-presence', 'POST', { event: 'LOGIN' }).catch(() => {});
      await EmpPortal.refresh();
      loginCard.classList.add('hidden');
      portalCard.classList.remove('hidden');
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign in to workspace';
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await EmpPortal.api('portal-presence', 'POST', { event: 'LOGOUT' }).catch(() => {});
    await EmpPortal.supabase?.auth.signOut().catch(() => {});
    portalCard.classList.add('hidden');
    loginCard.classList.remove('hidden');
    loginForm.reset();
    showView('overview');
  });

  // Auto-resume session if already logged in
  setTimeout(async () => {
    try {
      const token = await EmpPortal.getToken();
      if (token) {
        await EmpPortal.api('portal-presence', 'POST', { event: 'PING' }).catch(() => {});
        await EmpPortal.refresh();
        loginCard.classList.add('hidden');
        portalCard.classList.remove('hidden');
      }
    } catch {
      // Wait for manual login
    }
  }, 400);

  // 90s background poll for new uploads / alerts + presence ping (Vercel Free Tier safe)
  setInterval(async () => {
    if (document.hidden || portalCard.classList.contains('hidden')) return;
    try {
      await EmpPortal.api('portal-presence', 'POST', { event: 'PING' }).catch(() => {});
      await EmpPortal.refresh();
    } catch {
      // Ignore transient poll errors
    }
  }, 90000);
})();
