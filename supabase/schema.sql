-- ============================================================================
-- RUANG TUMBUH — Personal Daily Reflection & Growth Dashboard
-- Supabase PostgreSQL Schema, Constraints, Indexes, Triggers & RLS Policies
-- ============================================================================
-- Run this entire script in Supabase Dashboard -> SQL Editor -> New Query.
-- All personal tables enforce Row Level Security (RLS) so each user can only
-- read, create, update, and delete their own records.
-- ============================================================================

-- Enable UUID generation (usually enabled by default in Supabase)
create extension if not exists "pgcrypto";

-- ============================================================================
-- HELPER TRIGGER: auto-update updated_at
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Sahabat Tumbuh',
  avatar_url text,
  bio text,
  timezone text not null default 'Asia/Jakarta',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- ============================================================================
-- 2. USER PREFERENCES
-- ============================================================================
create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  enabled_sections jsonb not null default '{"activities":true,"productivity":true,"habits":true,"mood":true,"financial":true,"reflection":true}'::jsonb,
  currency text not null default 'IDR',
  language text not null default 'id',
  week_starts_on smallint not null default 1 check (week_starts_on in (0, 1)),
  daily_reminder_time text default '20:30',
  browser_notifications_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

alter table public.user_preferences enable row level security;

create policy "user_preferences_select_own" on public.user_preferences
  for select using (auth.uid() = user_id);
create policy "user_preferences_insert_own" on public.user_preferences
  for insert with check (auth.uid() = user_id);
create policy "user_preferences_update_own" on public.user_preferences
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_preferences_delete_own" on public.user_preferences
  for delete using (auth.uid() = user_id);

-- Auto-create profile and preferences when a new auth user is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1), 'Sahabat Tumbuh')
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 3. DAILY EVALUATIONS
-- ============================================================================
create table if not exists public.daily_evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  evaluation_date date not null,
  -- Productivity (Section B)
  productivity_score smallint check (productivity_score between 1 and 10),
  main_priorities_completed text,
  most_productive_activity text,
  biggest_distraction text,
  productivity_notes text,
  -- Mood & Energy (Section D)
  mood_score smallint check (mood_score between 1 and 5),
  energy_score smallint check (energy_score between 1 and 5),
  stress_score smallint check (stress_score between 1 and 5),
  emotional_notes text,
  -- Gratitude & Reflection (Section F)
  grateful_for text,
  accomplishment_today text,
  could_do_better text,
  lesson_learned text,
  priority_tomorrow text,
  -- Metadata
  completion_percentage smallint not null default 0 check (completion_percentage between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, evaluation_date)
);

create index if not exists idx_daily_evaluations_user_date
  on public.daily_evaluations (user_id, evaluation_date desc);

create trigger trg_daily_evaluations_updated_at
  before update on public.daily_evaluations
  for each row execute function public.set_updated_at();

alter table public.daily_evaluations enable row level security;

create policy "daily_evaluations_select_own" on public.daily_evaluations
  for select using (auth.uid() = user_id);
create policy "daily_evaluations_insert_own" on public.daily_evaluations
  for insert with check (auth.uid() = user_id);
create policy "daily_evaluations_update_own" on public.daily_evaluations
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "daily_evaluations_delete_own" on public.daily_evaluations
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- 4. DAILY ACTIVITIES
-- ============================================================================
create table if not exists public.daily_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  evaluation_id uuid references public.daily_evaluations(id) on delete cascade,
  activity_date date not null,
  title text not null check (char_length(trim(title)) > 0),
  category text not null check (
    category in (
      'Education / Learning',
      'Work / Career',
      'Personal Development',
      'Health / Fitness',
      'Business / Finance',
      'Social / Relationships',
      'Other'
    )
  ),
  is_completed boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_daily_activities_user_date
  on public.daily_activities (user_id, activity_date desc);
create index if not exists idx_daily_activities_eval
  on public.daily_activities (evaluation_id);

