import { describe, it, expect } from 'vitest';
import {
  DEFAULT_TIMEZONE,
  getDaysInMonth,
  getIsoWeekdayUTC,
  getUserTodayStr,
  parseDateStrUTC,
} from '../services/timezone';
import {
  classifyDateRelativeToToday,
  isTodayDate,
  resolveTargetLogDate,
} from '../services/todayRule';
import { computeMonthView } from '../api/logs';
import { Habit } from '../types';

describe('timezone & todayRule (ported from timezone.py & test_today_rule.py)', () => {
  it('computes today string in Asia/Kolkata vs America/New_York across midnight boundary', () => {
    // 2026-11-28T20:00:00Z = 2026-11-29 01:30 IST (Asia/Kolkata) and 2026-11-28 15:00 EST (America/New_York)
    const utcMoment = new Date('2026-11-28T20:00:00Z');
    expect(getUserTodayStr('Asia/Kolkata', utcMoment)).toBe('2026-11-29');
    expect(getUserTodayStr('America/New_York', utcMoment)).toBe('2026-11-28');
  });

  it('falls back to Asia/Kolkata for invalid timezone strings', () => {
    const utcMoment = new Date('2026-11-28T20:00:00Z');
    expect(getUserTodayStr('Invalid/Zone', utcMoment)).toBe(
      getUserTodayStr(DEFAULT_TIMEZONE, utcMoment)
    );
  });

  it('defaults omitted or blank requestedDate to user today in resolveTargetLogDate', () => {
    const utcMoment = new Date('2026-11-28T12:00:00Z');
    expect(resolveTargetLogDate(undefined, 'Asia/Kolkata', utcMoment)).toBe('2026-11-28');
    expect(resolveTargetLogDate('   ', 'Asia/Kolkata', utcMoment)).toBe('2026-11-28');
    expect(resolveTargetLogDate('2026-11-15', 'Asia/Kolkata', utcMoment)).toBe('2026-11-15');
    expect(resolveTargetLogDate('2026-11-W3', 'Asia/Kolkata', utcMoment)).toBe('2026-11-W3');
    expect(resolveTargetLogDate('2026-11-M', 'Asia/Kolkata', utcMoment)).toBe('2026-11-M');
  });

  it('classifies past, today, and future dates accurately for today-only editing', () => {
    expect(classifyDateRelativeToToday('2026-11-27', '2026-11-28')).toBe('past');
    expect(classifyDateRelativeToToday('2026-11-28', '2026-11-28')).toBe('today');
    expect(classifyDateRelativeToToday('2026-11-29', '2026-11-28')).toBe('future');

    expect(isTodayDate('2026-11-28', '2026-11-28')).toBe(true);
    expect(isTodayDate('2026-11-27', '2026-11-28')).toBe(false);
    expect(isTodayDate('2026-11-29', '2026-11-28')).toBe(false);
  });

  it('computes ISO weekday (0=Mon..6=Sun) and days in month including leap years', () => {
    const sat = parseDateStrUTC('2026-11-28');
    expect(sat).not.toBeNull();
    expect(getIsoWeekdayUTC(sat!)).toBe(5);

    expect(getDaysInMonth('2024-02')).toBe(29);
    expect(getDaysInMonth('2026-02')).toBe(28);
    expect(getDaysInMonth('2026-11')).toBe(30);
  });

  it('computes MonthViewData summaries and overall_progress identically to backend logs.py', () => {
    const habits: Habit[] = [
      {
        id: 'h1',
        user_id: 'u1',
        name: 'Daily Code',
        frequency: 'daily',
        monthly_goal: 25,
        color: '#8D2D5B',
        emoji: '💻',
        active_days: [0, 1, 2, 3, 4, 5, 6],
        order: 0,
        archived: false,
        created_at: '2026-11-01T00:00:00Z',
        updated_at: '2026-11-01T00:00:00Z',
      },
    ];

    const view = computeMonthView('2026-11', '2026-11-28', habits, {
      h1: {
        '2026-11-15': true,
        '2026-11-28': true,
      },
    });

    expect(view.days_in_month).toBe(30);
    expect(view.server_today).toBe('2026-11-28');
    expect(view.summaries.h1.completed_count).toBe(2);
    expect(view.summaries.h1.completion_rate).toBe(8);
    expect(view.summaries.h1.current_streak).toBe(1);
    expect(view.summaries.h1.best_streak).toBe(1);
    expect(view.overall_progress).toBe(8);
  });
});
