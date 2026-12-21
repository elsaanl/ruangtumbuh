import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Save,
  Sparkles,
  Wallet,
  Heart,
  Zap,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Gauge,
  Flame,
  BookOpen,
  ClipboardCheck,
  Loader2,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useHabits } from '../hooks/useHabits';
import { usePreferences } from '../hooks/usePreferences';
import {
  ACTIVITY_CATEGORIES,
  CATEGORY_COLORS,
  FINANCIAL_CATEGORIES,
  type ActivityCategory,
  type DailyActivity,
  type DailyEvaluation,
  type FinancialTransaction,
} from '../types/database';
import {
  formatCurrency,
  formatDateID,
  getErrorMessage,
  getLocalDateString,
  shiftDate,
} from '../lib/utils';
import {
  calculateDailyCompletion,
  summarizeActivities,
  summarizeTransactions,
} from '../lib/completion';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Field';
import { Badge, ConfirmDialog, LoadingState, ProgressBar } from '../components/ui/Primitives';

type EvaluationFormState = {
  productivity_score: number | null;
  main_priorities_completed: string;
  most_productive_activity: string;
  biggest_distraction: string;
  productivity_notes: string;
  mood_score: number | null;
  energy_score: number | null;
  stress_score: number | null;
  emotional_notes: string;
  grateful_for: string;
  accomplishment_today: string;
  could_do_better: string;
  lesson_learned: string;
  priority_tomorrow: string;
};

const EMPTY_FORM: EvaluationFormState = {
  productivity_score: null,
  main_priorities_completed: '',
  most_productive_activity: '',
  biggest_distraction: '',
  productivity_notes: '',
  mood_score: null,
  energy_score: null,
  stress_score: null,
  emotional_notes: '',
  grateful_for: '',
  accomplishment_today: '',
  could_do_better: '',
  lesson_learned: '',
  priority_tomorrow: '',
};

const MOOD_OPTIONS = [
  { value: 1, emoji: '😔', label: 'Berat' },
  { value: 2, emoji: '😕', label: 'Kurang' },
  { value: 3, emoji: '😐', label: 'Netral' },
  { value: 4, emoji: '🙂', label: 'Baik' },
  { value: 5, emoji: '😊', label: 'Sangat Baik' },
];

const ENERGY_OPTIONS = [
  { value: 1, label: 'Sangat Lelah' },
  { value: 2, label: 'Rendah' },
  { value: 3, label: 'Cukup' },
  { value: 4, label: 'Berenergi' },
  { value: 5, label: 'Penuh' },
];

const STRESS_OPTIONS = [
  { value: 1, label: 'Tenang' },
  { value: 2, label: 'Ringan' },
  { value: 3, label: 'Sedang' },
  { value: 4, label: 'Tinggi' },
  { value: 5, label: 'Sangat Tinggi' },
];

