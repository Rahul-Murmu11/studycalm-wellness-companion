(() => {
  'use strict';

  // Relative API base works seamlessly on localhost AND deployed Vercel domains
  const API_BASE = '/api';
  const TOKEN_KEY = 'studycalm_jwt';

  const MOODS = ['Great', 'Okay', 'Stressed', 'Overwhelmed', 'Exhausted', 'Low'];
  const MOOD_COLORS = {
    Great: '#2f8567',
    Okay: '#4d88a4',
    Stressed: '#c47d34',
    Overwhelmed: '#b84f4f',
    Exhausted: '#6b6a9a',
    Low: '#6c7f85',
  };

  const STRESS_LABELS = {
    1: 'Calm',
    2: 'Mild',
    3: 'Moderate',
    4: 'High',
    5: 'Overwhelming',
  };

  const FALLBACK_HELPLINES = {
    helplines: [
      {
        name: 'Campus Counseling & Wellness Center',
        region: 'Your Institution',
        contact: 'Contact your campus Student Wellness Office',
        hours: 'Check campus office hours',
        description: 'Confidential on-campus counseling and exam-stress support.',
      },
      {
        name: 'Tele-MANAS (India)',
        region: 'India',
        contact: 'Call 14416 or 1-800-891-4416',
        phone: '14416',
        url: 'https://telemanas.mohfw.gov.in/',
        hours: '24/7, toll-free, multilingual',
        description: 'Free, confidential support by trained mental health professionals.',
      },
      {
        name: '988 Suicide & Crisis Lifeline',
        region: 'US & Canada',
        contact: 'Call or text 988',
        phone: '988',
        url: 'https://988lifeline.org/',
        hours: '24/7, free & confidential',
        description: 'Immediate support for distress or crisis.',
      },
      {
        name: 'Find A Helpline',
        region: 'Worldwide',
        contact: 'findahelpline.com',
        url: 'https://findahelpline.com/',
        hours: 'Varies by country',
        description: 'Verified global directory of free, confidential helplines.',
      },
    ],
    emergencyNote:
      'If you or someone else is in immediate physical danger, call your local emergency number (112, 911, or 999) right away.',
  };

  const state = {
    authMode: 'login',
    selectedMood: 'Stressed',
    trendDays: '30',
    pendingDeleteId: null,
    lastTrends: null,
    stressPoints: [],
    helplinesCache: null,
    user: null,
  };

  // DOM References
  const el = {
    authView: document.getElementById('auth-view'),
    dashboardView: document.getElementById('dashboard-view'),
    tabLogin: document.getElementById('tab-login'),
    tabRegister: document.getElementById('tab-register'),
    authForm: document.getElementById('auth-form'),
    authAlert: document.getElementById('auth-alert'),
    nameFieldGroup: document.getElementById('name-field-group'),
    passwordHint: document.getElementById('password-hint'),
    authName: document.getElementById('auth-name'),
    authEmail: document.getElementById('auth-email'),
    authPassword: document.getElementById('auth-password'),
    authSubmit: document.getElementById('auth-submit'),

    userName: document.getElementById('user-name'),
    logoutBtn: document.getElementById('logout-btn'),
    safetyBanner: document.getElementById('safety-banner'),
    safetyBannerText: document.getElementById('safety-banner-text'),
    dashboardToast: document.getElementById('dashboard-toast'),

    kpiEntries: document.getElementById('kpi-entries'),
    kpiRangeNote: document.getElementById('kpi-range-note'),
    kpiStress: document.getElementById('kpi-stress'),
    kpiHours: document.getElementById('kpi-hours'),
    kpiAvgHours: document.getElementById('kpi-avg-hours'),
    kpiTag: document.getElementById('kpi-tag'),
    kpiTagNote: document.getElementById('kpi-tag-note'),

    journalForm: document.getElementById('journal-form'),
    checkinAlert: document.getElementById('checkin-alert'),
    moodChips: document.getElementById('mood-chips'),
    stressLevel: document.getElementById('stress-level'),
    stressBadge: document.getElementById('stress-badge'),
    studyHours: document.getElementById('study-hours'),
    entryTags: document.getElementById('entry-tags'),
    entryContent: document.getElementById('entry-content'),
    charCount: document.getElementById('char-count'),
    journalSubmit: document.getElementById('journal-submit'),

    stressChart: document.getElementById('stress-chart'),
    moodChart: document.getElementById('mood-chart'),
    chartTooltip: document.getElementById('chart-tooltip'),
    peakTagsList: document.getElementById('peak-tags-list'),

    analyzeBtn: document.getElementById('analyze-btn'),
    aiAlert: document.getElementById('ai-alert'),
    aiSourceBadge: document.getElementById('ai-source-badge'),
    aiEmpty: document.getElementById('ai-empty'),
    aiLoading: document.getElementById('ai-loading'),
    aiResults: document.getElementById('ai-results'),
    aiPatternsList: document.getElementById('ai-patterns-list'),
    aiRoutinesList: document.getElementById('ai-routines-list'),
    aiDisclaimer: document.getElementById('ai-disclaimer'),

    filterDays: document.getElementById('filter-days'),
    filterMood: document.getElementById('filter-mood'),
    journalList: document.getElementById('journal-list'),
    journalEmpty: document.getElementById('journal-empty'),

    supportModal: document.getElementById('support-modal'),
    supportModalIntro: document.getElementById('support-modal-intro'),
    helplinesList: document.getElementById('helplines-list'),
    emergencyNote: document.getElementById('emergency-note'),

    deleteModal: document.getElementById('delete-modal'),
    cancelDeleteBtn: document.getElementById('cancel-delete-btn'),
    confirmDeleteBtn: document.getElementById('confirm-delete-btn'),
  };

  // Safe Storage Helpers
  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  function setToken(token) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // ignore storage quota/privacy mode errors
    }
  }

  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
    state.user = null;
  }

  // UI Alert Helpers
  function showAlert(node, message, variant = 'error') {
    if (!node) return;
    node.textContent = message;
    node.className = `alert alert-${variant}`;
    node.classList.remove('hidden');
  }

  function hideAlert(node) {
    if (!node) return;
    node.classList.add('hidden');
    node.textContent = '';
  }

  function showAuthView(message, variant = 'info') {
    el.dashboardView.classList.add('hidden');
    el.authView.classList.remove('hidden');
    if (message) {
      showAlert(el.authAlert, message, variant);
    } else {
      hideAlert(el.authAlert);
    }
  }

  function showDashboardView(user) {
    state.user = user;
    el.userName.textContent = user && user.name ? user.name : 'Student';
    el.authView.classList.add('hidden');
    el.dashboardView.classList.remove('hidden');
    hideAlert(el.authAlert);
  }

  // Safe Fetch Wrapper
  async function apiRequest(path, options = {}, requiresAuth = true) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };

    const token = getToken();
    if (requiresAuth && token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (response.status === 401 && requiresAuth) {
      clearSession();
      showAuthView('Your session expired. Please log in again.', 'info');
      const err = new Error(data?.message || 'Unauthorized');
      err.status = 401;
      throw err;
    }

    if (!response.ok) {
      const err = new Error(data?.message || 'Request failed. Please try again.');
      err.status = response.status;
      throw err;
    }

    return data;
  }

  // Auth Mode Switching
  function setAuthMode(mode) {
    state.authMode = mode;
    const isRegister = mode === 'register';

    el.tabLogin.classList.toggle('active', !isRegister);
    el.tabLogin.setAttribute('aria-selected', String(!isRegister));
    el.tabRegister.classList.toggle('active', isRegister);
    el.tabRegister.setAttribute('aria-selected', String(isRegister));

    el.nameFieldGroup.classList.toggle('hidden', !isRegister);
    el.passwordHint.classList.toggle('hidden', !isRegister);
    el.authName.required = isRegister;
    el.authPassword.setAttribute(
      'autocomplete',
      isRegister ? 'new-password' : 'current-password'
    );
    el.authSubmit.textContent = isRegister ? 'Create Free Account' : 'Log in to StudyCalm';
    hideAlert(el.authAlert);
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    hideAlert(el.authAlert);

    const isRegister = state.authMode === 'register';
    const name = el.authName.value.trim();
    const email = el.authEmail.value.trim();
    const password = el.authPassword.value;

    if (isRegister && name.length < 2) {
      showAlert(el.authAlert, 'Please enter your name (at least 2 characters).', 'error');
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAlert(el.authAlert, 'Please enter a valid email address.', 'error');
      return;
    }
    if (!password || password.length < 8) {
      showAlert(el.authAlert, 'Password must be at least 8 characters long.', 'error');
      return;
    }

    el.authSubmit.disabled = true;
    el.authSubmit.textContent = isRegister ? 'Creating account...' : 'Logging in...';

    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      const body = isRegister ? { name, email, password } : { email, password };
      const data = await apiRequest(
        endpoint,
        { method: 'POST', body: JSON.stringify(body) },
        false
      );

      setToken(data.token);
      el.authForm.reset();
      showDashboardView(data.user);
      resetAIPanel();
      await refreshDashboard();
    } catch (error) {
      showAlert(el.authAlert, error.message || 'Authentication failed.', 'error');
    } finally {
      el.authSubmit.disabled = false;
      el.authSubmit.textContent = isRegister ? 'Create Free Account' : 'Log in to StudyCalm';
    }
  }

  function handleLogout() {
    clearSession();
    state.lastTrends = null;
    state.stressPoints = [];
    el.safetyBanner.classList.add('hidden');
    hideAlert(el.dashboardToast);
    hideAlert(el.checkinAlert);
    resetAIPanel();
    showAuthView('You have logged out securely.', 'success');
  }

  // Stress Slider & Mood Selection
  function updateStressBadge() {
    const val = Number(el.stressLevel.value) || 3;
    const label = STRESS_LABELS[val] || 'Moderate';
    el.stressBadge.textContent = `${val} / 5 — ${label}`;
    el.stressBadge.className = `stress-badge stress-${val}`;
  }

  function handleMoodClick(event) {
    const btn = event.target.closest('.mood-chip');
    if (!btn) return;
    const mood = btn.getAttribute('data-mood');
    if (!mood || !MOODS.includes(mood)) return;
    state.selectedMood = mood;

    el.moodChips.querySelectorAll('.mood-chip').forEach((chip) => {
      const active = chip === btn;
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
  }

  function handleQuickTagClick(event) {
    const btn = event.target.closest('.quick-tag');
    if (!btn) return;
    const tag = btn.getAttribute('data-tag');
    if (!tag) return;

    const existing = el.entryTags.value
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    if (!existing.includes(tag)) {
      existing.push(tag);
      el.entryTags.value = existing.join(', ');
    }
    el.entryTags.focus();
  }

  // Create Journal Entry
  async function handleJournalSubmit(event) {
    event.preventDefault();
    hideAlert(el.checkinAlert);
    hideAlert(el.dashboardToast);

    const content = el.entryContent.value.trim();
    const stressLevel = Number(el.stressLevel.value);
    const studyHours = el.studyHours.value === '' ? 0 : Number(el.studyHours.value);
    const tags = el.entryTags.value
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (!content) {
      showAlert(el.checkinAlert, 'Please write a brief reflection before saving.', 'error');
      return;
    }
    if (!Number.isFinite(studyHours) || studyHours < 0 || studyHours > 24) {
      showAlert(el.checkinAlert, 'Study hours must be between 0 and 24.', 'error');
      return;
    }

    el.journalSubmit.disabled = true;
    el.journalSubmit.textContent = 'Saving check-in...';

    try {
      const data = await apiRequest('/journal', {
        method: 'POST',
        body: JSON.stringify({
          mood: state.selectedMood,
          stressLevel,
          studyHours,
          tags,
          content,
        }),
      });

      el.entryContent.value = '';
      el.entryTags.value = '';
      el.charCount.textContent = '0 / 2000';

      if (data.showHelplines) {
        el.safetyBanner.classList.remove('hidden');
        if (data.supportMessage) {
          el.safetyBannerText.textContent = data.supportMessage;
        }
        renderHelplinesContent({
          helplines: data.helplines || FALLBACK_HELPLINES.helplines,
          emergencyNote: data.emergencyNote || FALLBACK_HELPLINES.emergencyNote,
        });
        openSupportModal(data.supportMessage);
        showAlert(el.checkinAlert, 'Check-in saved. Support resources are open for you.', 'info');
      } else {
        showAlert(el.checkinAlert, 'Check-in saved to your private journal.', 'success');
      }

      await refreshDashboard();
    } catch (error) {
      if (error.status !== 401) {
        showAlert(el.checkinAlert, error.message || 'Could not save entry.', 'error');
      }
    } finally {
      el.journalSubmit.disabled = false;
      el.journalSubmit.textContent = 'Save Check-in';
    }
  }

  // Load Trends & Render KPIs + Charts
  async function loadTrends() {
    const query = state.trendDays === 'all' ? '' : `?days=${encodeURIComponent(state.trendDays)}`;
    const data = await apiRequest(`/wellness/trends${query}`);
    state.lastTrends = data;

    el.kpiEntries.textContent = String(data.totalEntries || 0);
    el.kpiRangeNote.textContent =
      state.trendDays === 'all' ? 'All recorded entries' : `Last ${state.trendDays} days`;

    el.kpiStress.textContent = data.totalEntries > 0 ? `${Number(data.avgStress).toFixed(1)}/5` : '—';
    el.kpiHours.textContent = `${Number(data.totalStudyHours || 0).toFixed(1)}h`;
    el.kpiAvgHours.textContent = `Avg ${Number(data.avgStudyHours || 0).toFixed(1)}h per check-in`;

    if (Array.isArray(data.peakStressTags) && data.peakStressTags.length > 0) {
      const top = data.peakStressTags[0];
      el.kpiTag.textContent = `#${top.tag}`;
      el.kpiTagNote.textContent = `Avg stress ${Number(top.avgStress).toFixed(1)}/5 (${top.count})`;
    } else {
      el.kpiTag.textContent = '—';
      el.kpiTagNote.textContent = 'Add tags to spot triggers';
    }

    renderPeakTags(data.peakStressTags || []);
    drawStressChart(data.dailySeries || []);
    drawMoodChart(data.moodDistribution || {});

    if (data.hasDistressEntries) {
      el.safetyBanner.classList.remove('hidden');
    }
  }

  function renderPeakTags(tags) {
    el.peakTagsList.replaceChildren();
    if (!tags.length) {
      const empty = document.createElement('p');
      empty.className = 'muted-text';
      empty.textContent = 'Log tagged entries to highlight recurring triggers.';
      el.peakTagsList.appendChild(empty);
      return;
    }

    tags.forEach((item) => {
      const pill = document.createElement('span');
      pill.className = 'peak-tag-pill';

      const name = document.createElement('span');
      name.textContent = `#${item.tag}`;

      const score = document.createElement('span');
      score.className = 'peak-tag-score';
      score.textContent = `${Number(item.avgStress).toFixed(1)}/5`;

      pill.appendChild(name);
      pill.appendChild(score);
      el.peakTagsList.appendChild(pill);
    });
  }

  // Canvas Chart Helper (crisp HiDPI rendering)
  function prepareCanvas(canvas) {
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(220, Math.floor(rect.width - 8));
    const height = Math.max(130, Math.floor(rect.height - 8));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx, width, height };
  }

  function drawStressChart(series) {
    const { ctx, width, height } = prepareCanvas(el.stressChart);
    state.stressPoints = [];

    if (!series.length) {
      ctx.fillStyle = '#71857d';
      ctx.font = '13px DM Sans, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Save check-ins to visualize your stress trend', width / 2, height / 2);
      return;
    }

    const pad = { top: 18, right: 20, bottom: 28, left: 32 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    // Horizontal grid lines (1 to 5)
    ctx.strokeStyle = '#dde7e0';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#71857d';
    ctx.font = '11px DM Sans, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let level = 1; level <= 5; level += 1) {
      const y = pad.top + plotH - ((level - 1) / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();
      ctx.fillText(String(level), pad.left - 8, y);
    }

    const points = series.map((item, idx) => {
      const x =
        series.length === 1
          ? pad.left + plotW / 2
          : pad.left + (idx / (series.length - 1)) * plotW;
      const clamped = Math.max(1, Math.min(5, Number(item.avgStress) || 1));
      const y = pad.top + plotH - ((clamped - 1) / 4) * plotH;
      return { x, y, ...item };
    });

    state.stressPoints = points;

    // Soft area fill under line
    if (points.length > 1) {
      const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      grad.addColorStop(0, 'rgba(45, 111, 98, 0.25)');
      grad.addColorStop(1, 'rgba(45, 111, 98, 0.02)');
      ctx.beginPath();
      ctx.moveTo(points[0].x, pad.top + plotH);
      points.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.lineTo(points[points.length - 1].x, pad.top + plotH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Trend line
      ctx.beginPath();
      points.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = '#2d6f62';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Data point dots & sparse X labels
    const labelStep = Math.max(1, Math.ceil(points.length / 5));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    points.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = Number(p.avgStress) >= 4 ? '#b84f4f' : '#2d6f62';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      if (idx === 0 || idx === points.length - 1 || idx % labelStep === 0) {
        ctx.fillStyle = '#71857d';
        ctx.font = '10.5px DM Sans, system-ui, sans-serif';
        ctx.fillText(String(p.date).slice(5), p.x, pad.top + plotH + 8);
      }
    });
  }

  function handleChartHover(event) {
    if (!state.stressPoints.length) {
      el.chartTooltip.classList.add('hidden');
      return;
    }

    const rect = el.stressChart.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    let closest = null;
    let minDist = 28;

    for (const point of state.stressPoints) {
      const dist = Math.hypot(point.x - mouseX, point.y - mouseY);
      if (dist < minDist) {
        minDist = dist;
        closest = point;
      }
    }

    if (!closest) {
      el.chartTooltip.classList.add('hidden');
      return;
    }

    el.chartTooltip.textContent = `${closest.date}: ${Number(closest.avgStress).toFixed(1)}/5 · ${Number(closest.totalStudyHours).toFixed(1)}h`;
    el.chartTooltip.style.left = `${closest.x + 4}px`;
    el.chartTooltip.style.top = `${closest.y + 4}px`;
    el.chartTooltip.classList.remove('hidden');
  }

  function drawMoodChart(distribution) {
    const { ctx, width, height } = prepareCanvas(el.moodChart);
    const values = MOODS.map((m) => Number(distribution[m] || 0));
    const maxVal = Math.max(1, ...values);
    const total = values.reduce((a, b) => a + b, 0);

    if (total === 0) {
      ctx.fillStyle = '#71857d';
      ctx.font = '13px DM Sans, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Your mood breakdown will appear here', width / 2, height / 2);
      return;
    }

    const pad = { top: 22, right: 14, bottom: 28, left: 14 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const slotW = plotW / MOODS.length;
    const barW = Math.min(44, slotW * 0.62);

    ctx.textAlign = 'center';

    MOODS.forEach((mood, idx) => {
      const count = values[idx];
      const barH = count > 0 ? Math.max(6, (count / maxVal) * plotH) : 2;
      const x = pad.left + idx * slotW + (slotW - barW) / 2;
      const y = pad.top + plotH - barH;

      ctx.fillStyle = count > 0 ? MOOD_COLORS[mood] : '#dce5de';
      const radius = Math.min(6, barH / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + barW - radius, y);
      ctx.quadraticCurveTo(x + barW, y, x + barW, y + radius);
      ctx.lineTo(x + barW, pad.top + plotH);
      ctx.lineTo(x, pad.top + plotH);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
      ctx.fill();

      // Count above bar
      ctx.fillStyle = count > 0 ? '#1c2e27' : '#96a8a0';
      ctx.font = '600 11px DM Sans, system-ui, sans-serif';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(count), x + barW / 2, y - 4);

      // Mood label below bar
      ctx.fillStyle = '#556a61';
      ctx.font = '10.5px DM Sans, system-ui, sans-serif';
      ctx.textBaseline = 'top';
      const shortLabel = mood === 'Overwhelmed' ? 'Overwhelm.' : mood;
      ctx.fillText(shortLabel, x + barW / 2, pad.top + plotH + 8);
    });
  }

  // Journal List & Safe DOM Rendering (zero raw innerHTML)
  async function loadEntries() {
    const params = new URLSearchParams();
    if (el.filterDays.value && el.filterDays.value !== 'all') {
      params.set('days', el.filterDays.value);
    }
    if (el.filterMood.value && el.filterMood.value !== 'all') {
      params.set('mood', el.filterMood.value);
    }

    const queryString = params.toString();
    const data = await apiRequest(`/journal${queryString ? `?${queryString}` : ''}`);

    el.safetyBanner.classList.toggle('hidden', !data.hasDistressEntries);
    renderEntries(data.entries || []);
  }

  function formatTimestamp(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function renderEntries(entries) {
    el.journalList.replaceChildren();

    if (!entries.length) {
      el.journalEmpty.classList.remove('hidden');
      return;
    }

    el.journalEmpty.classList.add('hidden');

    entries.forEach((entry) => {
      const card = document.createElement('article');
      card.className = `entry-card${entry.distressFlag ? ' flagged' : ''}`;

      const top = document.createElement('div');
      top.className = 'entry-top';

      const meta = document.createElement('div');
      meta.className = 'entry-meta';

      const moodPill = document.createElement('span');
      const safeMood = MOODS.includes(entry.mood) ? entry.mood : 'Okay';
      moodPill.className = `mood-pill mood-${safeMood}`;
      moodPill.textContent = safeMood;
      meta.appendChild(moodPill);

      const stressPill = document.createElement('span');
      stressPill.className = 'meta-pill';
      stressPill.textContent = `Stress ${entry.stressLevel}/5`;
      meta.appendChild(stressPill);

      const hoursPill = document.createElement('span');
      hoursPill.className = 'meta-pill';
      hoursPill.textContent = `${Number(entry.studyHours || 0)}h study`;
      meta.appendChild(hoursPill);

      if (entry.distressFlag) {
        const flagPill = document.createElement('span');
        flagPill.className = 'flag-pill';
        flagPill.textContent = 'Support Resources Shown';
        meta.appendChild(flagPill);
      }

      const dateSpan = document.createElement('span');
      dateSpan.className = 'entry-date';
      dateSpan.textContent = formatTimestamp(entry.createdAt);

      top.appendChild(meta);
      top.appendChild(dateSpan);

      const contentP = document.createElement('p');
      contentP.className = 'entry-content';
      contentP.textContent = entry.content || '';

      const footer = document.createElement('div');
      footer.className = 'entry-footer';

      const tagsWrap = document.createElement('div');
      tagsWrap.className = 'entry-tags';
      if (Array.isArray(entry.tags)) {
        entry.tags.forEach((tag) => {
          const tagEl = document.createElement('span');
          tagEl.className = 'entry-tag';
          tagEl.textContent = `#${tag}`;
          tagsWrap.appendChild(tagEl);
        });
      }

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-delete';
      deleteBtn.textContent = 'Delete';
      deleteBtn.setAttribute('aria-label', 'Delete journal entry');
      deleteBtn.addEventListener('click', () => openDeleteModal(entry._id));

      footer.appendChild(tagsWrap);
      footer.appendChild(deleteBtn);

      card.appendChild(top);
      card.appendChild(contentP);
      card.appendChild(footer);
      el.journalList.appendChild(card);
    });
  }

  // Delete Confirmation Modal
  function openDeleteModal(entryId) {
    state.pendingDeleteId = entryId;
    el.deleteModal.classList.remove('hidden');
  }

  function closeDeleteModal() {
    state.pendingDeleteId = null;
    el.deleteModal.classList.add('hidden');
  }

  async function confirmDeleteEntry() {
    if (!state.pendingDeleteId) return;
    const id = state.pendingDeleteId;
    el.confirmDeleteBtn.disabled = true;
    el.confirmDeleteBtn.textContent = 'Deleting...';

    try {
      await apiRequest(`/journal/${encodeURIComponent(id)}`, { method: 'DELETE' });
      closeDeleteModal();
      showAlert(el.dashboardToast, 'Journal entry deleted.', 'success');
      await refreshDashboard();
    } catch (error) {
      closeDeleteModal();
      if (error.status !== 401) {
        showAlert(el.dashboardToast, error.message || 'Failed to delete entry.', 'error');
      }
    } finally {
      el.confirmDeleteBtn.disabled = false;
      el.confirmDeleteBtn.textContent = 'Delete Entry';
    }
  }

  // AI Stress-Pattern Analysis
  function resetAIPanel() {
    hideAlert(el.aiAlert);
    el.aiSourceBadge.classList.add('hidden');
    el.aiLoading.classList.add('hidden');
    el.aiResults.classList.add('hidden');
    el.aiEmpty.classList.remove('hidden');
    el.aiPatternsList.replaceChildren();
    el.aiRoutinesList.replaceChildren();
    el.aiDisclaimer.textContent = '';
  }

  async function handleAnalyze() {
    hideAlert(el.aiAlert);
    el.aiEmpty.classList.add('hidden');
    el.aiResults.classList.add('hidden');
    el.aiLoading.classList.remove('hidden');
    el.analyzeBtn.disabled = true;

    try {
      const data = await apiRequest('/wellness/analyze', { method: 'POST' });

      el.aiPatternsList.replaceChildren();
      (data.patterns || []).forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        el.aiPatternsList.appendChild(li);
      });

      el.aiRoutinesList.replaceChildren();
      (data.routines || []).forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        el.aiRoutinesList.appendChild(li);
      });

      el.aiDisclaimer.textContent = data.disclaimer || '';

      const isAI = data.source === 'ai';
      el.aiSourceBadge.textContent = isAI ? 'AI Powered' : 'Rule-Based Guidance';
      el.aiSourceBadge.className = `source-badge${isAI ? '' : ' fallback'}`;
      el.aiSourceBadge.classList.remove('hidden');

      if (data.showHelplines) {
        el.safetyBanner.classList.remove('hidden');
      }

      el.aiResults.classList.remove('hidden');
    } catch (error) {
      el.aiEmpty.classList.remove('hidden');
      if (error.status !== 401) {
        showAlert(el.aiAlert, error.message || 'Unable to generate insights right now.', 'error');
      }
    } finally {
      el.aiLoading.classList.add('hidden');
      el.analyzeBtn.disabled = false;
    }
  }

  // Verified Helplines Modal
  function isSafeExternalUrl(url) {
    if (typeof url !== 'string' || !url) return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  function renderHelplinesContent(payload) {
    const data = payload && Array.isArray(payload.helplines) ? payload : FALLBACK_HELPLINES;
    el.helplinesList.replaceChildren();

    data.helplines.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'helpline-card';

      const top = document.createElement('div');
      top.className = 'helpline-top';

      const name = document.createElement('span');
      name.className = 'helpline-name';
      name.textContent = item.name || 'Support Service';

      const region = document.createElement('span');
      region.className = 'helpline-region';
      region.textContent = item.region || 'Support';

      top.appendChild(name);
      top.appendChild(region);

      const contact = document.createElement('p');
      contact.className = 'helpline-contact';
      contact.textContent = item.contact || '';

      const meta = document.createElement('p');
      meta.className = 'helpline-meta';
      meta.textContent = item.hours || '';

      const desc = document.createElement('p');
      desc.className = 'helpline-desc';
      desc.textContent = item.description || '';

      card.appendChild(top);
      card.appendChild(contact);
      if (item.hours) card.appendChild(meta);
      if (item.description) card.appendChild(desc);

      const links = document.createElement('div');
      links.className = 'helpline-links';

      if (item.phone && /^[0-9+\-() ]+$/.test(item.phone)) {
        const tel = document.createElement('a');
        tel.className = 'helpline-link';
        tel.href = `tel:${item.phone.replace(/\s+/g, '')}`;
        tel.textContent = `Call ${item.phone}`;
        links.appendChild(tel);
      }

      if (isSafeExternalUrl(item.url)) {
        const link = document.createElement('a');
        link.className = 'helpline-link';
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Visit official website ↗';
        links.appendChild(link);
      }

      if (links.childNodes.length > 0) {
        card.appendChild(links);
      }

      el.helplinesList.appendChild(card);
    });

    el.emergencyNote.textContent =
      data.emergencyNote || FALLBACK_HELPLINES.emergencyNote;
  }

  async function openSupportModal(customIntro) {
    el.supportModalIntro.textContent =
      customIntro ||
      'Reaching out is a sign of strength. These verified services are free and confidential if exam pressure or distress feels like too much right now.';

    el.supportModal.classList.remove('hidden');

    if (state.helplinesCache) {
      renderHelplinesContent(state.helplinesCache);
      return;
    }

    try {
      const data = await apiRequest('/wellness/helplines', {}, false);
      state.helplinesCache = data;
      renderHelplinesContent(data);
    } catch {
      renderHelplinesContent(FALLBACK_HELPLINES);
    }
  }

  function closeSupportModal() {
    el.supportModal.classList.add('hidden');
  }

  // Dashboard Refresh
  async function refreshDashboard() {
    try {
      await Promise.all([loadTrends(), loadEntries()]);
    } catch (error) {
      if (error.status !== 401) {
        showAlert(el.dashboardToast, error.message || 'Could not load dashboard data.', 'error');
      }
    }
  }

  // Bootstrap Session
  async function initApp() {
    updateStressBadge();
    const token = getToken();
    if (!token) {
      showAuthView();
      return;
    }

    try {
      const data = await apiRequest('/auth/me');
      showDashboardView(data.user);
      await refreshDashboard();
    } catch (error) {
      if (error.status !== 401) {
        showAuthView('Unable to restore your session right now. Please log in.', 'info');
      }
    }
  }

  // Event Wiring
  el.tabLogin.addEventListener('click', () => setAuthMode('login'));
  el.tabRegister.addEventListener('click', () => setAuthMode('register'));
  el.authForm.addEventListener('submit', handleAuthSubmit);
  el.logoutBtn.addEventListener('click', handleLogout);

  el.moodChips.addEventListener('click', handleMoodClick);
  el.stressLevel.addEventListener('input', updateStressBadge);
  el.entryContent.addEventListener('input', () => {
    el.charCount.textContent = `${el.entryContent.value.length} / 2000`;
  });
  document.querySelectorAll('.quick-tag').forEach((btn) => {
    btn.addEventListener('click', handleQuickTagClick);
  });
  el.journalForm.addEventListener('submit', handleJournalSubmit);

  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.trendDays = btn.getAttribute('data-days') || '30';
      document.querySelectorAll('.seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      try {
        await loadTrends();
      } catch (error) {
        if (error.status !== 401) {
          showAlert(el.dashboardToast, error.message || 'Could not update trends.', 'error');
        }
      }
    });
  });

  el.filterDays.addEventListener('change', () => {
    loadEntries().catch((error) => {
      if (error.status !== 401) {
        showAlert(el.dashboardToast, error.message || 'Failed to filter entries.', 'error');
      }
    });
  });

  el.filterMood.addEventListener('change', () => {
    loadEntries().catch((error) => {
      if (error.status !== 401) {
        showAlert(el.dashboardToast, error.message || 'Failed to filter entries.', 'error');
      }
    });
  });

  el.analyzeBtn.addEventListener('click', handleAnalyze);

  el.stressChart.addEventListener('mousemove', handleChartHover);
  el.stressChart.addEventListener('mouseleave', () => {
    el.chartTooltip.classList.add('hidden');
  });

  document.querySelectorAll('.js-open-support').forEach((btn) => {
    btn.addEventListener('click', () => openSupportModal());
  });
  document.querySelectorAll('.js-close-support').forEach((btn) => {
    btn.addEventListener('click', closeSupportModal);
  });
  el.supportModal.addEventListener('click', (event) => {
    if (event.target === el.supportModal) closeSupportModal();
  });

  el.cancelDeleteBtn.addEventListener('click', closeDeleteModal);
  el.confirmDeleteBtn.addEventListener('click', confirmDeleteEntry);
  el.deleteModal.addEventListener('click', (event) => {
    if (event.target === el.deleteModal) closeDeleteModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeSupportModal();
      closeDeleteModal();
    }
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (state.lastTrends && !el.dashboardView.classList.contains('hidden')) {
        drawStressChart(state.lastTrends.dailySeries || []);
        drawMoodChart(state.lastTrends.moodDistribution || {});
      }
    }, 120);
  });

  initApp();
})();
