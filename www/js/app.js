import {
  getDayStats,
  getMonthlyAnalytics,
  getStreakStats,
  getWeeklyAnalytics,
  getYearlyAnalytics,
} from './analytics.js';
import { renderBarChart } from './chart.js';
import {
  ACTIVITY_PRESETS,
  CATEGORY_OPTIONS,
  TrackerStore,
  getSavedTheme,
  loadNativeTheme,
  saveTheme,
} from './store.js';
import {
  addDays,
  addMonths,
  escapeHtml,
  formatFullDate,
  formatMonthYear,
  formatShortDay,
  formatWeekRange,
  getTodayKey,
  getWeekDates,
  parseDateKey,
  toDateKey,
} from './utils.js';

const RING_CIRCUMFERENCE = 2 * Math.PI * 28;

class PulseApp {
  constructor() {
    this.store = new TrackerStore();

    const todayKey = getTodayKey();
    const todayDate = parseDateKey(todayKey);

    this.selectedDateKey = todayKey;
    this.stripAnchorDate = todayDate;

    this.analyticsView = 'week';
    this.monthGranularity = 'day';
    this.showComparison = true;

    this.weekAnchorDate = todayDate;
    this.monthAnchorDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
    this.yearAnchor = todayDate.getFullYear();

    this.modalMode = 'create';
    this.editingScheduleId = null;
    this.draftActivities = [];

    this.toastTimer = null;

    this.cacheDom();
    this.initTheme();
    this.initModalSelects();
    this.bindEvents();
    this.store.subscribe(() => this.renderAll());
    this.renderAll();

    this.initPlatformPersistence();
  }

