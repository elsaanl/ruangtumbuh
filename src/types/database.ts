export type ActivityCategory =
  | 'Education / Learning'
  | 'Work / Career'
  | 'Personal Development'
  | 'Health / Fitness'
  | 'Business / Finance'
  | 'Social / Relationships'
  | 'Other';

export const ACTIVITY_CATEGORIES: ActivityCategory[] = [
  'Education / Learning',
  'Work / Career',
  'Personal Development',
  'Health / Fitness',
  'Business / Finance',
  'Social / Relationships',
  'Other',
];

export const CATEGORY_COLORS: Record<ActivityCategory, { bg: string; text: string; dot: string }> = {
  'Education / Learning': { bg: '#FBF4E2', text: '#8C6B23', dot: '#E9C982' },
  'Work / Career': { bg: '#F7ECE6', text: '#9A543C', dot: '#C77D63' },
  'Personal Development': { bg: '#EEF1E8', text: '#56643F', dot: '#A3B18A' },
  'Health / Fitness': { bg: '#E9F2EC', text: '#3F6B4E', dot: '#78A889' },
  'Business / Finance': { bg: '#F8EFE6', text: '#8A5D3B', dot: '#D99E6E' },
  'Social / Relationships': { bg: '#FAEDE8', text: '#9D5D49', dot: '#F2C6B4' },
  Other: { bg: '#F2EFEA', text: '#6D645B', dot: '#A89E93' },
};

export type GoalCategory =
  | 'Career'
  | 'Education'
  | 'Finance'
  | 'Health'
  | 'Personal Development'
  | 'Business'
  | 'Relationships'
  | 'Other';

export const GOAL_CATEGORIES: GoalCategory[] = [
  'Career',
  'Education',
  'Finance',
  'Health',
  'Personal Development',
  'Business',
  'Relationships',
  'Other',
];

export type GoalStatus = 'Not Started' | 'In Progress' | 'Completed' | 'Paused' | 'Cancelled';

export const GOAL_STATUSES: GoalStatus[] = [
  'Not Started',
  'In Progress',
  'Completed',
  'Paused',
  'Cancelled',
];

export type GoalPriority = 'low' | 'medium' | 'high';

export const FINANCIAL_CATEGORIES = {
  income: ['Gaji', 'Freelance', 'Bisnis', 'Investasi', 'Hadiah', 'Lainnya'],
  expense: [
    'Makanan & Minuman',
    'Transportasi',
    'Belanja',
    'Tagihan & Utilitas',
    'Kesehatan',
    'Pendidikan',
    'Hiburan',
    'Tabungan & Investasi',
    'Lainnya',
  ],
} as const;

export interface EnabledSections {
  activities: boolean;
  productivity: boolean;
  habits: boolean;
  mood: boolean;
  financial: boolean;
  reflection: boolean;
}

export const DEFAULT_ENABLED_SECTIONS: EnabledSections = {
  activities: true,
  productivity: true,
  habits: true,
  mood: true,
  financial: true,
  reflection: true,
};

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  id: string;
  user_id: string;
  enabled_sections: EnabledSections;
  currency: string;
  language: string;
  week_starts_on: 0 | 1;
  daily_reminder_time: string | null;
  browser_notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface DailyEvaluation {
  id: string;
  user_id: string;
  evaluation_date: string; // YYYY-MM-DD
  productivity_score: number | null;
  main_priorities_completed: string | null;
  most_productive_activity: string | null;
  biggest_distraction: string | null;
  productivity_notes: string | null;
  mood_score: number | null;
  energy_score: number | null;
  stress_score: number | null;
  emotional_notes: string | null;
  grateful_for: string | null;
  accomplishment_today: string | null;
  could_do_better: string | null;
  lesson_learned: string | null;
  priority_tomorrow: string | null;
  completion_percentage: number;
  created_at: string;
  updated_at: string;
}

export interface DailyActivity {
  id: string;
  user_id: string;
  evaluation_id: string | null;
  activity_date: string;
  title: string;
  category: ActivityCategory;
  is_completed: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  category: ActivityCategory;
  color: string;
  scheduled_days: number[]; // 0=Sun..6=Sat
  start_date: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  user_id: string;
  habit_id: string;
  log_date: string;
  is_completed: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinancialTransaction {
  id: string;
  user_id: string;
  transaction_date: string;
  type: 'income' | 'expense';
  category: string;
  amount: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuarterlyPlan {
  id: string;
  user_id: string;
  year: number;
  quarter: 1 | 2 | 3 | 4;
  title: string;
  theme: string | null;
  status: 'draft' | 'active' | 'completed' | 'archived';
  review_accomplishments: string | null;
  review_unachieved: string | null;
  review_obstacles: string | null;
  review_lessons: string | null;
  review_improvements: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  quarterly_plan_id: string;
  title: string;
  description: string | null;
  category: GoalCategory;
  target_outcome: string | null;
  starting_value: number | null;
  target_value: number | null;
  current_value: number | null;
  unit: string | null;
  deadline: string | null;
  priority: GoalPriority;
  progress_percentage: number;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface GoalMilestone {
  id: string;
  user_id: string;
  goal_id: string;
  parent_milestone_id: string | null;
  milestone_type: 'monthly' | 'weekly';
  title: string;
  description: string | null;
  month_number: number | null;
  week_number: number | null;
  due_date: string | null;
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  reminder_type: 'daily_evaluation' | 'habit' | 'quarterly_review' | 'custom';
  message: string | null;
  time_of_day: string;
  days_of_week: number[];
  is_enabled: boolean;
  last_notified_at: string | null;
  created_at: string;
  updated_at: string;
}
