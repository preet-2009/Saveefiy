export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

export function toLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.split('-').map((p) => Number.parseInt(p, 10));
  const y = parts[0] ?? 2026;
  const m = (parts[1] ?? 1) - 1;
  const d = parts[2] ?? 1;
  return new Date(y, m, d, 12, 0, 0, 0);
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return toLocalDateStr(dt);
}

/** Monday-based start of week (YYYY-MM-DD). */
export function getWeekStart(dateInput: Date | string = new Date()): string {
  const dt = typeof dateInput === 'string' ? parseLocalDate(dateInput) : new Date(dateInput);
  dt.setHours(12, 0, 0, 0);
  const jsDay = dt.getDay(); // 0=Sun..6=Sat
  const offset = jsDay === 0 ? -6 : 1 - jsDay;
  dt.setDate(dt.getDate() + offset);
  return toLocalDateStr(dt);
}

export function getWeekEnd(weekStart: string): string {
  return addDays(weekStart, 6);
}

export function daysBetween(startDateStr: string, endDateStr: string): number {
  const a = parseLocalDate(startDateStr).getTime();
  const b = parseLocalDate(endDateStr).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatShortDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatTime12h(time24: string): string {
  const [hRaw, mRaw] = time24.split(':');
  const h = Number.parseInt(hRaw ?? '19', 10);
  const m = Number.parseInt(mRaw ?? '0', 10);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function getNextWeeklyOccurrence(
  dayOfWeek: number,
  time24: string,
  from: Date = new Date(),
): Date {
  const [hRaw, mRaw] = time24.split(':');
  const hour = Math.min(23, Math.max(0, Number.parseInt(hRaw ?? '19', 10) || 19));
  const minute = Math.min(59, Math.max(0, Number.parseInt(mRaw ?? '0', 10) || 0));
  const targetDay = ((dayOfWeek % 7) + 7) % 7;

  const next = new Date(from);
  next.setSeconds(0, 0);
  const dayDiff = (targetDay - from.getDay() + 7) % 7;
  next.setDate(from.getDate() + dayDiff);
  next.setHours(hour, minute, 0, 0);

  if (next.getTime() <= from.getTime()) {
    next.setDate(next.getDate() + 7);
  }
  return next;
}

export function formatRelativeCountdown(target: Date, now: Date = new Date()): string {
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) return 'Due now';
  const totalMinutes = Math.round(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}