  async initPlatformPersistence() {
    const nativeTheme = await loadNativeTheme();
    if (nativeTheme) {
      this.applyTheme(nativeTheme);
    }

    await this.store.hydrateFromDevice();

    if (window.pulseNative && typeof window.pulseNative.getDataPath === 'function') {
      try {
        const dataPath = await window.pulseNative.getDataPath();
        if (dataPath && this.els.storageLocationText) {
          this.els.storageLocationText.textContent = `Saved locally on this device at: ${dataPath}. Export a JSON backup anytime to move data to another device.`;
        }
      } catch {
      }
    }

    if (
      'serviceWorker' in navigator &&
      (window.location.protocol === 'https:' || window.location.hostname === 'localhost')
    ) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  cacheDom() {
    this.els = {
      metaThemeColor: document.getElementById('metaThemeColor'),
      scheduleSelect: document.getElementById('scheduleSelect'),
      editScheduleBtn: document.getElementById('editScheduleBtn'),
      newScheduleBtn: document.getElementById('newScheduleBtn'),
      dataBackupBtn: document.getElementById('dataBackupBtn'),
      themeToggleBtn: document.getElementById('themeToggleBtn'),
      themeIconSun: document.getElementById('themeIconSun'),
      themeIconMoon: document.getElementById('themeIconMoon'),

      demoBanner: document.getElementById('demoBanner'),
      clearDemoBtn: document.getElementById('clearDemoBtn'),
      checklistHeading: document.getElementById('checklistHeading'),
      scheduleDescription: document.getElementById('scheduleDescription'),
      prevStripWeekBtn: document.getElementById('prevStripWeekBtn'),
      nextStripWeekBtn: document.getElementById('nextStripWeekBtn'),
      jumpTodayBtn: document.getElementById('jumpTodayBtn'),
      weekStripDays: document.getElementById('weekStripDays'),

      selectedDateLabel: document.getElementById('selectedDateLabel'),
      dailyPercentValue: document.getElementById('dailyPercentValue'),
      dailyFractionValue: document.getElementById('dailyFractionValue'),
      dailyBarFill: document.getElementById('dailyBarFill'),
      dailyRingFill: document.getElementById('dailyRingFill'),
      dailyRingText: document.getElementById('dailyRingText'),

      currentStreakVal: document.getElementById('currentStreakVal'),
      bestStreakVal: document.getElementById('bestStreakVal'),
      perfectDaysVal: document.getElementById('perfectDaysVal'),

      checklistContainer: document.getElementById('checklistContainer'),
      quickAddForm: document.getElementById('quickAddForm'),
      quickAddInput: document.getElementById('quickAddInput'),

      viewButtons: document.querySelectorAll('[data-view]'),
      granularityButtons: document.querySelectorAll('[data-granularity]'),
      monthGranularityWrap: document.getElementById('monthGranularityWrap'),
      compareToggleBtn: document.getElementById('compareToggleBtn'),
      prevLegendItem: document.getElementById('prevLegendItem'),

      prevPeriodBtn: document.getElementById('prevPeriodBtn'),
      nextPeriodBtn: document.getElementById('nextPeriodBtn'),
      periodLabel: document.getElementById('periodLabel'),

      kpiAvgPercent: document.getElementById('kpiAvgPercent'),
      kpiDeltaBadge: document.getElementById('kpiDeltaBadge'),
      kpiDeltaLabel: document.getElementById('kpiDeltaLabel'),
      kpiTasksDone: document.getElementById('kpiTasksDone'),
      kpiTasksPossible: document.getElementById('kpiTasksPossible'),
      kpiBestTitle: document.getElementById('kpiBestTitle'),
      kpiBestVal: document.getElementById('kpiBestVal'),

      barChartStage: document.getElementById('barChartStage'),
      barChartBars: document.getElementById('barChartBars'),
      chartTooltip: document.getElementById('chartTooltip'),
      chartInteractionHint: document.getElementById('chartInteractionHint'),
      chartScheduleBadge: document.getElementById('chartScheduleBadge'),

      breakdownSubtitle: document.getElementById('breakdownSubtitle'),
      breakdownList: document.getElementById('breakdownList'),

      scheduleModal: document.getElementById('scheduleModal'),
      scheduleModalTitle: document.getElementById('scheduleModalTitle'),
      closeScheduleModalBtn: document.getElementById('closeScheduleModalBtn'),
      cancelScheduleModalBtn: document.getElementById('cancelScheduleModalBtn'),
      saveScheduleBtn: document.getElementById('saveScheduleBtn'),
      deleteScheduleBtn: document.getElementById('deleteScheduleBtn'),
      scheduleNameInput: document.getElementById('scheduleNameInput'),
      scheduleDescInput: document.getElementById('scheduleDescInput'),
      presetChipsContainer: document.getElementById('presetChipsContainer'),
      draftActName: document.getElementById('draftActName'),
      draftActCategory: document.getElementById('draftActCategory'),
      draftActTarget: document.getElementById('draftActTarget'),
      draftAddBtn: document.getElementById('draftAddBtn'),
      draftActivitiesList: document.getElementById('draftActivitiesList'),

      backupModal: document.getElementById('backupModal'),
      storageLocationText: document.getElementById('storageLocationText'),
      closeBackupModalBtn: document.getElementById('closeBackupModalBtn'),
      exportJsonBtn: document.getElementById('exportJsonBtn'),
      importJsonInput: document.getElementById('importJsonInput'),
      resetProgressBtn: document.getElementById('resetProgressBtn'),

      toast: document.getElementById('toast'),
    };

    this.els.dailyRingFill.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
  }

  initTheme() {
    const theme = getSavedTheme();
    this.applyTheme(theme);
  }

  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
    const isDark = theme === 'dark';
    this.els.themeIconSun.style.display = isDark ? 'block' : 'none';
    this.els.themeIconMoon.style.display = isDark ? 'none' : 'block';
    if (this.els.metaThemeColor) {
      this.els.metaThemeColor.setAttribute('content', isDark ? '#000000' : '#ffffff');
    }
  }