export function EvaluationPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { enabledSections, currency } = usePreferences();
  const { completedSet, getScheduledForDate, toggleHabitLog } = useHabits(90);
  const [searchParams, setSearchParams] = useSearchParams();

  const today = useMemo(() => getLocalDateString(), []);
  const selectedDate = searchParams.get('date') || today;

  const [form, setForm] = useState<EvaluationFormState>(EMPTY_FORM);
  const [evaluationId, setEvaluationId] = useState<string | null>(null);
  const [activities, setActivities] = useState<DailyActivity[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Add Activity Form
  const [newActTitle, setNewActTitle] = useState('');
  const [newActCategory, setNewActCategory] = useState<ActivityCategory>('Personal Development');
  const [newActCompleted, setNewActCompleted] = useState(true);
  const [newActNotes, setNewActNotes] = useState('');
  const [addingActivity, setAddingActivity] = useState(false);

  // Add Transaction Form
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txCategory, setTxCategory] = useState<string>(FINANCIAL_CATEGORIES.expense[0]);
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [addingTx, setAddingTx] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'activity' | 'transaction'; id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isHydratingRef = useRef(true);
  const autosaveTimerRef = useRef<number | null>(null);

  const loadData = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    isHydratingRef.current = true;
    setLoading(true);
    setSaveState('idle');
    try {
      const [evalRes, actRes, txRes] = await Promise.all([
        supabase
          .from('daily_evaluations')
          .select('*')
          .eq('user_id', user.id)
          .eq('evaluation_date', selectedDate)
          .maybeSingle(),
        supabase
          .from('daily_activities')
          .select('*')
          .eq('user_id', user.id)
          .eq('activity_date', selectedDate)
          .order('created_at', { ascending: true }),
        supabase
          .from('financial_transactions')
          .select('*')
          .eq('user_id', user.id)
          .eq('transaction_date', selectedDate)
          .order('created_at', { ascending: true }),
      ]);

      if (evalRes.error) throw evalRes.error;
      if (actRes.error) throw actRes.error;
      if (txRes.error) throw txRes.error;

      const ev = evalRes.data as DailyEvaluation | null;
      if (ev) {
        setEvaluationId(ev.id);
        setForm({
          productivity_score: ev.productivity_score,
          main_priorities_completed: ev.main_priorities_completed || '',
          most_productive_activity: ev.most_productive_activity || '',
          biggest_distraction: ev.biggest_distraction || '',
          productivity_notes: ev.productivity_notes || '',
          mood_score: ev.mood_score,
          energy_score: ev.energy_score,
          stress_score: ev.stress_score,
          emotional_notes: ev.emotional_notes || '',
          grateful_for: ev.grateful_for || '',
          accomplishment_today: ev.accomplishment_today || '',
          could_do_better: ev.could_do_better || '',
          lesson_learned: ev.lesson_learned || '',
          priority_tomorrow: ev.priority_tomorrow || '',
        });
      } else {
        setEvaluationId(null);
        setForm(EMPTY_FORM);
      }

      setActivities((actRes.data as DailyActivity[]) || []);
      setTransactions((txRes.data as FinancialTransaction[]) || []);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
      window.setTimeout(() => {
        isHydratingRef.current = false;
      }, 150);
    }
  }, [user, selectedDate, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Update default category when txType changes
  useEffect(() => {
    setTxCategory(FINANCIAL_CATEGORIES[txType][0]);
  }, [txType]);

  const scheduledHabits = useMemo(
    () => getScheduledForDate(selectedDate),
    [getScheduledForDate, selectedDate]
  );

  const completedHabitsCount = useMemo(
    () => scheduledHabits.filter((h) => completedSet.has(`${h.id}:${selectedDate}`)).length,
    [scheduledHabits, completedSet, selectedDate]
  );

  const completion = useMemo(
    () =>
      calculateDailyCompletion({
        evaluation: form,
        activitiesCount: activities.length,
        habitsCompletedCount: completedHabitsCount,
        transactionsCount: transactions.length,
        enabledSections,
      }),
    [form, activities.length, completedHabitsCount, transactions.length, enabledSections]
  );

  const activitySummary = useMemo(() => summarizeActivities(activities), [activities]);
  const finSummary = useMemo(() => summarizeTransactions(transactions), [transactions]);

  const saveEvaluation = useCallback(
    async (silent = false) => {
      if (!user || !isSupabaseConfigured) return;

      // Validation guard (TC-02 boundary checks)
      if (form.productivity_score !== null && (form.productivity_score < 1 || form.productivity_score > 10)) {
        showToast('Nilai produktivitas harus antara 1 hingga 10.', 'error');
        return;
      }
      if (form.mood_score !== null && (form.mood_score < 1 || form.mood_score > 5)) {
        showToast('Nilai mood harus antara 1 hingga 5.', 'error');
        return;
      }

      setSaveState('saving');
      try {
        const payload = {
          user_id: user.id,
          evaluation_date: selectedDate,
          productivity_score: form.productivity_score,
          main_priorities_completed: form.main_priorities_completed.trim() || null,
          most_productive_activity: form.most_productive_activity.trim() || null,
          biggest_distraction: form.biggest_distraction.trim() || null,
          productivity_notes: form.productivity_notes.trim() || null,
          mood_score: form.mood_score,
          energy_score: form.energy_score,
          stress_score: form.stress_score,
          emotional_notes: form.emotional_notes.trim() || null,
          grateful_for: form.grateful_for.trim() || null,
          accomplishment_today: form.accomplishment_today.trim() || null,
          could_do_better: form.could_do_better.trim() || null,
          lesson_learned: form.lesson_learned.trim() || null,
          priority_tomorrow: form.priority_tomorrow.trim() || null,
          completion_percentage: completion.percentage,
        };

        const { data, error } = await supabase
          .from('daily_evaluations')
          .upsert(payload, { onConflict: 'user_id,evaluation_date' })
          .select()
          .single();

        if (error) throw error;
        setEvaluationId((data as DailyEvaluation).id);
        setSaveState('saved');
        setLastSavedAt(
          new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
        );
        if (!silent) {
          showToast('Evaluasi berhasil disimpan ke database.', 'success');
        }
      } catch (err) {
        setSaveState('error');
        showToast(getErrorMessage(err), 'error');
      }
    },
    [user, selectedDate, form, completion.percentage, showToast]
  );

  // Debounced autosave (never lies about saved state—only sets 'saved' after Supabase resolves)
  useEffect(() => {
    if (isHydratingRef.current || loading) return;
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      saveEvaluation(true);
    }, 1200);
    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [form, saveEvaluation, loading]);

  const changeDate = (nextDate: string) => {
    setSearchParams({ date: nextDate });
  };

  // Activity handlers
  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newActTitle.trim()) {
      showToast('Judul aktivitas wajib diisi.', 'error');
      return;
    }
    setAddingActivity(true);
    try {
      const { data, error } = await supabase
        .from('daily_activities')
        .insert({
          user_id: user.id,
          evaluation_id: evaluationId,
          activity_date: selectedDate,
          title: newActTitle.trim(),
          category: newActCategory,
          is_completed: newActCompleted,
          notes: newActNotes.trim() || null,
        })
        .select()
        .single();
      if (error) throw error;
      setActivities((prev) => [...prev, data as DailyActivity]);
      setNewActTitle('');
      setNewActNotes('');
      showToast('Aktivitas ditambahkan.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setAddingActivity(false);
    }
  };

  const handleToggleActivity = async (act: DailyActivity) => {
    const next = !act.is_completed;
    const { data, error } = await supabase
      .from('daily_activities')
      .update({ is_completed: next })
      .eq('id', act.id)
      .select()
      .single();
    if (error) {
      showToast(getErrorMessage(error), 'error');
      return;
    }
    setActivities((prev) => prev.map((a) => (a.id === act.id ? (data as DailyActivity) : a)));
  };

  // Transaction handlers
  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const numericAmount = Number(txAmount);
    if (!numericAmount || numericAmount <= 0) {
      showToast('Jumlah transaksi harus lebih dari 0.', 'error');
      return;
    }
    setAddingTx(true);
    try {
      const { data, error } = await supabase
        .from('financial_transactions')
        .insert({
          user_id: user.id,
          transaction_date: selectedDate,
          type: txType,
          category: txCategory,
          amount: numericAmount,
          description: txDesc.trim() || null,
        })
        .select()
        .single();
      if (error) throw error;
      setTransactions((prev) => [...prev, data as FinancialTransaction]);
      setTxAmount('');
      setTxDesc('');
      showToast('Transaksi keuangan tersimpan.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setAddingTx(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const table = deleteTarget.type === 'activity' ? 'daily_activities' : 'financial_transactions';
      const { error } = await supabase.from(table).delete().eq('id', deleteTarget.id);
      if (error) throw error;
      if (deleteTarget.type === 'activity') {
        setActivities((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      } else {
        setTransactions((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      }
      showToast('Data berhasil dihapus.', 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingState message="Memuat evaluasi harian..." />;
  }

  return (
    <div className="space-y-6">
      {/* Top Header with Date Switcher & Save Status */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-serif-heading text-2xl sm:text-3xl font-semibold text-[#403831]">
            Evaluasi Harian
          </h2>
          <p className="text-sm text-[#897F75] mt-0.5">
            Isi seperlunya saja — evaluasi parsial selalu diperbolehkan dan tersimpan otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-white border border-[#EAE3DA] rounded-xl p-1">
            <button
              type="button"
              onClick={() => changeDate(shiftDate(selectedDate, -1))}
              className="p-1.5 rounded-lg text-[#897F75] hover:bg-[#FAF7F2] hover:text-[#403831] cursor-pointer"
              aria-label="Hari sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && changeDate(e.target.value)}
              className="text-xs font-medium text-[#403831] px-2 py-1 bg-transparent focus:outline-none cursor-pointer"
              aria-label="Pilih tanggal evaluasi"
            />
            <button
              type="button"
              onClick={() => changeDate(shiftDate(selectedDate, 1))}
              className="p-1.5 rounded-lg text-[#897F75] hover:bg-[#FAF7F2] hover:text-[#403831] cursor-pointer"
              aria-label="Hari berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {selectedDate !== today && (
            <Button variant="outline" size="sm" onClick={() => changeDate(today)}>
              Hari Ini
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => saveEvaluation(false)}
            loading={saveState === 'saving'}
            icon={<Save className="w-3.5 h-3.5" />}
          >
            Simpan
          </Button>
        </div>
      </div>

      {/* Completion Bar & Autosave Banner */}
      <Card padding="sm" className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#403831]">
              {formatDateID(selectedDate)}
            </span>
            <span className="font-semibold text-[#C77D63]">
              {completion.percentage}% selesai ({completion.filledCount}/{completion.totalEnabled})
            </span>
          </div>
          <ProgressBar value={completion.percentage} color="#C77D63" height="sm" />
        </div>
        <div className="flex items-center gap-1.5 text-xs shrink-0">
          {saveState === 'saving' && (
            <span className="text-[#897F75] inline-flex items-center gap-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Menyimpan...
            </span>
          )}
          {saveState === 'saved' && (
            <span className="text-[#56643F] inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Tersimpan {lastSavedAt ? `(${lastSavedAt})` : ''}
            </span>
          )}
          {saveState === 'error' && (
            <span className="text-[#B85C4F] inline-flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> Gagal menyimpan
            </span>
          )}
        </div>
      </Card>

      {/* A. Daily Activities */}
      <Card id="section-activities">
        <CardHeader
          title="A. Aktivitas Harian"
          subtitle="Catat aktivitas yang selesai maupun belum selesai beserta kategorinya."
          icon={<ListChecks className="w-4 h-4" />}
          action={
            <Badge className="bg-[#FAF7F2] text-[#403831] border border-[#EAE3DA]">
              {activitySummary.completed}/{activitySummary.total} selesai
            </Badge>
          }
        />

        <form onSubmit={handleAddActivity} className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
          <div className="md:col-span-5">
            <Input
              placeholder="Contoh: Belajar TypeScript 45 menit"
              value={newActTitle}
              onChange={(e) => setNewActTitle(e.target.value)}
            />
          </div>
          <div className="md:col-span-3">
            <Select
              value={newActCategory}
              onChange={(e) => setNewActCategory(e.target.value as ActivityCategory)}
            >
              {ACTIVITY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-2 flex items-center">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#403831] cursor-pointer">
              <input
                type="checkbox"
                checked={newActCompleted}
                onChange={(e) => setNewActCompleted(e.target.checked)}
                className="w-4 h-4 accent-[#A3B18A] rounded"
              />
              Selesai
            </label>
          </div>
          <div className="md:col-span-2">
            <Button type="submit" loading={addingActivity} className="w-full" size="md" icon={<Plus className="w-4 h-4" />}>
              Tambah
            </Button>
          </div>
          <div className="md:col-span-12">
            <Input
              placeholder="Catatan opsional..."
              value={newActNotes}
              onChange={(e) => setNewActNotes(e.target.value)}
            />
          </div>
        </form>

        {activities.length === 0 ? (
          <p className="text-xs text-[#897F75] text-center py-4">
            Belum ada aktivitas tercatat untuk tanggal ini.
          </p>
        ) : (
          <div className="space-y-2">
            {activities.map((act) => {
              const catColor = CATEGORY_COLORS[act.category] || CATEGORY_COLORS.Other;
              return (
                <div
                  key={act.id}
                  className="flex items-start gap-3 p-3 rounded-xl border border-[#EAE3DA] bg-white hover:bg-[#FAF7F2]/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleActivity(act)}
                    className="mt-0.5 cursor-pointer shrink-0"
                    aria-label={act.is_completed ? 'Tandai belum selesai' : 'Tandai selesai'}
                  >
                    {act.is_completed ? (
                      <CheckCircle2 className="w-5 h-5 text-[#6B804F]" />
                    ) : (
                      <Circle className="w-5 h-5 text-[#C7BCB0]" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-medium ${
                          act.is_completed ? 'line-through text-[#897F75]' : 'text-[#403831]'
                        }`}
                      >
                        {act.title}
                      </span>
                      <Badge style={{ backgroundColor: catColor.bg, color: catColor.text }}>
                        {act.category}
                      </Badge>
                    </div>
                    {act.notes && <p className="text-xs text-[#897F75] mt-1">{act.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ type: 'activity', id: act.id, label: act.title })}
                    className="p-1.5 rounded-lg text-[#897F75] hover:text-[#B85C4F] hover:bg-[#F9EAE7] cursor-pointer"
                    aria-label="Hapus aktivitas"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* B. Productivity */}
      <Card id="section-productivity">
        <CardHeader
          title="B. Produktivitas"
          subtitle="Nilai fokus hari ini pada skala 1–10 beserta refleksi singkat."
          icon={<Gauge className="w-4 h-4" />}
        />
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#403831]">Skor Produktivitas (1–10)</span>
              <span className="text-lg font-bold text-[#C77D63]">
                {form.productivity_score ?? 'Belum dinilai'}
              </span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      productivity_score: prev.productivity_score === n ? null : n,
                    }))
                  }
                  className={`py-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                    form.productivity_score === n
                      ? 'bg-[#C77D63] text-white border-[#C77D63] shadow-xs'
                      : 'bg-white text-[#403831] border-[#EAE3DA] hover:border-[#C77D63]/50'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Prioritas utama yang selesai"
              placeholder="Contoh: Menyelesaikan laporan bulanan"
              value={form.main_priorities_completed}
              onChange={(e) => setForm((p) => ({ ...p, main_priorities_completed: e.target.value }))}
            />
            <Input
              label="Aktivitas paling produktif"
              placeholder="Contoh: Deep work pagi 08.00–10.00"
              value={form.most_productive_activity}
              onChange={(e) => setForm((p) => ({ ...p, most_productive_activity: e.target.value }))}
            />
            <Input
              label="Distraksi terbesar"
              placeholder="Contoh: Notifikasi media sosial"
              value={form.biggest_distraction}
              onChange={(e) => setForm((p) => ({ ...p, biggest_distraction: e.target.value }))}
            />
            <Input
              label="Catatan produktivitas (opsional)"
              placeholder="Hal lain yang ingin diingat..."
              value={form.productivity_notes}
              onChange={(e) => setForm((p) => ({ ...p, productivity_notes: e.target.value }))}
            />
          </div>
        </div>
      </Card>

      {/* C. Habit Tracking */}
      <Card id="section-habits">
        <CardHeader
          title="C. Habit Tracking"
          subtitle="Centang kebiasaan terjadwal untuk tanggal ini."
          icon={<Flame className="w-4 h-4" />}
          action={
            <Badge className="bg-[#EEF1E8] text-[#56643F]">
              {completedHabitsCount}/{scheduledHabits.length} selesai
            </Badge>
          }
        />
        {scheduledHabits.length === 0 ? (
          <p className="text-xs text-[#897F75] py-3">
            Tidak ada kebiasaan terjadwal pada tanggal ini. Kamu bisa menambahkan habit di menu Habit &amp; Streak.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {scheduledHabits.map((habit) => {
              const done = completedSet.has(`${habit.id}:${selectedDate}`);
              return (
                <button
                  key={habit.id}
                  type="button"
                  onClick={async () => {
                    const res = await toggleHabitLog(habit.id, selectedDate, !done);
                    if (res.error) showToast(res.error, 'error');
                  }}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    done
                      ? 'bg-[#EEF1E8]/70 border-[#A3B18A]/60'
                      : 'bg-[#FAF7F2]/60 border-[#EAE3DA] hover:bg-white'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-5 h-5 text-[#6B804F] shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#C7BCB0] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        done ? 'line-through text-[#6E7A5B]' : 'text-[#403831]'
                      }`}
                    >
                      {habit.name}
                    </p>
                    <p className="text-[10px] text-[#897F75] truncate">{habit.category}</p>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: habit.color }} />
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* D. Mood & Energy */}
      <Card id="section-mood">
        <CardHeader
          title="D. Mood, Energi & Stres"
          subtitle="Pantau kondisi emosionalmu dengan cepat (skala 1–5)."
          icon={<Heart className="w-4 h-4" />}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
          {/* Mood */}
          <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA] space-y-2.5">
            <span className="text-xs font-semibold text-[#403831] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C77D63]" /> Mood
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, mood_score: p.mood_score === m.value ? null : m.value }))}
                  className={`flex flex-col items-center gap-1 py-2 rounded-xl border text-[10px] font-medium transition-all cursor-pointer ${
                    form.mood_score === m.value
                      ? 'bg-[#F7ECE6] border-[#C77D63] text-[#9A543C]'
                      : 'bg-white border-[#EAE3DA] text-[#897F75] hover:border-[#C77D63]/40'
                  }`}
                >
                  <span className="text-lg">{m.emoji}</span>
                  <span>{m.value}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Energy */}
          <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA] space-y-2.5">
            <span className="text-xs font-semibold text-[#403831] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#B8892E]" /> Energi
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {ENERGY_OPTIONS.map((e) => (
                <button
                  key={e.value}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, energy_score: p.energy_score === e.value ? null : e.value }))}
                  title={e.label}
                  className={`py-3 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                    form.energy_score === e.value
                      ? 'bg-[#FBF4E2] border-[#E9C982] text-[#8C6B23]'
                      : 'bg-white border-[#EAE3DA] text-[#897F75] hover:border-[#E9C982]'
                  }`}
                >
                  {e.value}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-[#897F75]">
              {form.energy_score ? ENERGY_OPTIONS.find((x) => x.value === form.energy_score)?.label : '1 = Lelah, 5 = Penuh'}
            </p>
          </div>

          {/* Stress */}
          <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA] space-y-2.5">
            <span className="text-xs font-semibold text-[#403831] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-[#A3B18A]" /> Tingkat Stres
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {STRESS_OPTIONS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, stress_score: p.stress_score === s.value ? null : s.value }))}
                  title={s.label}
                  className={`py-3 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                    form.stress_score === s.value
                      ? 'bg-[#EEF1E8] border-[#A3B18A] text-[#4C5939]'
                      : 'bg-white border-[#EAE3DA] text-[#897F75] hover:border-[#A3B18A]'
                  }`}
                >
                  {s.value}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-[#897F75]">
              {form.stress_score ? STRESS_OPTIONS.find((x) => x.value === form.stress_score)?.label : '1 = Tenang, 5 = Tinggi'}
            </p>
          </div>
        </div>
        <Textarea
          label="Catatan kondisi emosional (opsional)"
          placeholder="Ceritakan singkat apa yang memengaruhi mood atau energimu hari ini..."
          value={form.emotional_notes}
          onChange={(e) => setForm((p) => ({ ...p, emotional_notes: e.target.value }))}
          rows={2}
        />
      </Card>

      {/* E. Financial Tracking */}
      <Card id="section-financial">
        <CardHeader
          title="E. Keuangan Harian"
          subtitle="Catat pemasukan dan pengeluaran untuk menghitung saldo bersih harian."
          icon={<Wallet className="w-4 h-4" />}
        />

        {/* Daily Financial Summary */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="p-3 rounded-xl bg-[#EEF1E8]/60 border border-[#A3B18A]/35">
            <p className="text-[11px] text-[#56643F]">Pemasukan</p>
            <p className="text-sm sm:text-base font-bold text-[#403831] mt-0.5 truncate">
              {formatCurrency(finSummary.income, currency)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F9EAE7]/70 border border-[#B85C4F]/25">
            <p className="text-[11px] text-[#9E4539]">Pengeluaran</p>
            <p className="text-sm sm:text-base font-bold text-[#403831] mt-0.5 truncate">
              {formatCurrency(finSummary.expense, currency)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
            <p className="text-[11px] text-[#897F75]">Saldo Bersih</p>
            <p
              className={`text-sm sm:text-base font-bold mt-0.5 truncate ${
                finSummary.net >= 0 ? 'text-[#4C5939]' : 'text-[#9E4539]'
              }`}
            >
              {formatCurrency(finSummary.net, currency)}
            </p>
          </div>
        </div>

        <form onSubmit={handleAddTransaction} className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
          <div className="md:col-span-2">
            <Select value={txType} onChange={(e) => setTxType(e.target.value as 'income' | 'expense')}>
              <option value="expense">Pengeluaran</option>
              <option value="income">Pemasukan</option>
            </Select>
          </div>
          <div className="md:col-span-3">
            <Select value={txCategory} onChange={(e) => setTxCategory(e.target.value)}>
              {FINANCIAL_CATEGORIES[txType].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-3">
            <Input
              type="number"
              min="1"
              step="any"
              placeholder="Jumlah (contoh: 40000)"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <Input
              placeholder="Keterangan"
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" loading={addingTx} className="w-full" icon={<Plus className="w-4 h-4" />}>
              Catat
            </Button>
          </div>
        </form>

        {transactions.length === 0 ? (
          <p className="text-xs text-[#897F75] text-center py-3">Belum ada transaksi keuangan pada tanggal ini.</p>
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[#EAE3DA] bg-white"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      className={
                        tx.type === 'income'
                          ? 'bg-[#EEF1E8] text-[#4C5939]'
                          : 'bg-[#F9EAE7] text-[#9E4539]'
                      }
                    >
                      {tx.type === 'income' ? 'Masuk' : 'Keluar'}
                    </Badge>
                    <span className="text-sm font-medium text-[#403831]">{tx.category}</span>
                  </div>
                  {tx.description && <p className="text-xs text-[#897F75] mt-0.5 truncate">{tx.description}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-sm font-semibold ${
                      tx.type === 'income' ? 'text-[#4C5939]' : 'text-[#9E4539]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(Number(tx.amount), currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        type: 'transaction',
                        id: tx.id,
                        label: `${tx.category} (${formatCurrency(Number(tx.amount), currency)})`,
                      })
                    }
                    className="p-1.5 rounded-lg text-[#897F75] hover:text-[#B85C4F] hover:bg-[#F9EAE7] cursor-pointer"
                    aria-label="Hapus transaksi"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* F. Gratitude & Reflection */}
      <Card id="section-reflection">
        <CardHeader
          title="F. Syukur & Refleksi"
          subtitle="5 pertanyaan panduan singkat — jawab satu kalimat saja sudah sangat berarti."
          icon={<BookOpen className="w-4 h-4" />}
        />
        <div className="space-y-4">
          <Textarea
            label="1. Hal apa yang aku syukuri hari ini?"
            placeholder="Satu hal sederhana saja..."
            value={form.grateful_for}
            onChange={(e) => setForm((p) => ({ ...p, grateful_for: e.target.value }))}
          />
          <Textarea
            label="2. Apa satu hal yang berhasil aku capai hari ini?"
            placeholder="Sekecil apa pun pencapaiannya..."
            value={form.accomplishment_today}
            onChange={(e) => setForm((p) => ({ ...p, accomplishment_today: e.target.value }))}
          />
          <Textarea
            label="3. Apa yang bisa aku lakukan dengan lebih baik?"
            placeholder="Refleksi tanpa menghakimi diri..."
            value={form.could_do_better}
            onChange={(e) => setForm((p) => ({ ...p, could_do_better: e.target.value }))}
          />
          <Textarea
            label="4. Pelajaran apa yang aku dapatkan hari ini?"
            placeholder="Insight singkat dari hari ini..."
            value={form.lesson_learned}
            onChange={(e) => setForm((p) => ({ ...p, lesson_learned: e.target.value }))}
          />
          <Textarea
            label="5. Apa yang harus menjadi prioritasku besok?"
            placeholder="Maksimal 1–2 prioritas utama..."
            value={form.priority_tomorrow}
            onChange={(e) => setForm((p) => ({ ...p, priority_tomorrow: e.target.value }))}
          />
        </div>
      </Card>

      {/* G. Daily Summary */}
      <Card className="bg-[#FAF7F2]">
        <CardHeader
          title="G. Ringkasan Hari Ini"
          subtitle="Dirangkum otomatis dari data yang telah kamu isi."
          icon={<ClipboardCheck className="w-4 h-4" />}
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-center">
          <div className="bg-white rounded-xl border border-[#EAE3DA] p-3">
            <p className="text-[11px] text-[#897F75]">Aktivitas Selesai</p>
            <p className="text-lg font-bold text-[#403831] mt-0.5">
              {activitySummary.completed}/{activitySummary.total}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#EAE3DA] p-3">
            <p className="text-[11px] text-[#897F75]">Produktivitas</p>
            <p className="text-lg font-bold text-[#C77D63] mt-0.5">
              {form.productivity_score ? `${form.productivity_score}/10` : '—'}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#EAE3DA] p-3">
            <p className="text-[11px] text-[#897F75]">Habit Selesai</p>
            <p className="text-lg font-bold text-[#56643F] mt-0.5">
              {completedHabitsCount}/{scheduledHabits.length}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#EAE3DA] p-3">
            <p className="text-[11px] text-[#897F75]">Mood / Energi</p>
            <p className="text-lg font-bold text-[#403831] mt-0.5">
              {form.mood_score ?? '—'} / {form.energy_score ?? '—'}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#EAE3DA] p-3 col-span-2 sm:col-span-1">
            <p className="text-[11px] text-[#897F75]">Saldo Bersih</p>
            <p className="text-sm font-bold text-[#403831] mt-1 truncate">
              {transactions.length > 0 ? formatCurrency(finSummary.net, currency) : '—'}
            </p>
          </div>
        </div>
        {form.accomplishment_today && (
          <div className="mt-4 p-3.5 rounded-xl bg-white border border-[#EAE3DA] text-xs text-[#403831]">
            <span className="font-semibold text-[#C77D63]">Pencapaian Utama:</span>{' '}
            {form.accomplishment_today}
          </div>
        )}
        <div className="flex justify-end mt-4">
          <Button
            onClick={() => saveEvaluation(false)}
            loading={saveState === 'saving'}
            icon={<Save className="w-4 h-4" />}
          >
            Simpan Evaluasi
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Konfirmasi Hapus"
        message={`Apakah kamu yakin ingin menghapus "${deleteTarget?.label}"? Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