create trigger trg_daily_activities_updated_at
  before update on public.daily_activities
  for each row execute function public.set_updated_at();

alter table public.daily_activities enable row level security;

create policy "daily_activities_select_own" on public.daily_activities
  for select using (auth.uid() = user_id);
create policy "daily_activities_insert_own" on public.daily_activities
  for insert with check (auth.uid() = user_id);
create policy "daily_activities_update_own" on public.daily_activities
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "daily_activities_delete_own" on public.daily_activities
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- 5. HABITS
-- ============================================================================
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  description text,
  category text not null default 'Personal Development' check (
    category in (
      'Education / Learning',
      'Work / Career',
      'Personal Development',
      'Health / Fitness',
      'Business / Finance',
      'Social / Relationships',
      'Other'
    )
  ),
  color text not null default '#A3B18A',
  -- Array of weekday numbers: 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  scheduled_days smallint[] not null default array[0,1,2,3,4,5,6]::smallint[],
  start_date date not null default current_date,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_habits_user_active
  on public.habits (user_id, is_active, sort_order);

create trigger trg_habits_updated_at
  before update on public.habits
  for each row execute function public.set_updated_at();

alter table public.habits enable row level security;

create policy "habits_select_own" on public.habits
  for select using (auth.uid() = user_id);
create policy "habits_insert_own" on public.habits
  for insert with check (auth.uid() = user_id);
create policy "habits_update_own" on public.habits
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "habits_delete_own" on public.habits
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- 6. HABIT LOGS
-- ============================================================================
create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  log_date date not null,
  is_completed boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

create index if not exists idx_habit_logs_user_date
  on public.habit_logs (user_id, log_date desc);
create index if not exists idx_habit_logs_habit_date
  on public.habit_logs (habit_id, log_date desc);

create trigger trg_habit_logs_updated_at
  before update on public.habit_logs
  for each row execute function public.set_updated_at();

alter table public.habit_logs enable row level security;

create policy "habit_logs_select_own" on public.habit_logs
  for select using (auth.uid() = user_id);
create policy "habit_logs_insert_own" on public.habit_logs
  for insert with check (auth.uid() = user_id);
create policy "habit_logs_update_own" on public.habit_logs
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "habit_logs_delete_own" on public.habit_logs
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- 7. FINANCIAL TRANSACTIONS
-- ============================================================================
create table if not exists public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_date date not null,
  type text not null check (type in ('income', 'expense')),
  category text not null,
  amount numeric(15, 2) not null check (amount > 0),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_financial_transactions_user_date
  on public.financial_transactions (user_id, transaction_date desc);
create index if not exists idx_financial_transactions_user_type
  on public.financial_transactions (user_id, type, transaction_date desc);

create trigger trg_financial_transactions_updated_at
  before update on public.financial_transactions
  for each row execute function public.set_updated_at();

alter table public.financial_transactions enable row level security;

create policy "financial_transactions_select_own" on public.financial_transactions
  for select using (auth.uid() = user_id);
create policy "financial_transactions_insert_own" on public.financial_transactions
  for insert with check (auth.uid() = user_id);
create policy "financial_transactions_update_own" on public.financial_transactions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "financial_transactions_delete_own" on public.financial_transactions
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- 8. QUARTERLY PLANS
-- ============================================================================
create table if not exists public.quarterly_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  year integer not null check (year between 2020 and 2100),
  quarter smallint not null check (quarter between 1 and 4),
  title text not null,
  theme text,
  status text not null default 'active' check (status in ('draft', 'active', 'completed', 'archived')),
  -- Quarterly Review Questions
  review_accomplishments text,
  review_unachieved text,
  review_obstacles text,
  review_lessons text,
  review_improvements text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, year, quarter)
);

create index if not exists idx_quarterly_plans_user_period
  on public.quarterly_plans (user_id, year desc, quarter desc);

