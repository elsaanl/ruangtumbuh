import React, { useState, useEffect } from 'react';
import {
  User,
  Bell,
  Sliders,
  Download,
  LogOut,
  Plus,
  Trash2,
  Save,
  FileJson,
  FileSpreadsheet,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { usePreferences } from '../hooks/usePreferences';
import type { EnabledSections, Reminder } from '../types/database';
import {
  WEEKDAY_SHORT_ID,
  downloadFile,
  getErrorMessage,
  getLocalDateString,
  toCsv,
} from '../lib/utils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Field';
import { Badge, ConfirmDialog } from '../components/ui/Primitives';

const SECTION_LABELS: Array<{ key: keyof EnabledSections; label: string; desc: string }> = [
  { key: 'activities', label: 'Aktivitas Harian', desc: 'Daftar tugas selesai & belum selesai' },
  { key: 'productivity', label: 'Produktivitas', desc: 'Rating fokus 1–10 & distraksi' },
  { key: 'habits', label: 'Habit Tracking', desc: 'Checklist kebiasaan terjadwal' },
  { key: 'mood', label: 'Mood & Energi', desc: 'Rating mood, energi, dan stres 1–5' },
  { key: 'financial', label: 'Keuangan Harian', desc: 'Catatan pemasukan & pengeluaran' },
  { key: 'reflection', label: 'Syukur & Refleksi', desc: '5 pertanyaan panduan harian' },
];

export function SettingsPage() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { showToast } = useToast();
  const {
    preferences,
    enabledSections,
    reminders,
    updatePreferences,
    toggleSection,
    createReminder,
    updateReminder,
    deleteReminder,
  } = usePreferences();

  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Reminder form
  const [remTitle, setRemTitle] = useState('Evaluasi Harian Ruang Tumbuh');
  const [remType, setRemType] = useState<Reminder['reminder_type']>('daily_evaluation');
  const [remTime, setRemTime] = useState('20:30');
  const [remMessage, setRemMessage] = useState('Luangkan 3 menit untuk mencatat harimu.');
  const [creatingRem, setCreatingRem] = useState(false);
  const [deleteRemTarget, setDeleteRemTarget] = useState<Reminder | null>(null);

  const [exporting, setExporting] = useState<'json' | 'csv' | null>(null);

  useEffect(() => {
    setDisplayName(profile?.display_name || '');
    setBio(profile?.bio || '');
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          display_name: displayName.trim() || 'Sahabat Tumbuh',
          bio: bio.trim() || null,
        });
      if (error) throw error;
      await refreshProfile();
      showToast('Profil berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser ini tidak mendukung notifikasi desktop.', 'error');
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      await updatePreferences({ browser_notifications_enabled: true });
      showToast('Notifikasi browser diaktifkan!', 'success');
    } else {
      await updatePreferences({ browser_notifications_enabled: false });
      showToast('Izin notifikasi ditolak oleh browser.', 'info');
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) {
      showToast('Judul pengingat wajib diisi.', 'error');
      return;
    }
    setCreatingRem(true);
    try {
      const res = await createReminder({
        title: remTitle.trim(),
        reminder_type: remType,
        time_of_day: remTime,
        message: remMessage.trim() || null,
        days_of_week: [0, 1, 2, 3, 4, 5, 6],
      });
      if (res.error) showToast(res.error, 'error');
      else {
        showToast('Pengingat ditambahkan.', 'success');
        setRemTitle('');
      }
    } finally {
      setCreatingRem(false);
    }
  };

  const handleExportData = async (format: 'json' | 'csv') => {
    if (!user) return;
    setExporting(format);
    try {
      const [evRes, actRes, hRes, hlRes, txRes, qpRes, gRes, msRes] = await Promise.all([
        supabase.from('daily_evaluations').select('*').eq('user_id', user.id),
        supabase.from('daily_activities').select('*').eq('user_id', user.id),
        supabase.from('habits').select('*').eq('user_id', user.id),
        supabase.from('habit_logs').select('*').eq('user_id', user.id),
        supabase.from('financial_transactions').select('*').eq('user_id', user.id),
        supabase.from('quarterly_plans').select('*').eq('user_id', user.id),
        supabase.from('goals').select('*').eq('user_id', user.id),
        supabase.from('goal_milestones').select('*').eq('user_id', user.id),
      ]);

      const todayStr = getLocalDateString();

      if (format === 'json') {
        const bundle = {
          exported_at: new Date().toISOString(),
          user_email: user.email,
          daily_evaluations: evRes.data || [],
          daily_activities: actRes.data || [],
          habits: hRes.data || [],
          habit_logs: hlRes.data || [],
          financial_transactions: txRes.data || [],
          quarterly_plans: qpRes.data || [],
          goals: gRes.data || [],
          goal_milestones: msRes.data || [],
        };
        downloadFile(JSON.stringify(bundle, null, 2), `ruang-tumbuh-export-${todayStr}.json`, 'application/json');
        showToast('Ekspor JSON selesai.', 'success');
      } else {
        const evRows = (evRes.data || []) as Array<Record<string, unknown>>;
        if (evRows.length === 0) {
          showToast('Belum ada evaluasi harian untuk diekspor ke CSV.', 'info');
        } else {
          const csv = toCsv(evRows);
          downloadFile(csv, `ruang-tumbuh-evaluations-${todayStr}.csv`, 'text/csv;charset=utf-8;');
          showToast('Ekspor CSV evaluasi selesai.', 'success');
        }
      }
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-heading text-2xl sm:text-3xl font-semibold text-[#403831]">
          Pengaturan
        </h2>
        <p className="text-sm text-[#897F75] mt-0.5">
          Kelola profil pribadi, bagian evaluasi aktif, pengingat, dan ekspor data.
        </p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader title="Profil Pribadi" icon={<User className="w-4 h-4" />} />
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Nama Panggilan"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <Input label="Email Akun" value={user?.email || ''} disabled />
          </div>
          <Input
            label="Motto / Bio Singkat (opsional)"
            placeholder="Contoh: Bertumbuh 1% setiap hari."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
          <div className="flex items-center justify-between pt-1">
            <Button type="submit" loading={savingProfile} icon={<Save className="w-4 h-4" />}>
              Simpan Profil
            </Button>
            <Button variant="danger" onClick={signOut} icon={<LogOut className="w-4 h-4" />}>
              Keluar
            </Button>
          </div>
        </form>
      </Card>

      {/* Evaluation Section Preferences (BL-02) */}
      <Card>
        <CardHeader
          title="Bagian Evaluasi Harian"
          subtitle="Bagian yang dinonaktifkan tidak akan dihitung ke dalam persentase kelengkapan harian."
          icon={<Sliders className="w-4 h-4" />}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SECTION_LABELS.map((item) => {
            const active = enabledSections[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={async () => {
                  const res = await toggleSection(item.key);
                  if (res.error) showToast(res.error, 'error');
                  else showToast('Preferensi bagian diperbarui.', 'success');
                }}
                className={`flex items-center justify-between p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  active ? 'bg-[#EEF1E8]/60 border-[#A3B18A]/50' : 'bg-[#FAF7F2] border-[#EAE3DA]'
                }`}
              >
                <div>
                  <p className="text-sm font-medium text-[#403831]">{item.label}</p>
                  <p className="text-[11px] text-[#897F75]">{item.desc}</p>
                </div>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                    active ? 'bg-[#A3B18A]' : 'bg-[#D7CCC0]'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                      active ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Reminders */}
      <Card>
        <CardHeader
          title="Pengingat & Notifikasi Browser"
          subtitle="Atur pengingat harian, habit, atau review kuartalan."
          icon={<Bell className="w-4 h-4" />}
          action={
            <Button
              variant={preferences?.browser_notifications_enabled ? 'secondary' : 'outline'}
              size="sm"
              onClick={handleRequestNotifications}
            >
              {preferences?.browser_notifications_enabled ? 'Notifikasi Aktif' : 'Aktifkan Notifikasi'}
            </Button>
          }
        />

        <form onSubmit={handleCreateReminder} className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EAE3DA]">
          <div className="md:col-span-4">
            <Input
              placeholder="Judul pengingat"
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
            />
          </div>
          <div className="md:col-span-3">
            <Select value={remType} onChange={(e) => setRemType(e.target.value as Reminder['reminder_type'])}>
              <option value="daily_evaluation">Evaluasi Harian</option>
              <option value="habit">Habit</option>
              <option value="quarterly_review">Review Kuartalan</option>
              <option value="custom">Lainnya</option>
            </Select>
          </div>
          <div className="md:col-span-2">
            <Input type="time" value={remTime} onChange={(e) => setRemTime(e.target.value)} />
          </div>
          <div className="md:col-span-3">
            <Button type="submit" loading={creatingRem} className="w-full" icon={<Plus className="w-4 h-4" />}>
              Tambah Pengingat
            </Button>
          </div>
          <div className="md:col-span-12">
            <Input
              placeholder="Pesan pengingat singkat..."
              value={remMessage}
              onChange={(e) => setRemMessage(e.target.value)}
            />
          </div>
        </form>

        {reminders.length === 0 ? (
          <p className="text-xs text-[#897F75] text-center py-3">Belum ada pengingat tersimpan.</p>
        ) : (
          <div className="space-y-2">
            {reminders.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#EAE3DA] bg-white"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#403831] truncate">{r.title}</span>
                    <Badge className="bg-[#F7ECE6] text-[#9A543C]">{r.time_of_day}</Badge>
                  </div>
                  {r.message && <p className="text-xs text-[#897F75] truncate mt-0.5">{r.message}</p>}
                  <p className="text-[10px] text-[#A99F95] mt-0.5">
                    Hari: {r.days_of_week.map((d) => WEEKDAY_SHORT_ID[d]).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateReminder(r.id, { is_enabled: !r.is_enabled })}
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                      r.is_enabled ? 'bg-[#A3B18A]' : 'bg-[#D7CCC0]'
                    }`}
                    aria-label="Toggle pengingat"
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                        r.is_enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteRemTarget(r)}
                    className="p-1.5 rounded-lg text-[#897F75] hover:text-[#B85C4F] hover:bg-[#F9EAE7] cursor-pointer"
                    aria-label="Hapus pengingat"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Data Export */}
      <Card>
        <CardHeader
          title="Ekspor Data Pribadi"
          subtitle="Unduh salinan data kamu kapan saja dalam format JSON lengkap atau CSV evaluasi."
          icon={<Download className="w-4 h-4" />}
        />
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            loading={exporting === 'json'}
            onClick={() => handleExportData('json')}
            icon={<FileJson className="w-4 h-4 text-[#C77D63]" />}
          >
            Ekspor Semua Data (JSON)
          </Button>
          <Button
            variant="outline"
            loading={exporting === 'csv'}
            onClick={() => handleExportData('csv')}
            icon={<FileSpreadsheet className="w-4 h-4 text-[#6B804F]" />}
          >
            Ekspor Evaluasi (CSV)
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteRemTarget)}
        title="Hapus Pengingat"
        message={`Hapus pengingat "${deleteRemTarget?.title}"?`}
        onConfirm={async () => {
          if (!deleteRemTarget) return;
          const res = await deleteReminder(deleteRemTarget.id);
          if (res.error) showToast(res.error, 'error');
          else showToast('Pengingat dihapus.', 'success');
          setDeleteRemTarget(null);
        }}
        onCancel={() => setDeleteRemTarget(null)}
      />
    </div>
  );
}
