import type { Habit, HabitLog } from '../types/database';
import { getLocalDateString, parseLocalDate, shiftDate } from './utils';

export interface DailyHabitSummary {
  date: string;
  scheduledCount: number;
  completedCount: number;
  rate: number | null; // null if no habits scheduled
  isConsistentDay: boolean;
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  todayCompleted: number;
  todayScheduled: number;
  todayRate: number;
  weeklyRate: number;
  monthlyRate: number;
  totalConsistentDays: number;
}

/**
 * Returns habits that are active and scheduled on a given date (YYYY-MM-DD).
 * Respects BL-03 rules: days before habit start_date are not counted.
 */
export function getScheduledHabitsForDate(habits: Habit[], dateStr: string): Habit[] {
  const dayOfWeek = parseLocalDate(dateStr).getDay();
  return habits.filter(
    (h) =>
      h.is_active &&
      h.start_date <= dateStr &&
      Array.isArray(h.scheduled_days) &&
      h.scheduled_days.includes(dayOfWeek)
  );
}

/**
 * Build a quick lookup set for completed logs: `${habitId}:${logDate}`
 */
export function buildCompletedLogSet(logs: HabitLog[]): Set<string> {
  const set = new Set<string>();
  for (const log of logs) {
    if (log.is_completed) {
      set.add(`${log.habit_id}:${log.log_date}`);
    }
  }
  return set;
}

export function getDayHabitSummary(
  habits: Habit[],
  completedSet: Set<string>,
  dateStr: string
): DailyHabitSummary {
  const scheduled = getScheduledHabitsForDate(habits, dateStr);
  if (scheduled.length === 0) {
    return {
      date: dateStr,
      scheduledCount: 0,
      completedCount: 0,
      rate: null,
      isConsistentDay: false,
    };
  }
  const completedCount = scheduled.filter((h) => completedSet.has(`${h.id}:${dateStr}`)).length;
  const rate = Math.round((completedCount / scheduled.length) * 100);
  return {
    date: dateStr,
    scheduledCount: scheduled.length,
    completedCount,
    rate,
    isConsistentDay: completedCount === scheduled.length,
  };
}

/**
 * Calculate overall habit streaks following BL-03 rules:
 * - A day where all scheduled habits are completed counts as consistent.
 * - A missed scheduled day breaks the current streak.
 * - Days before a habit's creation (start_date) are not counted.
 * - Future days are never counted.
 * - Days with no scheduled habits do not break the streak.
 */
