/**
 * Combine conditional CSS class names safely.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/**
 * Returns local calendar date in YYYY-MM-DD format (avoids UTC shift bugs).
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD string as a local Date at midnight.
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Add or subtract days from a YYYY-MM-DD string.
 */
export function shiftDate(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return getLocalDateString(d);
}

/**
 * Format date nicely in Indonesian locale.
 */
export function formatDateID(
  dateStr: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }
): string {
  const d = parseLocalDate(dateStr);
  return new Intl.DateTimeFormat('id-ID', options).format(d);
}

/**
 * Format short date e.g. "21 Des"
 */
export function formatShortDateID(dateStr: string): string {
  return formatDateID(dateStr, { day: 'numeric', month: 'short' });
}

/**
 * Format time-appropriate greeting in Indonesian.
 */
export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/**
 * Format currency (defaults to IDR).
 */
export function formatCurrency(amount: number, currency = 'IDR'): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'IDR' ? 0 : 2,
  }).format(amount);
}

/**
 * Get current quarter (1..4) and year.
 */
export function getCurrentQuarter(date: Date = new Date()): { year: number; quarter: 1 | 2 | 3 | 4 } {
  const quarter = (Math.floor(date.getMonth() / 3) + 1) as 1 | 2 | 3 | 4;
  return { year: date.getFullYear(), quarter };
}

export function getQuarterMonths(quarter: 1 | 2 | 3 | 4): { start: number; end: number; label: string; months: number[] } {
  switch (quarter) {
    case 1:
      return { start: 1, end: 3, label: 'Januari – Maret', months: [1, 2, 3] };
    case 2:
      return { start: 4, end: 6, label: 'April – Juni', months: [4, 5, 6] };
    case 3:
      return { start: 7, end: 9, label: 'Juli – September', months: [7, 8, 9] };
    case 4:
      return { start: 10, end: 12, label: 'Oktober – Desember', months: [10, 11, 12] };
  }
}

export const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const WEEKDAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Get date range boundaries for analytics filters.
 */
export function getDateRangeForPeriod(
  period: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'custom',
  customStart?: string,
  customEnd?: string,
  todayStr: string = getLocalDateString()
): { start: string; end: string } {
  if (period === 'custom' && customStart && customEnd) {
    return customStart <= customEnd
      ? { start: customStart, end: customEnd }
      : { start: customEnd, end: customStart };
  }
  const today = parseLocalDate(todayStr);
  if (period === 'daily') {
    return { start: todayStr, end: todayStr };
  }
  if (period === 'weekly') {
    return { start: shiftDate(todayStr, -6), end: todayStr };
  }
  if (period === 'monthly') {
    return { start: shiftDate(todayStr, -29), end: todayStr };
  }
  // quarterly
  const { year, quarter } = getCurrentQuarter(today);
  const startMonth = (quarter - 1) * 3;
  const start = getLocalDateString(new Date(year, startMonth, 1));
  return { start, end: todayStr };
}

/**
 * Trigger a browser file download.
 */
export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Safely escape CSV cells.
 */
export function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escapeCell = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    const str = typeof value === 'object' ? JSON.stringify(value) : String(value);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCell(row[h])).join(','));
  }
  return lines.join('\n');
}

/**
 * Friendly error message extractor for Supabase/network errors.
 */
export function getErrorMessage(error: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error instanceof Error) {
    if (error.message.toLowerCase().includes('failed to fetch')) {
      return 'Koneksi terputus. Data belum tersimpan — periksa internet kamu lalu coba lagi.';
    }
    return error.message || fallback;
  }
  if (typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string') {
    const msg = (error as { message: string }).message;
    if (msg.toLowerCase().includes('failed to fetch')) {
      return 'Koneksi terputus. Data belum tersimpan — periksa internet kamu lalu coba lagi.';
    }
    return msg;
  }
  return fallback;
}
