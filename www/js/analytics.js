import {
  addDays,
  formatShortDay,
  formatShortMonth,
  getMonthDates,
  getMonthWeeks,
  getTodayKey,
  getWeekDates,
  parseDateKey,
  toDateKey,
} from './utils.js';

export function getDayStats(schedule, dateKey) {
  const total = schedule.activities.length;
  if (total === 0) {
    return { dateKey, done: 0, total: 0, percent: 0, completedSet: new Set() };
  }
  const validIds = new Set(schedule.activities.map((a) => a.id));
  const raw = schedule.completions[dateKey] || [];
  const completedSet = new Set(raw.filter((id) => validIds.has(id)));
  const done = completedSet.size;
  const percent = Math.round((done / total) * 100);
  return { dateKey, done, total, percent, completedSet };
}

export function getStreakStats(schedule) {
  const total = schedule.activities.length;
  if (total === 0) return { current: 0, best: 0, perfectDays: 0 };

  const today = parseDateKey(getTodayKey());
  const isCompletedDay = (dateKey) => {
    const stats = getDayStats(schedule, dateKey);
    return stats.done > 0;
  };

  let current = 0;
  let cursor = today;
  if (!isCompletedDay(toDateKey(cursor))) {
    cursor = addDays(cursor, -1);
  }
  while (isCompletedDay(toDateKey(cursor)) && current < 3650) {
    current++;
    cursor = addDays(cursor, -1);
  }

  const recordedKeys = Object.keys(schedule.completions)
    .filter((k) => isCompletedDay(k))
    .sort();

  let best = 0;
  let run = 0;
  let prevKey = null;
  let perfectDays = 0;

  for (const key of recordedKeys) {
    const stats = getDayStats(schedule, key);
    if (stats.percent === 100) perfectDays++;

    if (prevKey) {
      const expectedNext = toDateKey(addDays(parseDateKey(prevKey), 1));
      if (key === expectedNext) {
        run++;
      } else {
        run = 1;
      }
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prevKey = key;
  }

  return { current, best, perfectDays };
}

function aggregateDates(schedule, dates, { excludeFuture = true } = {}) {
  const todayKey = getTodayKey();
  const totalPerDay = schedule.activities.length;
  let done = 0;
  let possible = 0;
  let countedDays = 0;

  for (const d of dates) {
    const key = toDateKey(d);
    if (excludeFuture && key > todayKey) continue;
    const s = getDayStats(schedule, key);
    done += s.done;
    possible += totalPerDay;
    countedDays++;
  }

  const percent = possible > 0 ? Math.round((done / possible) * 100) : 0;
  return { done, possible, percent, countedDays };
}

function computeActivityBreakdown(schedule, dates) {
  const todayKey = getTodayKey();
  const elapsedDates = dates.filter((d) => toDateKey(d) <= todayKey);
  const totalDays = elapsedDates.length;

  return schedule.activities
    .map((act) => {
      let doneDays = 0;
      for (const d of elapsedDates) {
        const list = schedule.completions[toDateKey(d)] || [];
        if (list.includes(act.id)) doneDays++;
      }
      const percent = totalDays > 0 ? Math.round((doneDays / totalDays) * 100) : 0;
      return {
        id: act.id,
        name: act.name,
        category: act.category,
        target: act.target,
        doneDays,
        totalDays,
        percent,
      };
    })
    .sort((a, b) => b.percent - a.percent || b.doneDays - a.doneDays);
}

export function getWeeklyAnalytics(schedule, referenceDate) {
  const todayKey = getTodayKey();
  const dates = getWeekDates(referenceDate);
  const prevDates = getWeekDates(addDays(dates[0], -7));

  const bars = dates.map((d, idx) => {
    const key = toDateKey(d);
    const stats = getDayStats(schedule, key);
    const prevKey = toDateKey(prevDates[idx]);
    const prevStats = getDayStats(schedule, prevKey);
    const isFuture = key > todayKey;

    return {
      id: key,
      label: formatShortDay(d),
      subLabel: String(d.getDate()),
      fullTitle: d.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      percent: isFuture ? 0 : stats.percent,
      prevPercent: prevStats.percent,
      done: stats.done,
      total: stats.total,
      isToday: key === todayKey,
      isFuture,
      drillType: 'day',
      drillTarget: key,
    };
  });

  const currentAgg = aggregateDates(schedule, dates, { excludeFuture: true });
  const prevAgg = aggregateDates(schedule, prevDates, { excludeFuture: true });
  const delta = prevAgg.possible > 0 ? currentAgg.percent - prevAgg.percent : null;

  const validBars = bars.filter((b) => !b.isFuture);
  const bestBar = validBars.reduce(
    (best, b) => (!best || b.percent > best.percent ? b : best),
    null
  );

  return {
    mode: 'week',
    bars,
    avgPercent: currentAgg.percent,
    totalDone: currentAgg.done,
    totalPossible: currentAgg.possible,
    delta,
    deltaLabel: 'vs last week',
    bestLabel: bestBar && bestBar.done > 0 ? `${bestBar.label} · ${bestBar.percent}%` : '—',
    breakdown: computeActivityBreakdown(schedule, dates),
  };
}

export function getMonthlyAnalytics(schedule, year, monthIndex, granularity = 'day') {
  const todayKey = getTodayKey();
  const dates = getMonthDates(year, monthIndex);
  const prevDate = new Date(year, monthIndex - 1, 1);
  const prevDates = getMonthDates(prevDate.getFullYear(), prevDate.getMonth());

  let bars = [];

  if (granularity === 'week') {
    const weeks = getMonthWeeks(year, monthIndex);
    const prevWeeks = getMonthWeeks(prevDate.getFullYear(), prevDate.getMonth());
    bars = weeks.map((weekDates, idx) => {
      const agg = aggregateDates(schedule, weekDates, { excludeFuture: true });
      const prevAgg = prevWeeks[idx]
        ? aggregateDates(schedule, prevWeeks[idx], { excludeFuture: true })
        : { percent: 0 };
      const first = weekDates[0];
      const last = weekDates[weekDates.length - 1];
      const allFuture = weekDates.every((d) => toDateKey(d) > todayKey);

      return {
        id: `w${idx + 1}`,
        label: `W${idx + 1}`,
        subLabel: `${first.getDate()}–${last.getDate()}`,
        fullTitle: `Week ${idx + 1} (${formatShortMonth(monthIndex)} ${first.getDate()}–${last.getDate()})`,
        percent: allFuture ? 0 : agg.percent,
        prevPercent: prevAgg.percent,
        done: agg.done,
        total: agg.possible,
        isToday: weekDates.some((d) => toDateKey(d) === todayKey),
        isFuture: allFuture,
        drillType: 'week',
        drillTarget: toDateKey(first),
      };
    });
  } else {
    bars = dates.map((d, idx) => {
      const key = toDateKey(d);
      const stats = getDayStats(schedule, key);
      const prevD = prevDates[idx];
      const prevStats = prevD ? getDayStats(schedule, toDateKey(prevD)) : { percent: 0 };
      const isFuture = key > todayKey;

      return {
        id: key,
        label: String(d.getDate()),
        subLabel: '',
        fullTitle: d.toLocaleDateString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
        percent: isFuture ? 0 : stats.percent,
        prevPercent: prevStats.percent,
        done: stats.done,
        total: stats.total,
        isToday: key === todayKey,
        isFuture,
        drillType: 'day',
        drillTarget: key,
      };
    });
  }

  const currentAgg = aggregateDates(schedule, dates, { excludeFuture: true });
  const prevAgg = aggregateDates(schedule, prevDates, { excludeFuture: true });
  const delta = prevAgg.possible > 0 ? currentAgg.percent - prevAgg.percent : null;

  const validBars = bars.filter((b) => !b.isFuture);
  const bestBar = validBars.reduce(
    (best, b) => (!best || b.percent > best.percent ? b : best),
    null
  );

  return {
    mode: 'month',
    granularity,
    bars,
    avgPercent: currentAgg.percent,
    totalDone: currentAgg.done,
    totalPossible: currentAgg.possible,
    delta,
    deltaLabel: 'vs last month',
    bestLabel:
      bestBar && bestBar.done > 0
        ? `${granularity === 'week' ? bestBar.label : `${formatShortMonth(monthIndex)} ${bestBar.label}`} · ${bestBar.percent}%`
        : '—',
    breakdown: computeActivityBreakdown(schedule, dates),
  };
}

export function getYearlyAnalytics(schedule, year) {
  const today = parseDateKey(getTodayKey());
  const allYearDates = [];
  const allPrevYearDates = [];

  const bars = Array.from({ length: 12 }, (_, mIdx) => {
    const monthDates = getMonthDates(year, mIdx);
    const prevMonthDates = getMonthDates(year - 1, mIdx);
    allYearDates.push(...monthDates);
    allPrevYearDates.push(...prevMonthDates);

    const isFuture =
      year > today.getFullYear() || (year === today.getFullYear() && mIdx > today.getMonth());
    const isCurrentMonth = year === today.getFullYear() && mIdx === today.getMonth();

    const agg = aggregateDates(schedule, monthDates, { excludeFuture: true });
    const prevAgg = aggregateDates(schedule, prevMonthDates, { excludeFuture: true });

    return {
      id: `${year}-${mIdx}`,
      label: formatShortMonth(mIdx),
      subLabel: '',
      fullTitle: `${new Date(year, mIdx, 1).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      })}`,
      percent: isFuture ? 0 : agg.percent,
      prevPercent: prevAgg.percent,
      done: agg.done,
      total: agg.possible,
      isToday: isCurrentMonth,
      isFuture,
      drillType: 'month',
      drillTarget: `${year}-${mIdx}`,
    };
  });

  const currentAgg = aggregateDates(schedule, allYearDates, { excludeFuture: true });
  const prevAgg = aggregateDates(schedule, allPrevYearDates, { excludeFuture: true });
  const delta = prevAgg.possible > 0 ? currentAgg.percent - prevAgg.percent : null;

  const validBars = bars.filter((b) => !b.isFuture);
  const bestBar = validBars.reduce(
    (best, b) => (!best || b.percent > best.percent ? b : best),
    null
  );

  return {
    mode: 'year',
    bars,
    avgPercent: currentAgg.percent,
    totalDone: currentAgg.done,
    totalPossible: currentAgg.possible,
    delta,
    deltaLabel: `vs ${year - 1}`,
    bestLabel: bestBar && bestBar.done > 0 ? `${bestBar.label} · ${bestBar.percent}%` : '—',
    breakdown: computeActivityBreakdown(schedule, allYearDates),
  };
}
