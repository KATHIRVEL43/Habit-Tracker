import { DEFAULT_TIMEZONE, getUserTodayStr } from './timezone';

/**
 * Resolves the target log date string: uses the provided date (daily YYYY-MM-DD,
 * weekly YYYY-MM-W1..5, or monthly YYYY-MM-M) if non-empty, otherwise defaults
 * to today in the user's timezone (matching backend/app/routers/logs.py).
 */
export function resolveTargetLogDate(
  requestedDate?: string | null,
  timezone: string = DEFAULT_TIMEZONE,
  now: Date = new Date()
): string {
  if (requestedDate && requestedDate.trim().length > 0) {
    return requestedDate.trim();
  }
  return getUserTodayStr(timezone, now);
}

/**
 * Classifies a YYYY-MM-DD date string relative to `todayStr` (YYYY-MM-DD).
 */
export function classifyDateRelativeToToday(
  dateStr: string,
  todayStr: string
): 'past' | 'today' | 'future' {
  if (dateStr === todayStr) return 'today';
  if (dateStr < todayStr) return 'past';
  return 'future';
}

/**
 * Strict today-only edit predicate used by DayCell and validation helpers.
 */
export function isTodayDate(dateStr: string, todayStr: string): boolean {
  return dateStr === todayStr;
}
