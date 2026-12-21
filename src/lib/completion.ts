import type {
  DailyActivity,
  DailyEvaluation,
  EnabledSections,
  FinancialTransaction,
} from '../types/database';
import { DEFAULT_ENABLED_SECTIONS } from '../types/database';

export interface SectionStatus {
  key: keyof EnabledSections;
  label: string;
  enabled: boolean;
  filled: boolean;
}

/**
 * BL-02: Daily Completion Percentage
 * Completion (%) = (Filled Sections / Total Enabled Sections) × 100%
 * Disabled sections are excluded from the denominator.
 */
export function calculateDailyCompletion(params: {
  evaluation: Partial<DailyEvaluation> | null;
  activitiesCount: number;
  habitsCompletedCount: number;
  transactionsCount: number;
  enabledSections?: EnabledSections;
}): { percentage: number; filledCount: number; totalEnabled: number; sections: SectionStatus[] } {
  const enabled = params.enabledSections ?? DEFAULT_ENABLED_SECTIONS;
  const ev = params.evaluation;

  const hasProductivity = Boolean(
    ev &&
      (ev.productivity_score !== null && ev.productivity_score !== undefined ||
        ev.main_priorities_completed?.trim() ||
        ev.most_productive_activity?.trim() ||
        ev.biggest_distraction?.trim() ||
        ev.productivity_notes?.trim())
  );

  const hasMood = Boolean(
    ev &&
      (ev.mood_score !== null && ev.mood_score !== undefined ||
        ev.energy_score !== null && ev.energy_score !== undefined ||
        ev.stress_score !== null && ev.stress_score !== undefined ||
        ev.emotional_notes?.trim())
  );

  const hasReflection = Boolean(
    ev &&
      (ev.grateful_for?.trim() ||
        ev.accomplishment_today?.trim() ||
        ev.could_do_better?.trim() ||
        ev.lesson_learned?.trim() ||
        ev.priority_tomorrow?.trim())
  );

  const sections: SectionStatus[] = [
    {
      key: 'activities',
      label: 'Aktivitas Harian',
      enabled: enabled.activities,
      filled: params.activitiesCount > 0,
    },
    {
      key: 'productivity',
      label: 'Produktivitas',
      enabled: enabled.productivity,
      filled: hasProductivity,
    },
    {
      key: 'habits',
      label: 'Kebiasaan (Habits)',
      enabled: enabled.habits,
      filled: params.habitsCompletedCount > 0,
    },
    {
      key: 'mood',
      label: 'Mood & Energi',
      enabled: enabled.mood,
      filled: hasMood,
    },
    {
      key: 'financial',
      label: 'Keuangan',
      enabled: enabled.financial,
      filled: params.transactionsCount > 0,
    },
    {
      key: 'reflection',
      label: 'Syukur & Refleksi',
      enabled: enabled.reflection,
      filled: hasReflection,
    },
  ];

  const activeSections = sections.filter((s) => s.enabled);
  const totalEnabled = activeSections.length;
  const filledCount = activeSections.filter((s) => s.filled).length;
  const percentage = totalEnabled > 0 ? Math.round((filledCount / totalEnabled) * 100) : 0;

  return { percentage, filledCount, totalEnabled, sections };
}

export function summarizeActivities(activities: DailyActivity[]) {
  const total = activities.length;
  const completed = activities.filter((a) => a.is_completed).length;
  const pending = total - completed;
  return { total, completed, pending };
}

export function summarizeTransactions(transactions: FinancialTransaction[]) {
  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    const val = Number(t.amount) || 0;
    if (t.type === 'income') income += val;
    else expense += val;
  }
  return { income, expense, net: income - expense };
}
