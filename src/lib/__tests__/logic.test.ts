import { describe, it, expect } from 'vitest';
import { calculateDailyCompletion, summarizeTransactions } from '../completion';
import { calculateOverallStreakStats } from '../streaks';
import { toCsv } from '../utils';
import type { FinancialTransaction, Habit, HabitLog } from '../../types/database';

describe('BL-02: Daily Completion Percentage', () => {
  it('TC-01: allows partial evaluation (only mood filled)', () => {
    const result = calculateDailyCompletion({
      evaluation: { mood_score: 4 },
      activitiesCount: 0,
      habitsCompletedCount: 0,
      transactionsCount: 0,
    });
    expect(result.filledCount).toBe(1);
    expect(result.totalEnabled).toBe(6);
    expect(result.percentage).toBe(17);
  });

  it('excludes disabled sections from denominator', () => {
    const result = calculateDailyCompletion({
      evaluation: { mood_score: 5, grateful_for: 'Pagi yang tenang' },
      activitiesCount: 0,
      habitsCompletedCount: 0,
      transactionsCount: 0,
      enabledSections: {
        activities: false,
        productivity: false,
        habits: false,
        mood: true,
        financial: false,
        reflection: true,
      },
    });
    expect(result.filledCount).toBe(2);
    expect(result.totalEnabled).toBe(2);
    expect(result.percentage).toBe(100);
  });
});

describe('BL-03: Habit Tracking & Streak Rules', () => {
  const baseHabit: Habit = {
    id: 'h1',
    user_id: 'u1',
    name: 'Membaca 15 menit',
    description: null,
    category: 'Personal Development',
    color: '#A3B18A',
    scheduled_days: [1, 2, 3, 4, 5], // Mon–Fri only (Sat/Sun are rest days)
    start_date: '2026-12-14', // Monday
    is_active: true,
    sort_order: 0,
    created_at: '2026-12-14T00:00:00Z',
    updated_at: '2026-12-14T00:00:00Z',
  };

  const makeLog = (date: string, completed = true): HabitLog => ({
    id: `l-${date}`,
    user_id: 'u1',
    habit_id: 'h1',
    log_date: date,
    is_completed: completed,
    notes: null,
    created_at: `${date}T10:00:00Z`,
    updated_at: `${date}T10:00:00Z`,
  });

  it('TC-03: increments streak across consecutive scheduled days and preserves across rest days', () => {
    // 2026-12-14 Mon, 15 Tue, 16 Wed, 17 Thu, 18 Fri, (19 Sat, 20 Sun rest), 21 Mon
    const logs = [
      makeLog('2026-12-14'),
      makeLog('2026-12-15'),
      makeLog('2026-12-16'),
      makeLog('2026-12-17'),
      makeLog('2026-12-18'),
      makeLog('2026-12-21'),
    ];
    const stats = calculateOverallStreakStats([baseHabit], logs, '2026-12-21');
    expect(stats.currentStreak).toBe(6);
    expect(stats.longestStreak).toBe(6);
    expect(stats.todayRate).toBe(100);
  });

  it('TC-04: breaks streak when a past scheduled day is missed', () => {
    const logs = [
      makeLog('2026-12-14'),
      makeLog('2026-12-15'),
      // missed 2026-12-16 (Wed)
      makeLog('2026-12-17'),
      makeLog('2026-12-18'),
    ];
    const stats = calculateOverallStreakStats([baseHabit], logs, '2026-12-21');
    // Today (Mon 21) is still in progress so yesterday's streak (Thu 17 + Fri 18 = 2) stands
    expect(stats.currentStreak).toBe(2);
    expect(stats.longestStreak).toBe(2);
  });
});

describe('BL-05: Financial Tracking Calculation', () => {
  it('TC-05: computes exact net balance (income 100000 - expense 40000 = 60000)', () => {
    const txs: FinancialTransaction[] = [
      {
        id: 't1',
        user_id: 'u1',
        transaction_date: '2026-12-21',
        type: 'income',
        category: 'Freelance',
        amount: 100000,
        description: null,
        created_at: '',
        updated_at: '',
      },
      {
        id: 't2',
        user_id: 'u1',
        transaction_date: '2026-12-21',
        type: 'expense',
        category: 'Makanan & Minuman',
        amount: 40000,
        description: null,
        created_at: '',
        updated_at: '',
      },
    ];
    const summary = summarizeTransactions(txs);
    expect(summary.income).toBe(100000);
    expect(summary.expense).toBe(40000);
    expect(summary.net).toBe(60000);
  });
});

describe('CSV Export Helper', () => {
  it('escapes commas and double quotes properly', () => {
    const csv = toCsv([{ date: '2026-12-21', note: 'Senang, "tenang"' }]);
    expect(csv).toBe('date,note\n2026-12-21,"Senang, ""tenang"""');
  });
});
