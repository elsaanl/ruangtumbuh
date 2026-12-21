import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { ActivityCategory, Habit, HabitLog } from '../types/database';
import { getErrorMessage, getLocalDateString, shiftDate } from '../lib/utils';
import {
  buildCompletedLogSet,
  calculateOverallStreakStats,
  getScheduledHabitsForDate,
} from '../lib/streaks';

export function useHabits(daysBack = 120) {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setHabits([]);
      setLogs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fromDate = shiftDate(getLocalDateString(), -daysBack);
      const [habitsRes, logsRes] = await Promise.all([
        supabase
          .from('habits')
          .select('*')
          .eq('user_id', user.id)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('habit_logs')
          .select('*')
          .eq('user_id', user.id)
          .gte('log_date', fromDate)
          .order('log_date', { ascending: false }),
      ]);

      if (habitsRes.error) throw habitsRes.error;
      if (logsRes.error) throw logsRes.error;

      setHabits((habitsRes.data as Habit[]) || []);
      setLogs((logsRes.data as HabitLog[]) || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user, daysBack]);

  useEffect(() => {
    load();
  }, [load]);

  const completedSet = useMemo(() => buildCompletedLogSet(logs), [logs]);

  const streakStats = useMemo(
    () => calculateOverallStreakStats(habits, logs, getLocalDateString()),
    [habits, logs]
  );

  const getScheduledForDate = useCallback(
    (dateStr: string) => getScheduledHabitsForDate(habits, dateStr),
    [habits]
  );

  const toggleHabitLog = useCallback(
    async (habitId: string, dateStr: string, nextCompleted: boolean) => {
      if (!user) return { error: 'Pengguna belum login.' };
      const { data, error: err } = await supabase
        .from('habit_logs')
        .upsert(
          {
            user_id: user.id,
            habit_id: habitId,
            log_date: dateStr,
            is_completed: nextCompleted,
          },
          { onConflict: 'habit_id,log_date' }
        )
        .select()
        .single();

      if (err) return { error: getErrorMessage(err) };

      const saved = data as HabitLog;
      setLogs((prev) => {
        const idx = prev.findIndex((l) => l.habit_id === habitId && l.log_date === dateStr);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = saved;
          return copy;
        }
        return [saved, ...prev];
      });
      return { error: null };
    },
    [user]
  );

  const createHabit = useCallback(
    async (input: {
      name: string;
      description?: string;
      category: ActivityCategory;
      color: string;
      scheduled_days: number[];
      start_date?: string;
    }) => {
      if (!user) return { error: 'Pengguna belum login.' };
      if (!input.name.trim()) return { error: 'Nama habit wajib diisi.' };
      if (input.scheduled_days.length === 0) return { error: 'Pilih minimal satu hari jadwal.' };

      const { data, error: err } = await supabase
        .from('habits')
        .insert({
          user_id: user.id,
          name: input.name.trim(),
          description: input.description?.trim() || null,
          category: input.category,
          color: input.color,
          scheduled_days: input.scheduled_days,
          start_date: input.start_date || getLocalDateString(),
          is_active: true,
          sort_order: habits.length,
        })
        .select()
        .single();

      if (err) return { error: getErrorMessage(err) };
      setHabits((prev) => [...prev, data as Habit]);
      return { error: null, data: data as Habit };
    },
    [user, habits.length]
  );

  const updateHabit = useCallback(
    async (id: string, patch: Partial<Pick<Habit, 'name' | 'description' | 'category' | 'color' | 'scheduled_days' | 'is_active'>>) => {
      const { data, error: err } = await supabase
        .from('habits')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (err) return { error: getErrorMessage(err) };
      setHabits((prev) => prev.map((h) => (h.id === id ? (data as Habit) : h)));
      return { error: null };
    },
    []
  );

  const deleteHabit = useCallback(async (id: string) => {
    const { error: err } = await supabase.from('habits').delete().eq('id', id);
    if (err) return { error: getErrorMessage(err) };
    setHabits((prev) => prev.filter((h) => h.id !== id));
    setLogs((prev) => prev.filter((l) => l.habit_id !== id));
    return { error: null };
  }, []);

  return {
    habits,
    logs,
    completedSet,
    streakStats,
    loading,
    error,
    refresh: load,
    getScheduledForDate,
    toggleHabitLog,
    createHabit,
    updateHabit,
    deleteHabit,
  };
}
