export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns YYYY-MM-DD for `now` in the given IANA timezone (defaults to Asia/Kolkata).
 */
export function getUserTodayStr(
  timezoneStr: string = DEFAULT_TIMEZONE,
  now: Date = new Date()
): string {
  const formatWithTz = (tz: string): string => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;

    if (!year || !month || !day) {
      throw new Error('Could not extract date parts');
    }
    return `${year}-${month}-${day}`;
  };

  try {
    return formatWithTz(timezoneStr || DEFAULT_TIMEZONE);
  } catch {
    return formatWithTz(DEFAULT_TIMEZONE);
  }
}

/**
 * Parses a YYYY-MM-DD string into a UTC Date at midnight (00:00:00Z).
 */
export function parseDateStrUTC(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  // Verify calendar validity (e.g., reject 2026-02-30)
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

/**
 * Formats a UTC Date as YYYY-MM-DD.
 */
export function formatDateUTC(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Adds `deltaDays` (can be negative) to a UTC Date and returns a new UTC Date.
 */
export function addDaysUTC(d: Date, deltaDays: number): Date {
  const next = new Date(d.getTime());
  next.setUTCDate(next.getUTCDate() + deltaDays);
  return next;
}

/**
 * Converts JS getUTCDay() (0=Sun..6=Sat) to ISO/Python weekday (0=Mon..6=Sun).
 */
export function getIsoWeekdayUTC(d: Date): number {
  const jsDay = d.getUTCDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

/**
 * Returns the number of calendar days in a YYYY-MM month string.
 */
export function getDaysInMonth(monthStr: string): number {
  const match = /^(\d{4})-(\d{2})$/.exec(monthStr);
  if (!match) {
    throw new Error('Invalid month format. Expected YYYY-MM.');
  }
  const year = Number(match[1]);
  const monthNum = Number(match[2]);
  if (monthNum < 1 || monthNum > 12) {
    throw new Error('Invalid month format. Expected YYYY-MM.');
  }
  return new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
}
