import { describe, it, expect } from 'vitest';
import { calculateHabitStreaks } from '../services/streakService';

describe('calculateHabitStreaks (ported from streak_service.py)', () => {
  it('counts consecutive active days including today when completed', () => {
    const completed = new Set(['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28']);
    const [curr, best] = calculateHabitStreaks([0, 1, 2, 3, 4, 5, 6], completed, '2026-11-28');
    expect(curr).toBe(4);
    expect(best).toBe(4);
  });

  it('continues current streak from yesterday when today is active but not yet checked', () => {
    const completed = new Set(['2026-11-26', '2026-11-27']);
    const [curr, best] = calculateHabitStreaks([0, 1, 2, 3, 4, 5, 6], completed, '2026-11-28');
    expect(curr).toBe(2);
    expect(best).toBe(2);
  });

  it('skips scheduled off days without breaking the streak', () => {
    // Active Mon(0), Wed(2), Fri(4).
    // 2026-11-27 is Friday, 2026-11-25 is Wednesday, 2026-11-23 is Monday.
    // 2026-11-28 is Saturday (rest day).
    const completed = new Set(['2026-11-23', '2026-11-25', '2026-11-27']);
    const [curr, best] = calculateHabitStreaks([0, 2, 4], completed, '2026-11-28');
    expect(curr).toBe(3);
    expect(best).toBe(3);
  });

  it('breaks current streak when an active day is missed while preserving best streak', () => {
    // 5-day streak earlier in the month, missed 2026-11-27, completed today 2026-11-28
    const completed = new Set([
      '2026-11-10',
      '2026-11-11',
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
      '2026-11-28',
    ]);
    const [curr, best] = calculateHabitStreaks([0, 1, 2, 3, 4, 5, 6], completed, '2026-11-28');
    expect(curr).toBe(1);
    expect(best).toBe(5);
  });

  it('stops walking back before habitCreatedDateStr', () => {
    const completed = new Set(['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28']);
    const [curr, best] = calculateHabitStreaks(
      [0, 1, 2, 3, 4, 5, 6],
      completed,
      '2026-11-28',
      '2026-11-27'
    );
    expect(curr).toBe(2);
    expect(best).toBe(4);
  });

  it('defaults empty activeDays to all 7 days of the week', () => {
    const completed = new Set(['2026-11-27', '2026-11-28']);
    const [curr, best] = calculateHabitStreaks([], completed, '2026-11-28');
    expect(curr).toBe(2);
    expect(best).toBe(2);
  });
});
