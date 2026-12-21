import { useEffect, useRef } from 'react';
import type { Reminder } from '../types/database';

/**
 * Checks enabled reminders every minute while the app is open and sends
 * browser notifications when supported and permitted by the user.
 */
export function useBrowserNotifications(
  reminders: Reminder[],
  enabled: boolean
) {
  const firedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const check = () => {
      const now = new Date();
      const day = now.getDay();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${hh}:${mm}`;
      const dateKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

      for (const r of reminders) {
        if (!r.is_enabled) continue;
        if (!r.days_of_week.includes(day)) continue;
        if (r.time_of_day !== currentTime) continue;

        const key = `${r.id}:${dateKey}:${currentTime}`;
        if (firedRef.current.has(key)) continue;
        firedRef.current.add(key);

        try {
          new Notification(r.title, {
            body: r.message || 'Waktunya meluangkan 3 menit untuk evaluasi di Ruang Tumbuh.',
            icon: '/favicon.svg',
            tag: key,
          });
        } catch {
          // Ignore browser restrictions gracefully
        }
      }
    };

    check();
    const interval = window.setInterval(check, 30000);
    return () => window.clearInterval(interval);
  }, [reminders, enabled]);
}
