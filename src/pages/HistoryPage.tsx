import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Search,
  List,
  Edit3,
  Trash2,
  Eye,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  ACTIVITY_CATEGORIES,
  type ActivityCategory,
  type DailyActivity,
  type DailyEvaluation,
} from '../types/database';
import { formatDateID, getErrorMessage } from '../lib/utils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Field';
import { Badge, ConfirmDialog, EmptyState, LoadingState, Modal, ProgressBar } from '../components/ui/Primitives';

export function HistoryPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [evaluations, setEvaluations] = useState<DailyEvaluation[]>([]);
  const [activities, setActivities] = useState<DailyActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [searchDate, setSearchDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [selectedEval, setSelectedEval] = useState<DailyEvaluation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DailyEvaluation | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [evRes, actRes] = await Promise.all([
        supabase
          .from('daily_evaluations')
          .select('*')
          .eq('user_id', user.id)
          .order('evaluation_date', { ascending: false }),
        supabase
          .from('daily_activities')
          .select('*')
          .eq('user_id', user.id)
          .order('activity_date', { ascending: false }),
      ]);
      if (evRes.error) throw evRes.error;
      if (actRes.error) throw actRes.error;
      setEvaluations((evRes.data as DailyEvaluation[]) || []);
      setActivities((actRes.data as DailyActivity[]) || []);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const activitiesByDate = useMemo(() => {
    const map = new Map<string, DailyActivity[]>();
    for (const a of activities) {
      const list = map.get(a.activity_date) || [];
      list.push(a);
      map.set(a.activity_date, list);
    }
    return map;
  }, [activities]);

  const filteredEvaluations = useMemo(() => {
    return evaluations.filter((ev) => {
      if (searchDate && !ev.evaluation_date.includes(searchDate)) return false;
      if (categoryFilter !== 'ALL') {
        const dayActs = activitiesByDate.get(ev.evaluation_date) || [];
        if (!dayActs.some((a) => a.category === (categoryFilter as ActivityCategory))) {
          return false;
        }
      }
      return true;
    });
  }, [evaluations, searchDate, categoryFilter, activitiesByDate]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('daily_evaluations')
        .delete()
        .eq('id', deleteTarget.id);
      if (error) throw error;
      setEvaluations((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      if (selectedEval?.id === deleteTarget.id) setSelectedEval(null);
      setDeleteTarget(null);
      showToast('Evaluasi berhasil dihapus.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingState message="Memuat riwayat refleksi..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-serif-heading text-2xl sm:text-3xl font-semibold text-[#403831]">
            Riwayat Refleksi
          </h2>
          <p className="text-sm text-[#897F75] mt-0.5">
            Telusuri, buka, ubah, atau hapus catatan evaluasi sebelumnya.
          </p>
        </div>
        <div className="inline-flex bg-white border border-[#EAE3DA] rounded-xl p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              viewMode === 'list' ? 'bg-[#C77D63] text-white' : 'text-[#897F75]'
            }`}
          >
            <List className="w-3.5 h-3.5" /> Daftar
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              viewMode === 'calendar' ? 'bg-[#C77D63] text-white' : 'text-[#897F75]'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" /> Kalender
          </button>
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Input
            type="date"
            value={searchDate}
            onChange={(e) => setSearchDate(e.target.value)}
            aria-label="Cari berdasarkan tanggal"
          />
          {searchDate && (
            <button
              type="button"
              onClick={() => setSearchDate('')}
              className="absolute right-8 top-2.5 text-xs text-[#C77D63] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter berdasarkan kategori aktivitas"
        >
          <option value="ALL">Semua Kategori Aktivitas</option>
          {ACTIVITY_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <div className="flex items-center text-xs text-[#897F75] px-2">
          <Search className="w-3.5 h-3.5 mr-1.5" />
          Menampilkan {filteredEvaluations.length} dari {evaluations.length} evaluasi
        </div>
      </Card>

      {filteredEvaluations.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="Belum ada riwayat evaluasi"
          description="Evaluasi yang kamu simpan akan tampil di sini dan bisa dibuka kembali kapan saja."
          action={
            <Link to="/evaluasi">
              <Button size="sm">Mulai Evaluasi Hari Ini</Button>
            </Link>
          }
        />
      ) : viewMode === 'list' ? (
        <div className="space-y-3">
          {filteredEvaluations.map((ev) => {
            const dayActs = activitiesByDate.get(ev.evaluation_date) || [];
            return (
              <Card key={ev.id} padding="sm" className="hover:border-[#C77D63]/40 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-[#403831]">
                        {formatDateID(ev.evaluation_date)}
                      </h4>
                      <Badge className="bg-[#F7ECE6] text-[#9A543C]">
                        {ev.completion_percentage}% selesai
                      </Badge>
                      {ev.productivity_score && (
                        <Badge className="bg-[#EEF1E8] text-[#4C5939]">
                          Produktivitas {ev.productivity_score}/10
                        </Badge>
                      )}
                      {ev.mood_score && (
                        <Badge className="bg-[#FBF4E2] text-[#8C6B23]">
                          Mood {ev.mood_score}/5
                        </Badge>
                      )}
                    </div>
                    {ev.grateful_for ? (
                      <p className="text-xs text-[#897F75] line-clamp-1">
                        “{ev.grateful_for}”
                      </p>
                    ) : (
                      <p className="text-xs text-[#A99F95]">{dayActs.length} aktivitas tercatat</p>
                    )}
                    <ProgressBar value={ev.completion_percentage} color="#A3B18A" height="sm" className="max-w-xs" />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button variant="outline" size="sm" onClick={() => setSelectedEval(ev)} icon={<Eye className="w-3.5 h-3.5" />}>
                      Detail
                    </Button>
                    <Link to={`/evaluasi?date=${ev.evaluation_date}`}>
                      <Button variant="secondary" size="sm" icon={<Edit3 className="w-3.5 h-3.5" />}>
                        Edit
                      </Button>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ev)}
                      className="p-2 rounded-xl text-[#897F75] hover:text-[#B85C4F] hover:bg-[#F9EAE7] cursor-pointer"
                      aria-label="Hapus evaluasi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardHeader
            title="Kalender Evaluasi"
            subtitle="Klik kartu tanggal untuk melihat ringkasan atau membuka detail."
            icon={<CalendarDays className="w-4 h-4" />}
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {filteredEvaluations.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEval(ev)}
                className="p-3.5 rounded-2xl border border-[#EAE3DA] bg-[#FAF7F2]/60 hover:bg-white hover:border-[#C77D63]/50 text-left transition-all cursor-pointer space-y-1.5"
              >
                <p className="text-xs font-bold text-[#403831]">
                  {formatDateID(ev.evaluation_date, { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
                <div className="flex items-center justify-between text-[11px] text-[#897F75]">
                  <span>{ev.completion_percentage}%</span>
                  <span>Mood {ev.mood_score ?? '—'}</span>
                </div>
                <ProgressBar
                  value={ev.completion_percentage}
                  color={ev.completion_percentage >= 80 ? '#A3B18A' : '#E9C982'}
                  height="sm"
                />
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(selectedEval)}
        onClose={() => setSelectedEval(null)}
        title={selectedEval ? formatDateID(selectedEval.evaluation_date) : ''}
        subtitle="Detail evaluasi harian"
        maxWidth="max-w-xl"
      >
        {selectedEval && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
                <p className="text-[10px] text-[#897F75]">Produktivitas</p>
                <p className="text-sm font-bold">{selectedEval.productivity_score ?? '—'}/10</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
                <p className="text-[10px] text-[#897F75]">Mood</p>
                <p className="text-sm font-bold">{selectedEval.mood_score ?? '—'}/5</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
                <p className="text-[10px] text-[#897F75]">Energi</p>
                <p className="text-sm font-bold">{selectedEval.energy_score ?? '—'}/5</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
                <p className="text-[10px] text-[#897F75]">Stres</p>
                <p className="text-sm font-bold">{selectedEval.stress_score ?? '—'}/5</p>
              </div>
            </div>

            {(
              [
                ['Rasa Syukur', selectedEval.grateful_for],
                ['Pencapaian Hari Ini', selectedEval.accomplishment_today],
                ['Yang Bisa Ditingkatkan', selectedEval.could_do_better],
                ['Pelajaran Hari Ini', selectedEval.lesson_learned],
                ['Prioritas Besok', selectedEval.priority_tomorrow],
                ['Distraksi Terbesar', selectedEval.biggest_distraction],
                ['Catatan Emosional', selectedEval.emotional_notes],
              ] as const
            )
              .filter(([, value]) => Boolean(value))
              .map(([label, value]) => (
                <div key={label} className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
                  <p className="text-[11px] font-semibold text-[#C77D63] mb-0.5 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> {label}
                  </p>
                  <p className="text-xs text-[#403831] leading-relaxed">{value}</p>
                </div>
              ))}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSelectedEval(null)}>
                Tutup
              </Button>
              <Link to={`/evaluasi?date=${selectedEval.evaluation_date}`}>
                <Button icon={<Edit3 className="w-4 h-4" />}>Edit Evaluasi</Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Evaluasi"
        message={`Hapus evaluasi tanggal ${deleteTarget?.evaluation_date}? Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