create trigger trg_quarterly_plans_updated_at
  before update on public.quarterly_plans
  for each row execute function public.set_updated_at();

alter table public.quarterly_plans enable row level security;

create policy "quarterly_plans_select_own" on public.quarterly_plans
  for select using (auth.uid() = user_id);
create policy "quarterly_plans_insert_own" on public.quarterly_plans
  for insert with check (auth.uid() = user_id);
create policy "quarterly_plans_update_own" on public.quarterly_plans
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "quarterly_plans_delete_own" on public.quarterly_plans
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- 9. GOALS
-- ============================================================================
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quarterly_plan_id uuid not null references public.quarterly_plans(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  category text not null check (
    category in (
      'Career',
      'Education',
      'Finance',
      'Health',
      'Personal Development',
      'Business',
      'Relationships',
      'Other'
    )
  ),
  target_outcome text,
  starting_value numeric(15, 2),
  target_value numeric(15, 2),
  current_value numeric(15, 2),
  unit text,
  deadline date,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  progress_percentage smallint not null default 0 check (progress_percentage between 0 and 100),
  status text not null default 'Not Started' check (
    status in ('Not Started', 'In Progress', 'Completed', 'Paused', 'Cancelled')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_goals_user_plan
  on public.goals (user_id, quarterly_plan_id);
create index if not exists idx_goals_user_status
  on public.goals (user_id, status);

create trigger trg_goals_updated_at
  before update on public.goals
  for each row execute function public.set_updated_at();

alter table public.goals enable row level security;

create policy "goals_select_own" on public.goals
  for select using (auth.uid() = user_id);
create policy "goals_insert_own" on public.goals
  for insert with check (auth.uid() = user_id);
create policy "goals_update_own" on public.goals
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "goals_delete_own" on public.goals
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- 10. GOAL MILESTONES (Monthly Milestones & Weekly Action Steps)
-- ============================================================================
create table if not exists public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  parent_milestone_id uuid references public.goal_milestones(id) on delete cascade,
  milestone_type text not null check (milestone_type in ('monthly', 'weekly')),
  title text not null check (char_length(trim(title)) > 0),
  description text,
  month_number smallint check (month_number between 1 and 12),
  week_number smallint check (week_number between 1 and 5),
  due_date date,
  is_completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_goal_milestones_goal
  on public.goal_milestones (goal_id, milestone_type);
create index if not exists idx_goal_milestones_parent
  on public.goal_milestones (parent_milestone_id);

create trigger trg_goal_milestones_updated_at
  before update on public.goal_milestones
  for each row execute function public.set_updated_at();

alter table public.goal_milestones enable row level security;

create policy "goal_milestones_select_own" on public.goal_milestones
  for select using (auth.uid() = user_id);
create policy "goal_milestones_insert_own" on public.goal_milestones
  for insert with check (auth.uid() = user_id);
create policy "goal_milestones_update_own" on public.goal_milestones
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "goal_milestones_delete_own" on public.goal_milestones
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- 11. REMINDERS
-- ============================================================================
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  reminder_type text not null check (reminder_type in ('daily_evaluation', 'habit', 'quarterly_review', 'custom')),
  message text,
  time_of_day text not null default '20:30', -- HH:MM 24h format
  days_of_week smallint[] not null default array[0,1,2,3,4,5,6]::smallint[],
  is_enabled boolean not null default true,
  last_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reminders_user
  on public.reminders (user_id, is_enabled);

create trigger trg_reminders_updated_at
  before update on public.reminders
  for each row execute function public.set_updated_at();

alter table public.reminders enable row level security;

create policy "reminders_select_own" on public.reminders
  for select using (auth.uid() = user_id);
create policy "reminders_insert_own" on public.reminders
  for insert with check (auth.uid() = user_id);
create policy "reminders_update_own" on public.reminders
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "reminders_delete_own" on public.reminders
  for delete using (auth.uid() = user_id);
