export function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getTodayKey() {
  return toDateKey(new Date());
}

export function addDays(date, amount) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + amount);
  return d;
}

export function addMonths(date, amount) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function startOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function getWeekDates(referenceDate) {
  const monday = startOfWeek(referenceDate);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function getMonthDates(year, monthIndex) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, i) => new Date(year, monthIndex, i + 1));
}

export function getMonthWeeks(year, monthIndex) {
  const dates = getMonthDates(year, monthIndex);
  const weeks = [];
  let bucket = [];
  for (const d of dates) {
    bucket.push(d);
    if (d.getDay() === 0 || d.getDate() === dates.length) {
      weeks.push(bucket);
      bucket = [];
    }
  }
  return weeks;
}

export function formatShortDay(date) {
  return date.toLocaleDateString(undefined, { weekday: 'short' });
}

export function formatFullDate(date) {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthYear(year, monthIndex) {
  return new Date(year, monthIndex, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortMonth(monthIndex) {
  return new Date(2026, monthIndex, 1).toLocaleDateString(undefined, {
    month: 'short',
  });
}

export function formatWeekRange(referenceDate) {
  const dates = getWeekDates(referenceDate);
  const first = dates[0];
  const last = dates[6];
  const sameMonth = first.getMonth() === last.getMonth();
  const sameYear = first.getFullYear() === last.getFullYear();

  const startStr = first.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });

  if (sameMonth) {
    return `${startStr} – ${last.getDate()}, ${last.getFullYear()}`;
  }
  const endStr = last.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  if (sameYear) {
    return `${startStr} – ${endStr}, ${last.getFullYear()}`;
  }
  return `${startStr}, ${first.getFullYear()} – ${endStr}, ${last.getFullYear()}`;
}

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
