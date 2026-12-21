import { useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  DEFAULT_ENABLED_SECTIONS,
  type EnabledSections,
  type Reminder,
  type UserPreferences,
} from '../types/database';
import { getErrorMessage } from '../lib/utils';

export function usePreferences() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setPreferences(null);
      setReminders([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [prefRes, remRes] = await Promise.all([
        supabase.from('user_preferences').select('*').eq('user_id', user.id).maybeSingle(),
        supabase.from('reminders').select('*').eq('user_id', user.id).order('time_of_day', { ascending: true }),
      ]);

      if (prefRes.error) throw prefRes.error;
      if (remRes.error) throw remRes.error;

      if (prefRes.data) {
        setPreferences(prefRes.data as UserPreferences);
      } else {
        const { data: created, error: createErr } = await supabase
          .from('user_preferences')
          .upsert({ user_id: user.id, enabled_sections: DEFAULT_ENABLED_SECTIONS })
          .select()
          .single();
        if (createErr) throw createErr;
        setPreferences(created as UserPreferences);
      }
      setReminders((remRes.data as Reminder[]) || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const updatePreferences = useCallback(
    async (patch: Partial<Pick<UserPreferences, 'enabled_sections' | 'currency' | 'week_starts_on' | 'daily_reminder_time' | 'browser_notifications_enabled'>>) => {
      if (!user) return { error: 'Pengguna belum login.' };
      const { data, error: err } = await supabase
        .from('user_preferences')
        .upsert({ user_id: user.id, ...patch }, { onConflict: 'user_id' })
        .select()
        .single();
      if (err) return { error: getErrorMessage(err) };
      setPreferences(data as UserPreferences);
      return { error: null };
    },
    [user]
  );

  const toggleSection = useCallback(
    async (section: keyof EnabledSections) => {
      const current = preferences?.enabled_sections ?? DEFAULT_ENABLED_SECTIONS;
      const next = { ...current, [section]: !current[section] };
      // Keep at least 1 section enabled
      if (!Object.values(next).some(Boolean)) {
        return { error: 'Minimal satu bagian evaluasi harus tetap aktif.' };
      }
      return updatePreferences({ enabled_sections: next });
    },
    [preferences, updatePreferences]
  );

  const createReminder = useCallback(
    async (input: Pick<Reminder, 'title' | 'reminder_type' | 'message' | 'time_of_day' | 'days_of_week'>) => {
      if (!user) return { error: 'Pengguna belum login.' };
      const { data, error: err } = await supabase
        .from('reminders')
        .insert({ ...input, user_id: user.id, is_enabled: true })
        .select()
        .single();
      if (err) return { error: getErrorMessage(err) };
      setReminders((prev) => [...prev, data as Reminder].sort((a, b) => a.time_of_day.localeCompare(b.time_of_day)));
      return { error: null };
    },
    [user]
  );

  const updateReminder = useCallback(
    async (id: string, patch: Partial<Reminder>) => {
      const { data, error: err } = await supabase
        .from('reminders')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (err) return { error: getErrorMessage(err) };
      setReminders((prev) => prev.map((r) => (r.id === id ? (data as Reminder) : r)));
      return { error: null };
    },
    []
  );

  const deleteReminder = useCallback(async (id: string) => {
    const { error: err } = await supabase.from('reminders').delete().eq('id', id);
    if (err) return { error: getErrorMessage(err) };
    setReminders((prev) => prev.filter((r) => r.id !== id));
    return { error: null };
  }, []);

  return {
    preferences,
    enabledSections: preferences?.enabled_sections ?? DEFAULT_ENABLED_SECTIONS,
    currency: preferences?.currency ?? 'IDR',
    reminders,
    loading,
    error,
    refresh: load,
    updatePreferences,
    toggleSection,
    createReminder,
    updateReminder,
    deleteReminder,
  };
}