  initModalSelects() {
    this.els.draftActCategory.innerHTML = CATEGORY_OPTIONS.map(
      (cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`
    ).join('');

    this.els.presetChipsContainer.innerHTML = ACTIVITY_PRESETS.map(
      (p, idx) =>
        `<button class="preset-chip" type="button" data-preset-idx="${idx}">+ ${escapeHtml(
          p.name
        )}</button>`
    ).join('');
  }

  bindEvents() {
    this.els.themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      this.applyTheme(next);
      this.showToast(next === 'dark' ? 'Pure Black dark theme' : 'Pure White light theme');
    });

    this.els.scheduleSelect.addEventListener('change', (e) => {
      this.store.setActiveSchedule(e.target.value);
      this.showToast(`Switched to ${this.store.getActiveSchedule().name}`);
    });

    this.els.newScheduleBtn.addEventListener('click', () => this.openScheduleModal('create'));
    this.els.editScheduleBtn.addEventListener('click', () => this.openScheduleModal('edit'));

    this.els.clearDemoBtn.addEventListener('click', () => {
      const sched = this.store.getActiveSchedule();
      this.store.clearScheduleProgress(sched.id);
      this.showToast('Sample progress cleared — ready for your fresh start');
    });

    this.els.prevStripWeekBtn.addEventListener('click', () => {
      this.stripAnchorDate = addDays(this.stripAnchorDate, -7);
      this.renderWeekStrip();
    });

    this.els.nextStripWeekBtn.addEventListener('click', () => {
      this.stripAnchorDate = addDays(this.stripAnchorDate, 7);
      this.renderWeekStrip();
    });

    this.els.jumpTodayBtn.addEventListener('click', () => {
      const todayKey = getTodayKey();
      const todayDate = parseDateKey(todayKey);
      this.selectedDateKey = todayKey;
      this.stripAnchorDate = todayDate;
      this.weekAnchorDate = todayDate;
      this.monthAnchorDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
      this.yearAnchor = todayDate.getFullYear();
      this.renderAll();
    });

    this.els.quickAddForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = this.els.quickAddInput.value.trim();
      if (!name) return;
      const sched = this.store.getActiveSchedule();
      this.store.addActivity(sched.id, { name, category: 'Personal', target: 'Daily' });
      this.els.quickAddInput.value = '';
      this.showToast(`Added "${name}" to ${sched.name}`);
    });

    this.els.viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.analyticsView = btn.dataset.view;
        this.els.viewButtons.forEach((b) =>
          b.classList.toggle('is-active', b.dataset.view === this.analyticsView)
        );
        this.renderAnalytics();
      });
    });

    this.els.granularityButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.monthGranularity = btn.dataset.granularity;
        this.els.granularityButtons.forEach((b) =>
          b.classList.toggle('is-active', b.dataset.granularity === this.monthGranularity)
        );
        this.renderAnalytics();
      });
    });

    this.els.compareToggleBtn.addEventListener('click', () => {
      this.showComparison = !this.showComparison;
      this.els.compareToggleBtn.classList.toggle('is-on', this.showComparison);
      this.els.compareToggleBtn.setAttribute('aria-pressed', String(this.showComparison));
      this.els.prevLegendItem.style.display = this.showComparison ? 'inline-flex' : 'none';
      this.renderAnalytics();
    });

    this.els.prevPeriodBtn.addEventListener('click', () => this.shiftPeriod(-1));
    this.els.nextPeriodBtn.addEventListener('click', () => this.shiftPeriod(1));

    this.els.closeScheduleModalBtn.addEventListener('click', () => this.closeScheduleModal());
    this.els.cancelScheduleModalBtn.addEventListener('click', () => this.closeScheduleModal());
    this.els.scheduleModal.addEventListener('click', (e) => {
      if (e.target === this.els.scheduleModal) this.closeScheduleModal();
    });

    this.els.presetChipsContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset-idx]');
      if (!btn) return;
      const preset = ACTIVITY_PRESETS[Number(btn.dataset.presetIdx)];
      if (!preset) return;
      if (
        this.draftActivities.some(
          (a) => a.name.toLowerCase() === preset.name.toLowerCase()
        )
      ) {
        this.showToast(`"${preset.name}" is already in this schedule`);
        return;
      }
      this.draftActivities.push({
        name: preset.name,
        category: preset.category,
        target: preset.target,
      });
      this.renderDraftActivities();
    });

    this.els.draftAddBtn.addEventListener('click', () => this.addDraftActivity());
    this.els.draftActName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.addDraftActivity();
      }
    });

    this.els.saveScheduleBtn.addEventListener('click', () => this.saveScheduleFromModal());

    this.els.deleteScheduleBtn.addEventListener('click', () => {
      if (!this.editingScheduleId) return;
      const sched = this.store.getActiveSchedule();
      const isLast = this.store.state.schedules.length <= 1;
      const msg = isLast
        ? `Clear all recorded progress in "${sched.name}"?`
        : `Delete schedule "${sched.name}" and its progress history?`;
      if (!window.confirm(msg)) return;
      this.store.deleteSchedule(this.editingScheduleId);
      this.closeScheduleModal();
      this.showToast(isLast ? 'Schedule progress cleared' : 'Schedule deleted');
    });

    this.els.dataBackupBtn.addEventListener('click', () => {
      this.els.backupModal.classList.add('is-open');
    });
    this.els.closeBackupModalBtn.addEventListener('click', () => {
      this.els.backupModal.classList.remove('is-open');
    });
    this.els.backupModal.addEventListener('click', (e) => {
      if (e.target === this.els.backupModal) {
        this.els.backupModal.classList.remove('is-open');
      }
    });

    this.els.exportJsonBtn.addEventListener('click', () => {
      const json = this.store.exportJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pulse-activity-backup-${getTodayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.showToast('Backup JSON exported');
    });

    this.els.importJsonInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          this.store.importJSON(String(reader.result));
          this.els.backupModal.classList.remove('is-open');
          this.showToast('Progress restored from backup');
        } catch (err) {
          this.showToast(err.message || 'Invalid backup file');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    this.els.resetProgressBtn.addEventListener('click', () => {
      const sched = this.store.getActiveSchedule();
      if (!window.confirm(`Clear all saved check-ins for "${sched.name}"?`)) return;
      this.store.clearScheduleProgress(sched.id);
      this.els.backupModal.classList.remove('is-open');
      this.showToast(`Cleared progress for ${sched.name}`);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeScheduleModal();
        this.els.backupModal.classList.remove('is-open');
      }
    });
  }

  shiftPeriod(direction) {
    if (this.analyticsView === 'week') {
      this.weekAnchorDate = addDays(this.weekAnchorDate, direction * 7);
    } else if (this.analyticsView === 'month') {
      this.monthAnchorDate = addMonths(this.monthAnchorDate, direction);
    } else {
      this.yearAnchor += direction;
    }
    this.renderAnalytics();
  }

  renderAll() {
    this.renderScheduleSelector();
    this.renderWeekStrip();
    this.renderDailyChecklist();
    this.renderAnalytics();
  }

  renderScheduleSelector() {
    const schedules = this.store.state.schedules;
    const active = this.store.getActiveSchedule();

    this.els.scheduleSelect.innerHTML = schedules
      .map(
        (s) =>
          `<option value="${escapeHtml(s.id)}" ${
            s.id === active.id ? 'selected' : ''
          }>${escapeHtml(s.name)} (${s.activities.length})</option>`
      )
      .join('');

    this.els.checklistHeading.textContent = active.name;
    this.els.scheduleDescription.textContent =
      active.description || `${active.activities.length} everyday activities`;
    this.els.demoBanner.style.display = active.isDemo ? 'inline-flex' : 'none';
  }

  renderWeekStrip() {
    const active = this.store.getActiveSchedule();
    const todayKey = getTodayKey();
    const dates = getWeekDates(this.stripAnchorDate);

    this.els.weekStripDays.innerHTML = '';
    dates.forEach((d) => {
      const key = toDateKey(d);
      const stats = getDayStats(active, key);
      const isSelected = key === this.selectedDateKey;
      const isToday = key === todayKey;
      const isFuture = key > todayKey;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day-chip';
      if (isSelected) btn.classList.add('is-selected');
      if (isToday) btn.classList.add('is-today');
      if (isFuture) btn.classList.add('is-future');

      let dotClass = '';
      if (stats.total > 0 && stats.percent === 100) dotClass = 'complete';
      else if (stats.done > 0) dotClass = 'partial';

      btn.innerHTML = `
        <span class="day-chip-name">${escapeHtml(formatShortDay(d))}</span>
        <span class="day-chip-num tabular">${d.getDate()}</span>
        <span class="day-chip-dot ${dotClass}"></span>
      `;

      btn.addEventListener('click', () => {
        this.selectedDateKey = key;
        this.renderWeekStrip();
        this.renderDailyChecklist();
        this.renderAnalytics();
      });

      this.els.weekStripDays.appendChild(btn);
    });
  }

  renderDailyChecklist() {
    const active = this.store.getActiveSchedule();
    const stats = getDayStats(active, this.selectedDateKey);
    const streaks = getStreakStats(active);
    const todayKey = getTodayKey();
    const selectedDate = parseDateKey(this.selectedDateKey);

    const prefix =
      this.selectedDateKey === todayKey
        ? 'Today · '
        : this.selectedDateKey === toDateKey(addDays(parseDateKey(todayKey), -1))
          ? 'Yesterday · '
          : '';
    this.els.selectedDateLabel.textContent = `${prefix}${formatFullDate(selectedDate)}`;

    this.els.dailyPercentValue.textContent = `${stats.percent}%`;
    this.els.dailyFractionValue.textContent = `${stats.done} / ${stats.total} tasks done`;
    this.els.dailyBarFill.style.width = `${stats.percent}%`;

    const offset = RING_CIRCUMFERENCE * (1 - stats.percent / 100);
    this.els.dailyRingFill.style.strokeDashoffset = `${offset}`;
    this.els.dailyRingText.textContent = `${stats.done}/${stats.total}`;

    this.els.currentStreakVal.textContent = `${streaks.current} ${
      streaks.current === 1 ? 'day' : 'days'
    }`;
    this.els.bestStreakVal.textContent = `${streaks.best} ${
      streaks.best === 1 ? 'day' : 'days'
    }`;
    this.els.perfectDaysVal.textContent = String(streaks.perfectDays);

    this.els.checklistContainer.innerHTML = '';

    if (active.activities.length === 0) {
      this.els.checklistContainer.innerHTML = `
        <li class="empty-state">
          No activities in this schedule yet. Add one below (like Gym, Sports, or Work) to generate your everyday checklist.
        </li>
      `;
      return;
    }

    active.activities.forEach((act) => {
      const isDone = stats.completedSet.has(act.id);
      const li = document.createElement('li');
      li.className = `checklist-item${isDone ? ' is-done' : ''}`;
      li.setAttribute('role', 'checkbox');
      li.setAttribute('aria-checked', String(isDone));
      li.tabIndex = 0;

      li.innerHTML = `
        <span class="check-box" aria-hidden="true">
          <svg class="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </span>
        <div class="task-body">
          <div class="task-name">${escapeHtml(act.name)}</div>
          <div class="task-meta">
            <span class="category-tag">${escapeHtml(act.category || 'Personal')}</span>
            ${act.target ? `<span>${escapeHtml(act.target)}</span>` : ''}
          </div>
        </div>
        <button class="task-remove-btn" type="button" title="Remove activity from schedule" aria-label="Remove ${escapeHtml(
          act.name
        )}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      `;

      const toggle = () => {
        this.store.toggleActivity(active.id, this.selectedDateKey, act.id);
      };

      li.addEventListener('click', (e) => {
        if (e.target.closest('.task-remove-btn')) return;
        toggle();
      });

      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      });

      li.querySelector('.task-remove-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        this.store.removeActivity(active.id, act.id);
        this.showToast(`Removed "${act.name}"`);
      });

      this.els.checklistContainer.appendChild(li);
    });
  }

  renderAnalytics() {
    const active = this.store.getActiveSchedule();
    let data;

    if (this.analyticsView === 'week') {
      data = getWeeklyAnalytics(active, this.weekAnchorDate);
      this.els.periodLabel.textContent = formatWeekRange(this.weekAnchorDate);
      this.els.monthGranularityWrap.style.display = 'none';
      this.els.kpiBestTitle.textContent = 'Best Day';
      this.els.chartInteractionHint.textContent =
        'Hover any bar for comparison · Click a day to open its checklist';
      this.els.breakdownSubtitle.textContent = `Habit consistency for ${formatWeekRange(
        this.weekAnchorDate
      )}`;
    } else if (this.analyticsView === 'month') {
      const y = this.monthAnchorDate.getFullYear();
      const m = this.monthAnchorDate.getMonth();
      data = getMonthlyAnalytics(active, y, m, this.monthGranularity);
      this.els.periodLabel.textContent = formatMonthYear(y, m);
      this.els.monthGranularityWrap.style.display = 'inline-flex';
      this.els.kpiBestTitle.textContent =
        this.monthGranularity === 'week' ? 'Best Week' : 'Best Day';
      this.els.chartInteractionHint.textContent =
        this.monthGranularity === 'week'
          ? 'Click any week bar to drill into that week'
          : 'Click any day bar to open that day in the checklist';
      this.els.breakdownSubtitle.textContent = `Habit consistency for ${formatMonthYear(y, m)}`;
    } else {
      data = getYearlyAnalytics(active, this.yearAnchor);
      this.els.periodLabel.textContent = String(this.yearAnchor);
      this.els.monthGranularityWrap.style.display = 'none';
      this.els.kpiBestTitle.textContent = 'Best Month';
      this.els.chartInteractionHint.textContent =
        'Hover any month to compare · Click a month bar to drill down';
      this.els.breakdownSubtitle.textContent = `Habit consistency across ${this.yearAnchor}`;
    }

    this.els.kpiAvgPercent.textContent = `${data.avgPercent}%`;
    this.els.kpiDeltaLabel.textContent = data.deltaLabel;

    if (data.delta === null) {
      this.els.kpiDeltaBadge.textContent = '—';
      this.els.kpiDeltaBadge.className = 'delta-badge flat tabular';
    } else if (data.delta > 0) {
      this.els.kpiDeltaBadge.textContent = `↑ +${data.delta}%`;
      this.els.kpiDeltaBadge.className = 'delta-badge up tabular';
    } else if (data.delta < 0) {
      this.els.kpiDeltaBadge.textContent = `↓ ${data.delta}%`;
      this.els.kpiDeltaBadge.className = 'delta-badge down tabular';
    } else {
      this.els.kpiDeltaBadge.textContent = '0%';
      this.els.kpiDeltaBadge.className = 'delta-badge flat tabular';
    }

    this.els.kpiTasksDone.textContent = String(data.totalDone);
    this.els.kpiTasksPossible.textContent = `of ${data.totalPossible} scheduled`;
    this.els.kpiBestVal.textContent = data.bestLabel;
    this.els.chartScheduleBadge.textContent = `${active.activities.length} daily habits`;

    renderBarChart({
      stageEl: this.els.barChartStage,
      barsEl: this.els.barChartBars,
      tooltipEl: this.els.chartTooltip,
      bars: data.bars,
      showComparison: this.showComparison,
      selectedDateKey: this.selectedDateKey,
      onBarClick: (bar) => this.handleBarDrill(bar),
    });

    this.renderBreakdown(data.breakdown);
  }

  handleBarDrill(bar) {
    if (bar.drillType === 'day') {
      this.selectedDateKey = bar.drillTarget;
      this.stripAnchorDate = parseDateKey(bar.drillTarget);
      this.renderWeekStrip();
      this.renderDailyChecklist();
      this.renderAnalytics();
    } else if (bar.drillType === 'week') {
      this.weekAnchorDate = parseDateKey(bar.drillTarget);
      this.analyticsView = 'week';
      this.els.viewButtons.forEach((b) =>
        b.classList.toggle('is-active', b.dataset.view === 'week')
      );
      this.renderAnalytics();
    } else if (bar.drillType === 'month') {
      const [y, m] = bar.drillTarget.split('-').map(Number);
      this.monthAnchorDate = new Date(y, m, 1);
      this.analyticsView = 'month';
      this.els.viewButtons.forEach((b) =>
        b.classList.toggle('is-active', b.dataset.view === 'month')
      );
      this.renderAnalytics();
    }
  }

  renderBreakdown(items) {
    if (!items || items.length === 0) {
      this.els.breakdownList.innerHTML =
        '<div class="empty-state">Add activities to see individual habit completion bars.</div>';
      return;
    }

    this.els.breakdownList.innerHTML = items
      .map(
        (item) => `
        <div class="breakdown-row">
          <div class="breakdown-top">
            <div class="breakdown-name-wrap">
              <span class="breakdown-name">${escapeHtml(item.name)}</span>
              <span class="category-tag">${escapeHtml(item.category || 'Personal')}</span>
            </div>
            <div class="breakdown-stats tabular">
              ${item.doneDays}/${item.totalDays} days
              <strong>${item.percent}%</strong>
            </div>
          </div>
          <div class="breakdown-track">
            <div class="breakdown-fill" style="width:${item.percent}%"></div>
          </div>
        </div>
      `
      )
      .join('');
  }

  openScheduleModal(mode) {
    this.modalMode = mode;
    if (mode === 'edit') {
      const active = this.store.getActiveSchedule();
      this.editingScheduleId = active.id;
      this.els.scheduleModalTitle.textContent = 'Edit Schedule';
      this.els.scheduleNameInput.value = active.name;
      this.els.scheduleDescInput.value = active.description || '';
      this.draftActivities = active.activities.map((a) => ({ ...a }));
      this.els.deleteScheduleBtn.style.display = 'inline-flex';
      this.els.deleteScheduleBtn.textContent =
        this.store.state.schedules.length <= 1 ? 'Clear Progress' : 'Delete Schedule';
      this.els.saveScheduleBtn.textContent = 'Save Changes';
    } else {
      this.editingScheduleId = null;
      this.els.scheduleModalTitle.textContent = 'Create New Schedule';
      this.els.scheduleNameInput.value = '';
      this.els.scheduleDescInput.value = '';
      this.draftActivities = [];
      this.els.deleteScheduleBtn.style.display = 'none';
      this.els.saveScheduleBtn.textContent = 'Create Schedule';
    }

    this.els.draftActName.value = '';
    this.els.draftActTarget.value = '';
    this.renderDraftActivities();
    this.els.scheduleModal.classList.add('is-open');
    setTimeout(() => this.els.scheduleNameInput.focus(), 80);
  }

  closeScheduleModal() {
    this.els.scheduleModal.classList.remove('is-open');
  }

  addDraftActivity() {
    const name = this.els.draftActName.value.trim();
    if (!name) {
      this.els.draftActName.focus();
      return;
    }
    this.draftActivities.push({
      name,
      category: this.els.draftActCategory.value || 'Personal',
      target: this.els.draftActTarget.value.trim(),
    });
    this.els.draftActName.value = '';
    this.els.draftActTarget.value = '';
    this.els.draftActName.focus();
    this.renderDraftActivities();
  }

  renderDraftActivities() {
    if (this.draftActivities.length === 0) {
      this.els.draftActivitiesList.innerHTML =
        '<li class="empty-state" style="padding:16px">Click any quick-add chip above or enter your own everyday activities (as many as you want).</li>';
      return;
    }

    this.els.draftActivitiesList.innerHTML = '';
    this.draftActivities.forEach((act, idx) => {
      const li = document.createElement('li');
      li.className = 'draft-item';
      li.innerHTML = `
        <div class="draft-item-meta">
          <span class="draft-item-name">${escapeHtml(act.name)}</span>
          <span class="category-tag">${escapeHtml(act.category || 'Personal')}</span>
          ${
            act.target
              ? `<span style="color:var(--text-muted);font-size:0.75rem">${escapeHtml(
                  act.target
                )}</span>`
              : ''
          }
        </div>
        <button class="btn btn-icon" type="button" style="width:28px;height:28px" aria-label="Remove activity">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      `;
      li.querySelector('button').addEventListener('click', () => {
        this.draftActivities.splice(idx, 1);
        this.renderDraftActivities();
      });
      this.els.draftActivitiesList.appendChild(li);
    });
  }

  saveScheduleFromModal() {
    const pendingName = this.els.draftActName.value.trim();
    if (pendingName) {
      this.draftActivities.push({
        name: pendingName,
        category: this.els.draftActCategory.value || 'Personal',
        target: this.els.draftActTarget.value.trim(),
      });
    }

    const name = this.els.scheduleNameInput.value.trim();
    if (!name) {
      this.els.scheduleNameInput.focus();
      this.showToast('Please enter a schedule name');
      return;
    }

    const description = this.els.scheduleDescInput.value.trim();

    if (this.modalMode === 'edit' && this.editingScheduleId) {
      this.store.updateSchedule(this.editingScheduleId, {
        name,
        description,
        activities: this.draftActivities,
      });
      this.showToast(`Updated "${name}"`);
    } else {
      this.store.createSchedule({
        name,
        description,
        activities: this.draftActivities,
      });
      this.showToast(`Created schedule "${name}"`);
    }

    this.closeScheduleModal();
  }

  showToast(message) {
    this.els.toast.textContent = message;
    this.els.toast.classList.add('is-visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.els.toast.classList.remove('is-visible');
    }, 2400);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new PulseApp();
});