export function calculateOverallStreakStats(
  habits: Habit[],
  logs: HabitLog[],
  todayStr: string = getLocalDateString()
): StreakStats {
  const activeHabits = habits.filter((h) => h.is_active);
  const completedSet = buildCompletedLogSet(logs);

  const todaySummary = getDayHabitSummary(activeHabits, completedSet, todayStr);

  if (activeHabits.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      todayCompleted: 0,
      todayScheduled: 0,
      todayRate: 0,
      weeklyRate: 0,
      monthlyRate: 0,
      totalConsistentDays: 0,
    };
  }

  // Earliest start date across active habits
  const earliestStart = activeHabits
    .map((h) => h.start_date)
    .filter((d) => d <= todayStr)
    .sort()[0];

  if (!earliestStart) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      todayCompleted: todaySummary.completedCount,
      todayScheduled: todaySummary.scheduledCount,
      todayRate: todaySummary.rate ?? 0,
      weeklyRate: 0,
      monthlyRate: 0,
      totalConsistentDays: 0,
    };
  }

  // Iterate forward from earliestStart to todayStr to compute longestStreak and totalConsistentDays
  let longestStreak = 0;
  let runningStreak = 0;
  let totalConsistentDays = 0;

  let cursor = earliestStart;
  while (cursor <= todayStr) {
    const summary = getDayHabitSummary(activeHabits, completedSet, cursor);
    if (summary.scheduledCount > 0) {
      if (summary.isConsistentDay) {
        runningStreak += 1;
        totalConsistentDays += 1;
        if (runningStreak > longestStreak) longestStreak = runningStreak;
      } else if (cursor < todayStr) {
        // Missed past scheduled day breaks streak
        runningStreak = 0;
      }
      // If today is not yet completed, don't reset runningStreak yet until day ends
    }
    cursor = shiftDate(cursor, 1);
  }

  // Compute currentStreak walking backward from today
  let currentStreak = 0;
  let backCursor = todayStr;
  while (backCursor >= earliestStart) {
    const summary = getDayHabitSummary(activeHabits, completedSet, backCursor);
    if (summary.scheduledCount === 0) {
      // Rest day does not break streak
      backCursor = shiftDate(backCursor, -1);
      continue;
    }
    if (summary.isConsistentDay) {
      currentStreak += 1;
      backCursor = shiftDate(backCursor, -1);
      continue;
    }
    // Today still in progress doesn't break yesterday's streak
    if (backCursor === todayStr) {
      backCursor = shiftDate(backCursor, -1);
      continue;
    }
    break;
  }

  // Weekly & Monthly completion rates (only counting scheduled habits)
  const calcPeriodRate = (days: number): number => {
    let scheduledTotal = 0;
    let completedTotal = 0;
    for (let i = 0; i < days; i++) {
      const dateStr = shiftDate(todayStr, -i);
      if (dateStr < earliestStart) break;
      const s = getDayHabitSummary(activeHabits, completedSet, dateStr);
      scheduledTotal += s.scheduledCount;
      completedTotal += s.completedCount;
    }
    return scheduledTotal > 0 ? Math.round((completedTotal / scheduledTotal) * 100) : 0;
  };

  return {
    currentStreak,
    longestStreak,
    todayCompleted: todaySummary.completedCount,
    todayScheduled: todaySummary.scheduledCount,
    todayRate: todaySummary.rate ?? 0,
    weeklyRate: calcPeriodRate(7),
    monthlyRate: calcPeriodRate(30),
    totalConsistentDays,
  };
}

/**
 * Calculate completion stats for a single habit.
 */
export function calculateSingleHabitStats(
  habit: Habit,
  logs: HabitLog[],
  todayStr: string = getLocalDateString()
): { currentStreak: number; longestStreak: number; rate30: number; completedCount: number } {
  const habitLogs = logs.filter((l) => l.habit_id === habit.id && l.is_completed);
  const completedSet = new Set(habitLogs.map((l) => l.log_date));
  const start = habit.start_date <= todayStr ? habit.start_date : todayStr;

  let longestStreak = 0;
  let running = 0;
  let cursor = start;
  while (cursor <= todayStr) {
    const dow = parseLocalDate(cursor).getDay();
    if (habit.scheduled_days.includes(dow)) {
      if (completedSet.has(cursor)) {
        running += 1;
        if (running > longestStreak) longestStreak = running;
      } else if (cursor < todayStr) {
        running = 0;
      }
    }
    cursor = shiftDate(cursor, 1);
  }

  let currentStreak = 0;
  let back = todayStr;
  while (back >= start) {
    const dow = parseLocalDate(back).getDay();
    if (!habit.scheduled_days.includes(dow)) {
      back = shiftDate(back, -1);
      continue;
    }
    if (completedSet.has(back)) {
      currentStreak += 1;
      back = shiftDate(back, -1);
      continue;
    }
    if (back === todayStr) {
      back = shiftDate(back, -1);
      continue;
    }
    break;
  }

  let scheduled30 = 0;
  let completed30 = 0;
  for (let i = 0; i < 30; i++) {
    const d = shiftDate(todayStr, -i);
    if (d < start) break;
    const dow = parseLocalDate(d).getDay();
    if (habit.scheduled_days.includes(dow)) {
      scheduled30 += 1;
      if (completedSet.has(d)) completed30 += 1;
    }
  }

  return {
    currentStreak,
    longestStreak,
    rate30: scheduled30 > 0 ? Math.round((completed30 / scheduled30) * 100) : 0,
    completedCount: habitLogs.length,
  };
}
