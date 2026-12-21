import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  Smile,
  Flame,
  Wallet,
  Target,
  CalendarCheck,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { usePreferences } from '../hooks/usePreferences';
import {
  formatCurrency,
  formatShortDateID,
  getDateRangeForPeriod,
  getLocalDateString,
  shiftDate,
} from '../lib/utils';
import { buildCompletedLogSet, getDayHabitSummary } from '../lib/streaks';
import type {
  DailyEvaluation,
  FinancialTransaction,
  Goal,
  Habit,
  HabitLog,
} from '../types/database';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState, LoadingState } from '../components/ui/Primitives';

type Period = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'custom';

export function AnalyticsPage() {
  const { user } = useAuth();
  const { currency } = usePreferences();

  const today = useMemo(() => getLocalDateString(), []);
  const [period, setPeriod] = useState<Period>('weekly');
  const [customStart, setCustomStart] = useState(shiftDate(today, -13));
  const [customEnd, setCustomEnd] = useState(today);

  const [evaluations, setEvaluations] = useState<DailyEvaluation[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  const range = useMemo(
    () => getDateRangeForPeriod(period, customStart, customEnd, today),
    [period, customStart, customEnd, today]
  );

  const loadAnalytics = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [evRes, txRes, hRes, hlRes, gRes] = await Promise.all([
        supabase
          .from('daily_evaluations')
          .select('*')
          .eq('user_id', user.id)
          .gte('evaluation_date', range.start)
          .lte('evaluation_date', range.end)
          .order('evaluation_date', { ascending: true }),
        supabase
          .from('financial_transactions')
          .select('*')
          .eq('user_id', user.id)
          .gte('transaction_date', range.start)
          .lte('transaction_date', range.end)
          .order('transaction_date', { ascending: true }),
        supabase.from('habits').select('*').eq('user_id', user.id),
        supabase
          .from('habit_logs')
          .select('*')
          .eq('user_id', user.id)
          .gte('log_date', range.start)
          .lte('log_date', range.end),
        supabase.from('goals').select('*').eq('user_id', user.id),
      ]);

      setEvaluations((evRes.data as DailyEvaluation[]) || []);
      setTransactions((txRes.data as FinancialTransaction[]) || []);
      setHabits((hRes.data as Habit[]) || []);
      setHabitLogs((hlRes.data as HabitLog[]) || []);
      setGoals((gRes.data as Goal[]) || []);
    } finally {
      setLoading(false);
    }
  }, [user, range.start, range.end]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  // Derived metrics computed strictly from real saved records (BL-06)
  const avgProductivity = useMemo(() => {
    const scored = evaluations.filter((e) => e.productivity_score !== null);
    if (scored.length === 0) return null;
    const sum = scored.reduce((a, b) => a + (b.productivity_score ?? 0), 0);
    return (sum / scored.length).toFixed(1);
  }, [evaluations]);

  const financialTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (tx.type === 'income') income += Number(tx.amount);
      else expense += Number(tx.amount);
    }
    return { income, expense, net: income - expense };
  }, [transactions]);

  const completedGoalsCount = useMemo(
    () => goals.filter((g) => g.status === 'Completed').length,
    [goals]
  );

  const habitRateInPeriod = useMemo(() => {
    const completedSet = buildCompletedLogSet(habitLogs);
    let totalScheduled = 0;
    let totalCompleted = 0;
    let cursor = range.start;
    let guard = 0;
    while (cursor <= range.end && guard < 400) {
      const s = getDayHabitSummary(habits, completedSet, cursor);
      totalScheduled += s.scheduledCount;
      totalCompleted += s.completedCount;
      cursor = shiftDate(cursor, 1);
      guard++;
    }
    if (totalScheduled === 0) return null;
    return Math.round((totalCompleted / totalScheduled) * 100);
  }, [habits, habitLogs, range.start, range.end]);

  const moodEnergyChartData = useMemo(() => {
    return evaluations
      .filter((e) => e.mood_score !== null || e.energy_score !== null || e.productivity_score !== null)
      .map((e) => ({
        date: formatShortDateID(e.evaluation_date),
        Mood: e.mood_score,
        Energi: e.energy_score,
        Stres: e.stress_score,
        Produktivitas: e.productivity_score,
      }));
  }, [evaluations]);

  const financialChartData = useMemo(() => {
    const map = new Map<string, { date: string; Pemasukan: number; Pengeluaran: number }>();
    for (const tx of transactions) {
      const current = map.get(tx.transaction_date) || {
        date: formatShortDateID(tx.transaction_date),
        Pemasukan: 0,
        Pengeluaran: 0,
      };
      if (tx.type === 'income') current.Pemasukan += Number(tx.amount);
      else current.Pengeluaran += Number(tx.amount);
      map.set(tx.transaction_date, current);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val);
  }, [transactions]);

  const periodLabels: Array<{ id: Period; label: string }> = [
    { id: 'daily', label: 'Harian' },
    { id: 'weekly', label: 'Mingguan' },
    { id: 'monthly', label: 'Bulanan' },
    { id: 'quarterly', label: 'Kuartalan' },
    { id: 'custom', label: 'Kustom' },
  ];

  const hasAnyData = evaluations.length > 0 || transactions.length > 0 || habitLogs.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-serif-heading text-2xl sm:text-3xl font-semibold text-[#403831]">
            Growth Analytics
          </h2>
          <p className="text-sm text-[#897F75] mt-0.5">
            Statistik dihitung murni dari data yang benar-benar tersimpan ({range.start} s/d {range.end}).
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-white border border-[#EAE3DA] rounded-xl">
          {periodLabels.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                period === p.id ? 'bg-[#C77D63] text-white' : 'text-[#897F75] hover:text-[#403831]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {period === 'custom' && (
        <Card padding="sm" className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#897F75]">Dari:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-[#EAE3DA] bg-[#FAF7F2] text-[#403831]"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#897F75]">Sampai:</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-[#EAE3DA] bg-[#FAF7F2] text-[#403831]"
            />
          </div>
        </Card>
      )}

      {loading ? (
        <LoadingState message="Mengolah statistik perkembanganmu..." />
      ) : !hasAnyData ? (
        <EmptyState
          icon={<BarChart3 className="w-6 h-6" />}
          title="Belum cukup data untuk periode ini"
          description="Ruang Tumbuh tidak menampilkan grafik palsu. Mulailah mengisi evaluasi harian, habit, atau transaksi untuk melihat tren nyatamu di sini."
        />
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Card padding="sm">
              <div className="flex items-center justify-between text-xs text-[#897F75] mb-1">
                <span>Produktivitas</span>
                <TrendingUp className="w-3.5 h-3.5 text-[#C77D63]" />
              </div>
              <p className="text-xl font-bold text-[#403831]">
                {avgProductivity !== null ? `${avgProductivity}/10` : '—'}
              </p>
            </Card>
            <Card padding="sm">
              <div className="flex items-center justify-between text-xs text-[#897F75] mb-1">
                <span>Habit Rate</span>
                <Flame className="w-3.5 h-3.5 text-[#6B804F]" />
              </div>
              <p className="text-xl font-bold text-[#403831]">
                {habitRateInPeriod !== null ? `${habitRateInPeriod}%` : '—'}
              </p>
            </Card>
            <Card padding="sm">
              <div className="flex items-center justify-between text-xs text-[#897F75] mb-1">
                <span>Evaluasi</span>
                <CalendarCheck className="w-3.5 h-3.5 text-[#B8892E]" />
              </div>
              <p className="text-xl font-bold text-[#403831]">
                {evaluations.length} <span className="text-xs font-normal text-[#897F75]">hari</span>
              </p>
            </Card>
            <Card padding="sm">
              <div className="flex items-center justify-between text-xs text-[#897F75] mb-1">
                <span>Target Selesai</span>
                <Target className="w-3.5 h-3.5 text-[#A3B18A]" />
              </div>
              <p className="text-xl font-bold text-[#403831]">
                {completedGoalsCount}/{goals.length}
              </p>
            </Card>
            <Card padding="sm" className="col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between text-xs text-[#897F75] mb-1">
                <span>Saldo Bersih</span>
                <Wallet className="w-3.5 h-3.5 text-[#C77D63]" />
              </div>
              <p className="text-base font-bold text-[#403831] truncate">
                {transactions.length > 0 ? formatCurrency(financialTotals.net, currency) : '—'}
              </p>
            </Card>
          </div>

          {/* Mood, Energy & Stress Chart */}
          <Card>
            <CardHeader
              title="Tren Mood, Energi & Stres"
              subtitle="Skala 1–5 berdasarkan evaluasi harian yang tersimpan."
              icon={<Smile className="w-4 h-4" />}
            />
            {moodEnergyChartData.length < 2 ? (
              <p className="text-xs text-[#897F75] py-8 text-center">
                Butuh minimal 2 hari data mood/energi untuk menampilkan grafik tren.
              </p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={moodEnergyChartData} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAE3DA" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#897F75' }} />
                    <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: '#897F75' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#EAE3DA',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line type="monotone" dataKey="Mood" stroke="#C77D63" strokeWidth={2.5} dot={{ r: 4 }} connectNulls />
                    <Line type="monotone" dataKey="Energi" stroke="#E9C982" strokeWidth={2.5} dot={{ r: 4 }} connectNulls />
                    <Line type="monotone" dataKey="Stres" stroke="#A3B18A" strokeWidth={2.5} dot={{ r: 4 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* Productivity Chart */}
          <Card>
            <CardHeader
              title="Tren Produktivitas Harian"
              subtitle="Skala 1–10 dari setiap evaluasi harian."
              icon={<TrendingUp className="w-4 h-4" />}
            />
            {moodEnergyChartData.filter((d) => d.Produktivitas !== null).length === 0 ? (
              <p className="text-xs text-[#897F75] py-8 text-center">
                Belum ada skor produktivitas pada periode ini.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={moodEnergyChartData} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAE3DA" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#897F75' }} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#897F75' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#EAE3DA',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="Produktivitas" fill="#C77D63" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* Financial Overview */}
          <Card>
            <CardHeader
              title="Ringkasan Keuangan"
              subtitle={`Pemasukan: ${formatCurrency(financialTotals.income, currency)} • Pengeluaran: ${formatCurrency(financialTotals.expense, currency)}`}
              icon={<Wallet className="w-4 h-4" />}
            />
            {financialChartData.length === 0 ? (
              <p className="text-xs text-[#897F75] py-8 text-center">
                Belum ada transaksi keuangan pada periode ini.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={financialChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAE3DA" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#897F75' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#897F75' }} />
                    <Tooltip
                      formatter={(val: number) => formatCurrency(val, currency)}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#EAE3DA',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Pemasukan" fill="#A3B18A" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="Pengeluaran" fill="#F2C6B4" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
