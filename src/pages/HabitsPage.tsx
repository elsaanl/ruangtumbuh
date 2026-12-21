import React, { useState, useMemo } from 'react';
import {
  Flame,
  Plus,
  CheckCircle2,
  Circle,
  Edit3,
  Trash2,
  Calendar,
  Award,
  TrendingUp,
} from 'lucide-react';
import { useHabits } from '../hooks/useHabits';
import { useToast } from '../contexts/ToastContext';
import {
  ACTIVITY_CATEGORIES,
  type ActivityCategory,
  type Habit,
} from '../types/database';
import {
  WEEKDAY_SHORT_ID,
  formatDateID,
  getLocalDateString,
  shiftDate,
} from '../lib/utils';
import { calculateSingleHabitStats, getDayHabitSummary } from '../lib/streaks';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Field';
import { Badge, ConfirmDialog, EmptyState, LoadingState, Modal, ProgressBar } from '../components/ui/Primitives';

const HABIT_COLORS = ['#A3B18A', '#C77D63', '#E9C982', '#78A889', '#D99E6E', '#F2C6B4'];

export function HabitsPage() {
  const { showToast } = useToast();
  const {
    habits,
    logs,
    completedSet,
    streakStats,
    loading,
    toggleHabitLog,
    createHabit,
    updateHabit,
    deleteHabit,
  } = useHabits(120);

  const today = useMemo(() => getLocalDateString(), []);
  const [selectedDate, setSelectedDate] = useState(today);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Habit | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('Personal Development');
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [scheduledDays, setScheduledDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const openCreateModal = () => {
    setEditingHabit(null);
    setName('');
    setDescription('');
    setCategory('Personal Development');
    setColor(HABIT_COLORS[0]);
    setScheduledDays([0, 1, 2, 3, 4, 5, 6]);
    setModalOpen(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setName(habit.name);
    setDescription(habit.description || '');
    setCategory(habit.category);
    setColor(habit.color);
    setScheduledDays([...habit.scheduled_days]);
    setModalOpen(true);
  };

  const toggleDayInForm = (day: number) => {
    setScheduledDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Nama habit wajib diisi.', 'error');
      return;
    }
    if (scheduledDays.length === 0) {
      showToast('Pilih minimal satu hari jadwal.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingHabit) {
        const res = await updateHabit(editingHabit.id, {
          name: name.trim(),
          description: description.trim() || null,
          category,
          color,
          scheduled_days: scheduledDays,
        });
        if (res.error) showToast(res.error, 'error');
        else {
          showToast('Habit berhasil diperbarui.', 'success');
          setModalOpen(false);
        }
      } else {
        const res = await createHabit({
          name: name.trim(),
          description,
          category,
          color,
          scheduled_days: scheduledDays,
          start_date: today,
        });
        if (res.error) showToast(res.error, 'error');
        else {
          showToast('Habit baru ditambahkan.', 'success');
          setModalOpen(false);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHabit = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await deleteHabit(deleteTarget.id);
      if (res.error) showToast(res.error, 'error');
      else {
        showToast('Habit dihapus.', 'success');
        setDeleteTarget(null);
      }
    } finally {
      setSaving(false);
    }
  };

  // Last 84 days (12 weeks) heatmap
  const heatmapDays = useMemo(() => {
    const arr: Array<{ date: string; rate: number | null; scheduled: number; completed: number }> = [];
    for (let i = 83; i >= 0; i--) {
      const d = shiftDate(today, -i);
      const s = getDayHabitSummary(habits, completedSet, d);
      arr.push({
        date: d,
        rate: s.rate,
        scheduled: s.scheduledCount,
        completed: s.completedCount,
      });
    }
    return arr;
  }, [habits, completedSet, today]);

  const activeHabits = useMemo(() => habits.filter((h) => h.is_active), [habits]);

  const motivationalMessage = useMemo(() => {
    if (activeHabits.length === 0) return 'Langkah besar selalu dimulai dari satu kebiasaan kecil yang ramah.';
    if (streakStats.currentStreak >= 7) return 'Konsistensi yang indah! Ritmemu sudah mulai terbentuk dengan alami.';
    if (streakStats.todayRate === 100 && streakStats.todayScheduled > 0)
      return 'Semua habit terjadwal hari ini selesai. Istirahat yang cukup ya!';
    if (streakStats.currentStreak > 0) return `Sudah ${streakStats.currentStreak} hari konsisten. Jaga ritme pelan-pelan tanpa terbebani.`;
    return 'Tidak apa-apa mulai ulang hari ini. Yang penting adalah arah, bukan kesempurnaan.';
  }, [activeHabits.length, streakStats]);

  if (loading) {
    return <LoadingState message="Memuat daftar kebiasaan..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-serif-heading text-2xl sm:text-3xl font-semibold text-[#403831]">
            Habit &amp; Streak Tracker
          </h2>
          <p className="text-sm text-[#897F75] mt-0.5">{motivationalMessage}</p>
        </div>
        <Button onClick={openCreateModal} icon={<Plus className="w-4 h-4" />}>
          Tambah Habit
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-[#897F75]">Current Streak</span>
            <Flame className="w-4 h-4 text-[#C77D63]" />
          </div>
          <p className="text-2xl font-bold text-[#403831]">
            {streakStats.currentStreak} <span className="text-xs font-normal text-[#897F75]">hari</span>
          </p>
        </Card>
        <Card padding="sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-[#897F75]">Longest Streak</span>
            <Award className="w-4 h-4 text-[#B8892E]" />
          </div>
          <p className="text-2xl font-bold text-[#403831]">
            {streakStats.longestStreak} <span className="text-xs font-normal text-[#897F75]">hari</span>
          </p>
        </Card>
        <Card padding="sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-[#897F75]">Rata-rata 7 Hari</span>
            <TrendingUp className="w-4 h-4 text-[#6B804F]" />
          </div>
          <p className="text-2xl font-bold text-[#403831]">{streakStats.weeklyRate}%</p>
        </Card>
        <Card padding="sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-[#897F75]">Rata-rata 30 Hari</span>
            <Calendar className="w-4 h-4 text-[#897F75]" />
          </div>
          <p className="text-2xl font-bold text-[#403831]">{streakStats.monthlyRate}%</p>
        </Card>
      </div>

      {/* Calendar Heatmap (12 weeks) */}
      <Card>
        <CardHeader
          title="Peta Konsistensi 12 Minggu"
          subtitle="Setiap kotak menampilkan rasio habit terjadwal yang selesai (hari tanpa jadwal tidak memutus streak)."
          icon={<Calendar className="w-4 h-4" />}
        />
        <div className="overflow-x-auto pb-1">
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 w-max">
            {heatmapDays.map((day) => {
              let bg = '#F2ECE4'; // no scheduled habit
              if (day.scheduled > 0) {
                if (day.rate === 0) bg = '#EDE7DF';
                else if (day.rate !== null && day.rate < 50) bg = '#F2C6B4';
                else if (day.rate !== null && day.rate < 100) bg = '#E9C982';
                else bg = '#A3B18A';
              }
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDate(day.date)}
                  title={`${formatDateID(day.date)}: ${
                    day.scheduled === 0
                      ? 'Tidak ada jadwal'
                      : `${day.completed}/${day.scheduled} selesai (${day.rate}%)`
                  }`}
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md transition-transform hover:scale-110 cursor-pointer ${
                    selectedDate === day.date ? 'ring-2 ring-[#C77D63] ring-offset-1' : ''
                  }`}
                  style={{ backgroundColor: bg }}
                  aria-label={`${day.date} ${day.rate ?? 0}%`}
                />
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-4 text-[11px] text-[#897F75]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#F2ECE4]" /> Libur / 0%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#F2C6B4]" /> &lt; 50%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#E9C982]" /> 50–99%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#A3B18A]" /> 100%
          </span>
        </div>
      </Card>

      {/* Date picker for checklist */}
      <Card>
        <CardHeader
          title={`Checklist Habit — ${formatDateID(selectedDate)}`}
          subtitle="Klik kotak untuk menandai selesai atau belum selesai."
          action={
            <div className="flex items-center gap-2">
              <input
                type="date"
                max={today}
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-xl border border-[#EAE3DA] bg-[#FAF7F2] text-[#403831]"
              />
              {selectedDate !== today && (
                <Button variant="outline" size="sm" onClick={() => setSelectedDate(today)}>
                  Hari Ini
                </Button>
              )}
            </div>
          }
        />

        {activeHabits.length === 0 ? (
          <EmptyState
            icon={<Flame className="w-5 h-5" />}
            title="Belum ada habit yang dibuat"
            description="Buat kebiasaan pertamamu dan tentukan hari jadwal yang paling realistis."
            action={
              <Button onClick={openCreateModal} size="sm" icon={<Plus className="w-4 h-4" />}>
                Buat Habit Pertama
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {activeHabits.map((habit) => {
              const stats = calculateSingleHabitStats(habit, logs, today);
              const done = completedSet.has(`${habit.id}:${selectedDate}`);
              const dow = new Date(`${selectedDate}T00:00:00`).getDay();
              const isScheduledOnSelected =
                habit.start_date <= selectedDate && habit.scheduled_days.includes(dow);

              return (
                <div
                  key={habit.id}
                  className="p-4 rounded-2xl border border-[#EAE3DA] bg-[#FAF7F2]/50 hover:bg-white transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        disabled={!isScheduledOnSelected || selectedDate > today}
                        onClick={async () => {
                          const res = await toggleHabitLog(habit.id, selectedDate, !done);
                          if (res.error) showToast(res.error, 'error');
                        }}
                        className="mt-0.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
                        aria-label={`Tandai ${habit.name}`}
                      >
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-[#6B804F]" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#C7BCB0]" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: habit.color }} />
                          <h4 className={`text-sm font-semibold ${done ? 'line-through text-[#6E7A5B]' : 'text-[#403831]'}`}>
                            {habit.name}
                          </h4>
                          <Badge className="bg-white border border-[#EAE3DA] text-[#897F75]">
                            {habit.category}
                          </Badge>
                          {!isScheduledOnSelected && (
                            <Badge className="bg-[#F2ECE4] text-[#897F75]">Tidak terjadwal</Badge>
                          )}
                        </div>
                        {habit.description && (
                          <p className="text-xs text-[#897F75] mt-1">{habit.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-1 mt-2">
                          {WEEKDAY_SHORT_ID.map((label, idx) => (
                            <span
                              key={idx}
                              className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${
                                habit.scheduled_days.includes(idx)
                                  ? 'bg-[#EEF1E8] text-[#4C5939]'
                                  : 'bg-[#F2ECE4]/70 text-[#B0A69B]'
                              }`}
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(habit)}
                        className="p-1.5 rounded-lg text-[#897F75] hover:text-[#403831] hover:bg-[#FAF7F2] cursor-pointer"
                        aria-label="Edit habit"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(habit)}
                        className="p-1.5 rounded-lg text-[#897F75] hover:text-[#B85C4F] hover:bg-[#F9EAE7] cursor-pointer"
                        aria-label="Hapus habit"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#EAE3DA]/70 grid grid-cols-3 gap-3 items-center">
                    <div className="text-[11px] text-[#897F75]">
                      Streak: <span className="font-semibold text-[#403831]">{stats.currentStreak} hari</span>
                    </div>
                    <div className="text-[11px] text-[#897F75]">
                      Terpanjang: <span className="font-semibold text-[#403831]">{stats.longestStreak} hari</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ProgressBar value={stats.rate30} color={habit.color} height="sm" className="flex-1" />
                      <span className="text-[11px] font-semibold text-[#403831] w-9 text-right">
                        {stats.rate30}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Create / Edit Habit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'Buat Habit Baru'}
        subtitle="Pilih jadwal hari yang realistis agar mudah dipertahankan."
      >
        <form onSubmit={handleSaveHabit} className="space-y-4">
          <Input
            label="Nama Habit"
            placeholder="Contoh: Membaca 15 menit"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Textarea
            label="Deskripsi singkat (opsional)"
            placeholder="Kenapa kebiasaan ini penting untukmu?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
          <Select
            label="Kategori"
            value={category}
            onChange={(e) => setCategory(e.target.value as ActivityCategory)}
          >
            {ACTIVITY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#403831]">Jadwal Hari</label>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAY_SHORT_ID.map((label, idx) => {
                const active = scheduledDays.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleDayInForm(idx)}
                    className={`py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF1E8] border-[#A3B18A] text-[#4C5939]'
                        : 'bg-white border-[#EAE3DA] text-[#897F75]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#403831]">Warna Aksen</label>
            <div className="flex items-center gap-2.5">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                    color === c ? 'ring-2 ring-[#403831] ring-offset-2 scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Pilih warna ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              {editingHabit ? 'Simpan Perubahan' : 'Buat Habit'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Habit"
        message={`Hapus "${deleteTarget?.name}" beserta seluruh riwayat lognya? Tindakan ini tidak dapat dibatalkan.`}
        loading={saving}
        onConfirm={handleDeleteHabit}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
