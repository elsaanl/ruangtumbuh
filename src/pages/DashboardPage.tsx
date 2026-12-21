import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Flame,
  NotebookPen,
  Sparkles,
  Target,
  Bell,
  Wallet,
  Smile,
  TrendingUp,
  Plus,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useHabits } from '../hooks/useHabits';
import { usePreferences } from '../hooks/usePreferences';
import {
  formatCurrency,
  formatDateID,
  getCurrentQuarter,
  getGreeting,
  getLocalDateString,
  shiftDate,
} from '../lib/utils';
import { calculateDailyCompletion, summarizeActivities, summarizeTransactions } from '../lib/completion';
import { getContextualPrompts } from '../lib/guidedPrompts';
import { getDayHabitSummary } from '../lib/streaks';
import type {
  DailyActivity,
  DailyEvaluation,
  FinancialTransaction,
  Goal,
} from '../types/database';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge, EmptyState, LoadingState, ProgressBar } from '../components/ui/Primitives';

export function DashboardPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const { enabledSections, currency, reminders } = usePreferences();
  const {
    habits,
    completedSet,
    streakStats,
    getScheduledForDate,
    toggleHabitLog,
    loading: habitsLoading,
  } = useHabits(60);

  const today = useMemo(() => getLocalDateString(), []);
  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'Sahabat Tumbuh';

  const [evaluation, setEvaluation] = useState<DailyEvaluation | null>(null);
  const [activities, setActivities] = useState<DailyActivity[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [weekEvaluations, setWeekEvaluations] = useState<DailyEvaluation[]>([]);
  const [upcomingGoals, setUpcomingGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const weekStart = shiftDate(today, -6);
      const { year, quarter } = getCurrentQuarter();

      const [evalRes, actRes, txRes, weekRes, planRes] = await Promise.all([
        supabase
          .from('daily_evaluations')
          .select('*')
          .eq('user_id', user.id)
          .eq('evaluation_date', today)
          .maybeSingle(),
        supabase
          .from('daily_activities')
          .select('*')
          .eq('user_id', user.id)
          .eq('activity_date', today),
        supabase
          .from('financial_transactions')
          .select('*')
          .eq('user_id', user.id)
          .eq('transaction_date', today),
        supabase
          .from('daily_evaluations')
          .select('*')
          .eq('user_id', user.id)
          .gte('evaluation_date', weekStart)
          .lte('evaluation_date', today)
          .order('evaluation_date', { ascending: true }),
        supabase
          .from('quarterly_plans')
          .select('id')
          .eq('user_id', user.id)
          .eq('year', year)
          .eq('quarter', quarter)
          .maybeSingle(),
      ]);

      setEvaluation((evalRes.data as DailyEvaluation | null) ?? null);
      setActivities((actRes.data as DailyActivity[]) || []);
      setTransactions((txRes.data as FinancialTransaction[]) || []);
      setWeekEvaluations((weekRes.data as DailyEvaluation[]) || []);

      if (planRes.data?.id) {
        const goalsRes = await supabase
          .from('goals')
          .select('*')
          .eq('user_id', user.id)
          .eq('quarterly_plan_id', planRes.data.id)
          .in('status', ['Not Started', 'In Progress'])
          .order('deadline', { ascending: true, nullsFirst: false })
          .limit(3);
        setUpcomingGoals((goalsRes.data as Goal[]) || []);
      } else {
        setUpcomingGoals([]);
      }
    } finally {
      setLoading(false);
    }
  }, [user, today]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const todayHabits = useMemo(() => getScheduledForDate(today), [getScheduledForDate, today]);
  const completedHabitsToday = useMemo(
    () => todayHabits.filter((h) => completedSet.has(`${h.id}:${today}`)).length,
    [todayHabits, completedSet, today]
  );

  const completion = useMemo(
    () =>
      calculateDailyCompletion({
        evaluation,
        activitiesCount: activities.length,
        habitsCompletedCount: completedHabitsToday,
        transactionsCount: transactions.length,
        enabledSections,
      }),
    [evaluation, activities.length, completedHabitsToday, transactions.length, enabledSections]
  );

  const activitySummary = useMemo(() => summarizeActivities(activities), [activities]);
  const finSummary = useMemo(() => summarizeTransactions(transactions), [transactions]);
  const guidedPrompts = useMemo(() => getContextualPrompts(completion.sections), [completion.sections]);
  const activeReminders = useMemo(() => reminders.filter((r) => r.is_enabled).slice(0, 3), [reminders]);

  const weekDays = useMemo(() => {
    const arr: Array<{ date: string; label: string; completion: number; habitRate: number | null }> = [];
    const evalMap = new Map(weekEvaluations.map((e) => [e.evaluation_date, e.completion_percentage]));
    for (let i = 6; i >= 0; i--) {
      const d = shiftDate(today, -i);
      const dayLabel = formatDateID(d, { weekday: 'short' });
      const habitSummary = getDayHabitSummary(habits, completedSet, d);
      arr.push({
        date: d,
        label: dayLabel,
        completion: evalMap.get(d) ?? (d === today ? completion.percentage : 0),
        habitRate: habitSummary.rate,
      });
    }
    return arr;
  }, [weekEvaluations, habits, completedSet, today, completion.percentage]);

  const handleToggleHabit = async (habitId: string, currentlyCompleted: boolean) => {
    const res = await toggleHabitLog(habitId, today, !currentlyCompleted);
    if (res.error) {
      showToast(res.error, 'error');
    } else {
      showToast(!currentlyCompleted ? 'Habit selesai dicatat.' : 'Status habit diperbarui.', 'success');
    }
  };

  if (loading || habitsLoading) {
    return <LoadingState message="Menyiapkan dashboard harimu..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header Greeting Banner */}
      <div className="rounded-3xl bg-white border border-[#EAE3DA] p-6 sm:p-7 shadow-[0_2px_12px_rgba(64,56,49,0.03)] flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#C77D63]">
            {formatDateID(today)}
          </p>
          <h2 className="font-serif-heading text-2xl sm:text-3xl font-semibold text-[#403831]">
            {getGreeting()}, {displayName}
          </h2>
          <p className="text-sm text-[#897F75] max-w-xl">
            {completion.percentage === 0
              ? 'Hari baru, ruang baru untuk bertumbuh. Luangkan 3–5 menit untuk merefleksikan aktivitasmu.'
              : completion.percentage === 100
              ? 'Evaluasi hari ini lengkap! Terima kasih sudah konsisten merawat dirimu.'
              : `Progres evaluasi hari ini ${completion.percentage}%. Kamu bisa melanjutkannya kapan saja—tidak harus sekaligus.`}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
          <Link to="/evaluasi">
            <Button size="lg" icon={<NotebookPen className="w-4 h-4" />} className="w-full sm:w-auto">
              {evaluation ? 'Lanjutkan Evaluasi Hari Ini' : 'Mulai Evaluasi Hari Ini'}
            </Button>
          </Link>
        </div>
      </div>

      {/* Key Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="sm" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#897F75] font-medium">Kelengkapan Hari Ini</span>
            <span className="w-7 h-7 rounded-lg bg-[#F7ECE6] text-[#C77D63] flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#403831]">{completion.percentage}%</span>
            <span className="text-[11px] text-[#897F75]">
              {completion.filledCount}/{completion.totalEnabled} bagian
            </span>
          </div>
          <ProgressBar value={completion.percentage} color="#C77D63" height="sm" />
        </Card>

        <Card padding="sm" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#897F75] font-medium">Streak Saat Ini</span>
            <span className="w-7 h-7 rounded-lg bg-[#FBF4E2] text-[#B8892E] flex items-center justify-center">
              <Flame className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#403831]">{streakStats.currentStreak}</span>
            <span className="text-[11px] text-[#897F75]">hari</span>
          </div>
          <p className="text-[11px] text-[#897F75]">Terpanjang: {streakStats.longestStreak} hari</p>
        </Card>

        <Card padding="sm" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#897F75] font-medium">Produktivitas</span>
            <span className="w-7 h-7 rounded-lg bg-[#EEF1E8] text-[#5C6B43] flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#403831]">
              {evaluation?.productivity_score ?? '—'}
            </span>
            {evaluation?.productivity_score && <span className="text-[11px] text-[#897F75]">/ 10</span>}
          </div>
          <p className="text-[11px] text-[#897F75]">
            {activitySummary.completed}/{activitySummary.total} aktivitas selesai
          </p>
        </Card>

        <Card padding="sm" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#897F75] font-medium">Saldo Bersih Hari Ini</span>
            <span className="w-7 h-7 rounded-lg bg-[#FAEDE8] text-[#B3694F] flex items-center justify-center">
              <Wallet className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-bold text-[#403831] truncate">
            {transactions.length > 0 ? formatCurrency(finSummary.net, currency) : '—'}
          </div>
          <p className="text-[11px] text-[#897F75]">
            {transactions.length > 0 ? `${transactions.length} transaksi tercatat` : 'Belum ada transaksi'}
          </p>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-5">
          {/* Today's Habit Checklist */}
          <Card>
            <CardHeader
              title="Habit Hari Ini"
              subtitle={
                todayHabits.length > 0
                  ? `${completedHabitsToday} dari ${todayHabits.length} kebiasaan terjadwal selesai`
                  : 'Belum ada kebiasaan terjadwal untuk hari ini'
              }
              icon={<Flame className="w-4 h-4" />}
              action={
                <Link to="/habits" className="text-xs font-medium text-[#C77D63] hover:underline flex items-center gap-1">
                  Kelola <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              }
            />
            {todayHabits.length === 0 ? (
              <EmptyState
                icon={<Plus className="w-5 h-5" />}
                title="Mulai dengan satu kebiasaan kecil"
                description="Tambahkan kebiasaan sederhana seperti minum air cukup, membaca 15 menit, atau olahraga ringan."
                action={
                  <Link to="/habits">
                    <Button variant="secondary" size="sm">
                      Buat Habit Pertama
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2">
                {todayHabits.map((habit) => {
                  const done = completedSet.has(`${habit.id}:${today}`);
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() => handleToggleHabit(habit.id, done)}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        done
                          ? 'bg-[#EEF1E8]/60 border-[#A3B18A]/50'
                          : 'bg-[#FAF7F2]/60 border-[#EAE3DA] hover:bg-white'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-[#6B804F] shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#C7BCB0] shrink-0" />
                      )}
                      <span
                        className={`flex-1 text-sm font-medium ${
                          done ? 'line-through text-[#6E7A5B]' : 'text-[#403831]'
                        }`}
                      >
                        {habit.name}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: habit.color }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Weekly Progress Preview */}
          <Card>
            <CardHeader
              title="Pratinjau 7 Hari Terakhir"
              subtitle="Kelengkapan evaluasi harian berdasarkan data yang tersimpan."
              icon={<Sparkles className="w-4 h-4" />}
              action={
                <Link to="/analytics" className="text-xs font-medium text-[#C77D63] hover:underline flex items-center gap-1">
                  Analitik <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              }
            />
            <div className="grid grid-cols-7 gap-2 items-end pt-2">
              {weekDays.map((d) => {
                const isToday = d.date === today;
                const barHeight = Math.max(8, Math.round((d.completion / 100) * 84));
                return (
                  <Link
                    key={d.date}
                    to={`/evaluasi?date=${d.date}`}
                    className="flex flex-col items-center gap-1.5 group"
                    title={`${d.date}: ${d.completion}%`}
                  >
                    <span className="text-[10px] font-medium text-[#897F75] group-hover:text-[#403831]">
                      {d.completion}%
                    </span>
                    <div className="w-full h-24 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA] flex items-end justify-center p-1 overflow-hidden">
                      <div
                        className="w-full rounded-lg transition-all duration-300"
                        style={{
                          height: `${barHeight}px`,
                          backgroundColor:
                            d.completion === 0
                              ? '#EAE3DA'
                              : isToday
                              ? '#C77D63'
                              : d.completion >= 80
                              ? '#A3B18A'
                              : '#E9C982',
                        }}
                      />
                    </div>
                    <span
                      className={`text-[11px] ${
                        isToday ? 'font-bold text-[#C77D63]' : 'text-[#897F75]'
                      }`}
                    >
                      {d.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </Card>

          {/* Daily Summary / Empty State */}
          {!evaluation && activities.length === 0 ? (
            <EmptyState
              icon={<Smile className="w-5 h-5" />}
              title="Belum ada evaluasi hari ini"
              description="Tidak perlu panjang — cukup centang habit, beri rating mood, atau tulis 1 hal yang kamu syukuri hari ini."
              action={
                <Link to="/evaluasi">
                  <Button size="sm">Mulai Evaluasi Hari Ini</Button>
                </Link>
              }
            />
          ) : (
            evaluation && (
              <Card>
                <CardHeader
                  title="Ringkasan Singkat Hari Ini"
                  icon={<Smile className="w-4 h-4" />}
                  action={
                    <Link to="/evaluasi" className="text-xs font-medium text-[#C77D63] hover:underline">
                      Ubah
                    </Link>
                  }
                />
                <div className="grid grid-cols-3 gap-3 text-center mb-3">
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
                    <p className="text-[11px] text-[#897F75]">Mood</p>
                    <p className="text-base font-bold text-[#403831] mt-0.5">
                      {evaluation.mood_score ? `${evaluation.mood_score}/5` : '—'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
                    <p className="text-[11px] text-[#897F75]">Energi</p>
                    <p className="text-base font-bold text-[#403831] mt-0.5">
                      {evaluation.energy_score ? `${evaluation.energy_score}/5` : '—'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
                    <p className="text-[11px] text-[#897F75]">Stres</p>
                    <p className="text-base font-bold text-[#403831] mt-0.5">
                      {evaluation.stress_score ? `${evaluation.stress_score}/5` : '—'}
                    </p>
                  </div>
                </div>
                {evaluation.grateful_for && (
                  <p className="text-xs text-[#403831] bg-[#EEF1E8]/50 border border-[#A3B18A]/30 rounded-xl p-3 leading-relaxed">
                    <span className="font-semibold text-[#4C5939]">Syukur hari ini:</span> {evaluation.grateful_for}
                  </p>
                )}
              </Card>
            )
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-5">
          {/* Guided Reflection Prompts (FT-14) */}
          <Card>
            <CardHeader
              title="Guided Reflection"
              subtitle="Pertanyaan singkat untuk bagian yang belum diisi."
              icon={<NotebookPen className="w-4 h-4" />}
            />
            {guidedPrompts.length === 0 ? (
              <p className="text-xs text-[#56643F] bg-[#EEF1E8] rounded-xl p-3 leading-relaxed">
                Semua bagian evaluasi aktif sudah terisi hari ini. Hebat sekali!
              </p>
            ) : (
              <div className="space-y-2.5">
                {guidedPrompts.map((p) => (
                  <Link
                    key={p.id}
                    to={`/evaluasi?section=${p.sectionKey}`}
                    className="block p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA] hover:border-[#C77D63]/50 transition-colors"
                  >
                    <Badge className="bg-white text-[#C77D63] border border-[#EAE3DA] mb-1.5">
                      {p.sectionLabel}
                    </Badge>
                    <p className="text-xs font-medium text-[#403831] leading-snug">{p.question}</p>
                    <p className="text-[11px] text-[#897F75] mt-1">{p.hint}</p>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Upcoming Goals */}
          <Card>
            <CardHeader
              title="Target Kuartal Ini"
              icon={<Target className="w-4 h-4" />}
              action={
                <Link to="/planning" className="text-xs font-medium text-[#C77D63] hover:underline">
                  Lihat Semua
                </Link>
              }
            />
            {upcomingGoals.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-xs text-[#897F75] mb-3">Belum ada target aktif di kuartal ini.</p>
                <Link to="/planning">
                  <Button variant="outline" size="sm">
                    Buat Rencana Kuartal
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingGoals.map((goal) => (
                  <div key={goal.id} className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[#403831] line-clamp-1">{goal.title}</p>
                      <span className="text-[11px] font-medium text-[#897F75] shrink-0">
                        {goal.progress_percentage}%
                      </span>
                    </div>
                    <ProgressBar value={goal.progress_percentage} color="#A3B18A" height="sm" />
                    <div className="flex items-center justify-between text-[10px] text-[#897F75]">
                      <span>{goal.category}</span>
                      {goal.deadline && <span>Deadline: {goal.deadline}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Reminders Preview */}
          <Card>
            <CardHeader
              title="Pengingat Aktif"
              icon={<Bell className="w-4 h-4" />}
              action={
                <Link to="/settings" className="text-xs font-medium text-[#C77D63] hover:underline">
                  Atur
                </Link>
              }
            />
            {activeReminders.length === 0 ? (
              <p className="text-xs text-[#897F75]">
                Belum ada pengingat aktif. Tambahkan pengingat harian di halaman Pengaturan.
              </p>
            ) : (
              <div className="space-y-2">
                {activeReminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#403831] truncate">{rem.title}</p>
                      <p className="text-[10px] text-[#897F75] truncate">{rem.reminder_type}</p>
                    </div>
                    <Badge className="bg-[#F7ECE6] text-[#9A543C] shrink-0">{rem.time_of_day}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
