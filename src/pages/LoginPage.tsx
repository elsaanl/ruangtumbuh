import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Sprout, Mail, Lock, User, Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { Card } from '../components/ui/Card';

type AuthMode = 'login' | 'magic' | 'signup';

export function LoginPage() {
  const { user, isConfigured, signInWithPassword, signUpWithPassword, signInWithMagicLink } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!email.trim()) {
      setError('Masukkan alamat email kamu.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        if (!password) {
          setError('Masukkan kata sandi.');
          return;
        }
        const res = await signInWithPassword(email.trim(), password);
        if (res.error) setError(res.error);
      } else if (mode === 'magic') {
        const res = await signInWithMagicLink(email.trim());
        if (res.error) {
          setError(res.error);
        } else {
          setSuccessMessage('Tautan masuk (magic link) telah dikirim ke email kamu. Silakan cek kotak masuk.');
        }
      } else {
        if (password.length < 6) {
          setError('Kata sandi minimal 6 karakter.');
          return;
        }
        const res = await signUpWithPassword(email.trim(), password, displayName);
        if (res.error) {
          setError(res.error);
        } else if (res.needsConfirmation) {
          setSuccessMessage('Akun berhasil dibuat. Cek email kamu untuk konfirmasi sebelum masuk.');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6 animate-fade-in">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-white border border-[#EAE3DA] shadow-sm flex items-center justify-center text-[#C77D63]">
            <Sprout className="w-7 h-7" />
          </div>
          <h1 className="font-serif-heading text-3xl font-semibold text-[#403831]">Ruang Tumbuh</h1>
          <p className="text-sm text-[#897F75] max-w-xs mx-auto">
            Ruang refleksi pribadi yang tenang untuk mencatat progres, kebiasaan, dan pertumbuhan dirimu.
          </p>
        </div>

        {!isConfigured && (
          <div className="p-4 rounded-2xl bg-[#FBF4E2] border border-[#E9C982]/60 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#8C6B23] shrink-0 mt-0.5" />
            <div className="text-xs text-[#6B521A] leading-relaxed">
              <p className="font-semibold mb-1">Supabase belum dikonfigurasi</p>
              <p>
                Salin <code className="bg-white/70 px-1 rounded">.env.example</code> menjadi{' '}
                <code className="bg-white/70 px-1 rounded">.env</code> lalu isi{' '}
                <code className="bg-white/70 px-1 rounded">VITE_SUPABASE_URL</code> dan{' '}
                <code className="bg-white/70 px-1 rounded">VITE_SUPABASE_ANON_KEY</code>.
              </p>
            </div>
          </div>
        )}

        <Card padding="lg">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#FAF7F2] rounded-xl border border-[#EAE3DA] mb-5">
            {(
              [
                { id: 'login', label: 'Masuk' },
                { id: 'magic', label: 'Magic Link' },
                { id: 'signup', label: 'Buat Akun' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setError(null);
                  setSuccessMessage(null);
                }}
                className={`py-2 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                  mode === tab.id
                    ? 'bg-white text-[#403831] shadow-xs'
                    : 'text-[#897F75] hover:text-[#403831]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="relative">
                <Input
                  label="Nama Panggilan"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Misalnya: Elsa"
                  autoComplete="name"
                />
                <User className="w-4 h-4 text-[#A99F95] absolute right-3.5 top-[34px] pointer-events-none" />
              </div>
            )}

            <div className="relative">
              <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kamu@email.com"
                autoComplete="email"
                required
              />
              <Mail className="w-4 h-4 text-[#A99F95] absolute right-3.5 top-[34px] pointer-events-none" />
            </div>

            {mode !== 'magic' && (
              <div className="relative">
                <Input
                  label="Kata Sandi"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                />
                <Lock className="w-4 h-4 text-[#A99F95] absolute right-3.5 top-[34px] pointer-events-none" />
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-[#F9EAE7] border border-[#B85C4F]/25 text-xs text-[#9E4539]">
                {error}
              </div>
            )}

            {successMessage && (
              <div className="p-3 rounded-xl bg-[#EEF1E8] border border-[#A3B18A]/50 text-xs text-[#4C5939] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </div>
            )}

            <Button type="submit" loading={loading} className="w-full" size="lg">
              {mode === 'login'
                ? 'Masuk ke Ruang Tumbuh'
                : mode === 'magic'
                ? 'Kirim Magic Link'
                : 'Buat Akun Pribadi'}
            </Button>
          </form>

          <p className="text-[11px] text-[#897F75] text-center mt-5 flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C77D63]" />
            Data bersifat privat dan dilindungi Row Level Security (Supabase).
          </p>
        </Card>

        <p className="text-[11px] text-[#897F75] text-center">
          Untuk penggunaan personal, kamu dapat menonaktifkan pendaftaran publik di Supabase Auth Settings setelah membuat akunmu.
        </p>
      </div>
    </div>
  );
}
