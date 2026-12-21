import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  NotebookPen,
  Flame,
  Target,
  BarChart3,
  CalendarDays,
  Settings,
  LogOut,
  Sprout,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', shortLabel: 'Beranda', icon: LayoutDashboard },
  { to: '/evaluasi', label: 'Evaluasi Harian', shortLabel: 'Evaluasi', icon: NotebookPen },
  { to: '/habits', label: 'Habit & Streak', shortLabel: 'Habit', icon: Flame },
  { to: '/planning', label: 'Quarterly Plan', shortLabel: 'Plan', icon: Target },
  { to: '/analytics', label: 'Growth Analytics', shortLabel: 'Analitik', icon: BarChart3 },
  { to: '/history', label: 'Riwayat Refleksi', shortLabel: 'Riwayat', icon: CalendarDays },
  { to: '/settings', label: 'Pengaturan', shortLabel: 'Setelan', icon: Settings },
];

const MOBILE_NAV_ITEMS = NAV_ITEMS.slice(0, 5);

export function AppLayout() {
  const { profile, user, signOut } = useAuth();
  const location = useLocation();
  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'Sahabat Tumbuh';

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#403831] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-[#EAE3DA] z-30">
        {/* Brand */}
        <div className="px-6 py-5 flex items-center gap-3 border-b border-[#EAE3DA]/70">
          <div className="w-10 h-10 rounded-2xl bg-[#FAF7F2] border border-[#EAE3DA] flex items-center justify-center text-[#C77D63] shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-serif-heading text-lg font-semibold text-[#403831] leading-tight truncate">
              Ruang Tumbuh
            </h1>
            <p className="text-[11px] text-[#897F75] truncate">Personal Growth Space</p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                    isActive
                      ? 'bg-[#F7ECE6] text-[#9A543C] shadow-xs'
                      : 'text-[#897F75] hover:bg-[#FAF7F2] hover:text-[#403831]'
                  )
                }
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* User footer */}
        <div className="p-3 border-t border-[#EAE3DA]/70">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#FAF7F2]">
            <div className="w-8 h-8 rounded-full bg-[#F2C6B4] text-[#403831] font-semibold text-xs flex items-center justify-center shrink-0">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#403831] truncate">{displayName}</p>
              <p className="text-[10px] text-[#897F75] truncate">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              title="Keluar"
              aria-label="Keluar dari akun"
              className="p-1.5 rounded-lg text-[#897F75] hover:text-[#B85C4F] hover:bg-white transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-20 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#EAE3DA] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-[#EAE3DA] flex items-center justify-center text-[#C77D63]">
              <Sprout className="w-4 h-4" />
            </div>
            <span className="font-serif-heading text-base font-semibold text-[#403831]">
              Ruang Tumbuh
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <NavLink
              to="/history"
              className={({ isActive }) =>
                cn(
                  'p-2 rounded-xl transition-colors',
                  isActive ? 'bg-[#F7ECE6] text-[#9A543C]' : 'text-[#897F75] hover:bg-white'
                )
              }
              aria-label="Riwayat Refleksi"
            >
              <CalendarDays className="w-4 h-4" />
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) =>
                cn(
                  'p-2 rounded-xl transition-colors',
                  isActive ? 'bg-[#F7ECE6] text-[#9A543C]' : 'text-[#897F75] hover:bg-white'
                )
              }
              aria-label="Pengaturan"
            >
              <Settings className="w-4 h-4" />
            </NavLink>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 lg:py-7 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          <div key={location.pathname} className="animate-fade-in">
            <Outlet />
          </div>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#EAE3DA] px-2 pt-1.5 pb-safe"
          aria-label="Navigasi bawah"
        >
          <div className="grid grid-cols-5 gap-1">
            {MOBILE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[10px] font-medium transition-colors',
                      isActive ? 'text-[#C77D63] bg-[#F7ECE6]/70' : 'text-[#897F75]'
                    )
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span className="truncate max-w-full">{item.shortLabel}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
