import { addDays, generateId, getTodayKey, toDateKey } from './utils.js';

const STORAGE_KEY = 'pulse_activity_tracker_v1';
const THEME_KEY = 'pulse_activity_tracker_theme';
const IDB_NAME = 'pulse_activity_device_db';
const IDB_STORE = 'kv';

export const ACTIVITY_PRESETS = [
  { name: 'Gym Workout', category: 'Fitness', target: '45 min', icon: 'dumbbell' },
  { name: 'Sports & Cardio', category: 'Fitness', target: '30 min', icon: 'activity' },
  { name: 'Deep Work', category: 'Work', target: '2 hrs', icon: 'briefcase' },
  { name: 'Read Books', category: 'Mind', target: '20 pages', icon: 'book' },
  { name: 'Hydration 3L', category: 'Health', target: '8 glasses', icon: 'droplet' },
  { name: 'Meditation', category: 'Mind', target: '10 min', icon: 'sun' },
  { name: 'Study / Learn', category: 'Growth', target: '1 hr', icon: 'sparkles' },
  { name: 'Evening Walk', category: 'Health', target: '5k steps', icon: 'footprints' },
];

export const CATEGORY_OPTIONS = ['Fitness', 'Work', 'Health', 'Mind', 'Growth', 'Personal'];

function deterministicHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function openIdb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  try {
    const db = await openIdb();
    if (!db) return null;
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet(key, value) {
  try {
    const db = await openIdb();
    if (!db) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
  }
}

function isValidState(obj) {
  return Boolean(obj && Array.isArray(obj.schedules) && obj.schedules.length > 0);
}

function normalizeState(parsed) {
  if (!parsed.schedules.some((s) => s.id === parsed.activeScheduleId)) {
    parsed.activeScheduleId = parsed.schedules[0].id;
  }
  return parsed;
}

export function createStarterState() {
  const scheduleId = generateId('sched');
  const activities = [
    { id: generateId('act'), name: 'Gym Workout', category: 'Fitness', target: '45 min' },
    { id: generateId('act'), name: 'Sports & Cardio', category: 'Fitness', target: '30 min' },
    { id: generateId('act'), name: 'Deep Work Session', category: 'Work', target: '2 hrs' },
    { id: generateId('act'), name: 'Reading', category: 'Mind', target: '20 min' },
    { id: generateId('act'), name: 'Hydration 3L', category: 'Health', target: 'Daily goal' },
  ];

  const completions = {};
  const today = new Date();
  const startOfYear = new Date(today.getFullYear(), 0, 1);

  const diffDays = Math.floor((today - startOfYear) / (1000 * 60 * 60 * 24));
  const seedDays = Math.max(diffDays, 120);

  for (let offset = seedDays; offset >= 0; offset--) {
    const d = addDays(today, -offset);
    const key = toDateKey(d);
    const isToday = offset === 0;

    const progressFactor = 0.56 + ((seedDays - offset) / Math.max(seedDays, 1)) * 0.28;
    const weekendDip = d.getDay() === 0 ? -0.08 : 0;

    const completedIds = [];
    activities.forEach((act, idx) => {
      if (isToday) {
        if (idx < 3) completedIds.push(act.id);
        return;
      }
      const habitBias = [0.05, -0.06, 0.12, -0.02, 0.14][idx] || 0;
      const prob = Math.min(0.95, Math.max(0.25, progressFactor + weekendDip + habitBias));
      const roll = deterministicHash(`${key}:${act.name}:${idx}`);
      if (roll < prob) {
        completedIds.push(act.id);
      }
    });

    if (completedIds.length > 0) {
      completions[key] = completedIds;
    }
  }

  return {
    version: 1,
    activeScheduleId: scheduleId,
    schedules: [
      {
        id: scheduleId,
        name: 'Daily Routine',
        description: 'Balanced everyday schedule for fitness, work, and recovery',
        createdAt: getTodayKey(),
        isDemo: true,
        activities,
        completions,
      },
    ],
  };
}

export class TrackerStore {
  constructor() {
    this.listeners = new Set();
    this.loadedFromLocalStorage = false;
    this.state = this.loadSync();
  }

  loadSync() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isValidState(parsed)) {
          this.loadedFromLocalStorage = true;
          return normalizeState(parsed);
        }
      }
    } catch (err) {
      console.warn('Could not load localStorage state, checking native device storage.', err);
    }
    return createStarterState();
  }

  async hydrateFromDevice() {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }

    if (window.pulseNative && typeof window.pulseNative.loadState === 'function') {
      try {
        const diskState = await window.pulseNative.loadState();
        if (isValidState(diskState)) {
          this.state = normalizeState(diskState);
          this.persistLocalMirror(this.state);
          this.listeners.forEach((fn) => fn(this.state));
          return;
        }
        await window.pulseNative.saveState(this.state);
        this.persistLocalMirror(this.state);
        return;
      } catch (err) {
        console.warn('Native desktop load failed, using fallback:', err);
      }
    }

    const idbState = await idbGet(STORAGE_KEY);
    if (isValidState(idbState) && !this.loadedFromLocalStorage) {
      this.state = normalizeState(idbState);
      this.persistLocalMirror(this.state);
      this.listeners.forEach((fn) => fn(this.state));
      return;
    }

    this.saveState(this.state);
  }

  persistLocalMirror(nextState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (err) {
      console.error('Failed writing localStorage mirror:', err);
    }
    idbSet(STORAGE_KEY, nextState);
  }

  saveState(nextState = this.state) {
    this.persistLocalMirror(nextState);
    if (window.pulseNative && typeof window.pulseNative.saveState === 'function') {
      window.pulseNative.saveState(nextState).catch((err) => {
        console.error('Failed saving native on-device file:', err);
      });
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.saveState();
    this.listeners.forEach((fn) => fn(this.state));
  }

  getActiveSchedule() {
    return (
      this.state.schedules.find((s) => s.id === this.state.activeScheduleId) ||
      this.state.schedules[0]
    );
  }

  setActiveSchedule(scheduleId) {
    if (this.state.schedules.some((s) => s.id === scheduleId)) {
      this.state.activeScheduleId = scheduleId;
      this.emit();
    }
  }

  createSchedule({ name, description = '', activities = [] }) {
    const cleanName = name.trim() || 'Untitled Schedule';
    const normalizedActivities = activities
      .filter((a) => a.name && a.name.trim())
      .map((a) => ({
        id: generateId('act'),
        name: a.name.trim(),
        category: a.category || 'Personal',
        target: (a.target || '').trim(),
      }));

    const schedule = {
      id: generateId('sched'),
      name: cleanName,
      description: description.trim(),
      createdAt: getTodayKey(),
      isDemo: false,
      activities: normalizedActivities,
      completions: {},
    };

    this.state.schedules.unshift(schedule);
    this.state.activeScheduleId = schedule.id;
    this.emit();
    return schedule;
  }

  updateSchedule(scheduleId, { name, description, activities }) {
    const sched = this.state.schedules.find((s) => s.id === scheduleId);
    if (!sched) return;

    if (typeof name === 'string' && name.trim()) {
      sched.name = name.trim();
    }
    if (typeof description === 'string') {
      sched.description = description.trim();
    }
    if (Array.isArray(activities)) {
      sched.activities = activities
        .filter((a) => a.name && a.name.trim())
        .map((a) => ({
          id: a.id || generateId('act'),
          name: a.name.trim(),
          category: a.category || 'Personal',
          target: (a.target || '').trim(),
        }));
      const validIds = new Set(sched.activities.map((a) => a.id));
      Object.keys(sched.completions).forEach((dateKey) => {
        sched.completions[dateKey] = (sched.completions[dateKey] || []).filter((id) =>
          validIds.has(id)
        );
        if (sched.completions[dateKey].length === 0) {
          delete sched.completions[dateKey];
        }
      });
    }
    this.emit();
  }

  deleteSchedule(scheduleId) {
    if (this.state.schedules.length <= 1) {
      const sched = this.state.schedules[0];
      sched.completions = {};
      sched.isDemo = false;
      this.emit();
      return;
    }
    this.state.schedules = this.state.schedules.filter((s) => s.id !== scheduleId);
    if (this.state.activeScheduleId === scheduleId) {
      this.state.activeScheduleId = this.state.schedules[0].id;
    }
    this.emit();
  }

  addActivity(scheduleId, { name, category = 'Personal', target = '' }) {
    const sched = this.state.schedules.find((s) => s.id === scheduleId);
    if (!sched || !name.trim()) return null;
    const act = {
      id: generateId('act'),
      name: name.trim(),
      category,
      target: target.trim(),
    };
    sched.activities.push(act);
    this.emit();
    return act;
  }

  removeActivity(scheduleId, activityId) {
    const sched = this.state.schedules.find((s) => s.id === scheduleId);
    if (!sched) return;
    sched.activities = sched.activities.filter((a) => a.id !== activityId);
    Object.keys(sched.completions).forEach((dateKey) => {
      sched.completions[dateKey] = (sched.completions[dateKey] || []).filter(
        (id) => id !== activityId
      );
      if (sched.completions[dateKey].length === 0) {
        delete sched.completions[dateKey];
      }
    });
    this.emit();
  }

  toggleActivity(scheduleId, dateKey, activityId) {
    const sched = this.state.schedules.find((s) => s.id === scheduleId);
    if (!sched) return false;
    const current = new Set(sched.completions[dateKey] || []);
    let completed = false;
    if (current.has(activityId)) {
      current.delete(activityId);
      completed = false;
    } else {
      current.add(activityId);
      completed = true;
    }
    if (current.size === 0) {
      delete sched.completions[dateKey];
    } else {
      sched.completions[dateKey] = Array.from(current);
    }
    this.emit();
    return completed;
  }

  clearScheduleProgress(scheduleId) {
    const sched = this.state.schedules.find((s) => s.id === scheduleId);
    if (!sched) return;
    sched.completions = {};
    sched.isDemo = false;
    this.emit();
  }

  exportJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importJSON(jsonString) {
    const parsed = JSON.parse(jsonString);
    if (!isValidState(parsed)) {
      throw new Error('Invalid backup format: schedules array not found.');
    }
    this.state = normalizeState({
      version: 1,
      activeScheduleId: parsed.activeScheduleId || parsed.schedules[0].id,
      schedules: parsed.schedules,
    });
    this.emit();
  }
}

export function getSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
  }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export async function loadNativeTheme() {
  if (window.pulseNative && typeof window.pulseNative.loadTheme === 'function') {
    try {
      const t = await window.pulseNative.loadTheme();
      if (t === 'light' || t === 'dark') return t;
    } catch {
    }
  }
  return null;
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
  }
  if (window.pulseNative && typeof window.pulseNative.setTheme === 'function') {
    window.pulseNative.setTheme(theme).catch(() => {});
  }
}
