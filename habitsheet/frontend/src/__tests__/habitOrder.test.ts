import { describe, it, expect } from 'vitest';
import {
  buildReorderBatchItems,
  mergeReorderedCategory,
  reorderHabitList,
  sortHabitsByCategoryAndOrder,
  sortHabitsByOrder,
} from '../services/habitOrder';
import { Habit } from '../types';

function makeHabit(
  id: string,
  order: number,
  frequency: 'daily' | 'weekly' | 'monthly' = 'daily'
): Habit {
  return {
    id,
    user_id: 'u1',
    name: `Habit ${id}`,
    frequency,
    monthly_goal: 20,
    color: '#8D2D5B',
    emoji: '🌸',
    active_days: [0, 1, 2, 3, 4, 5, 6],
    order,
    archived: false,
    created_at: `2026-11-01T00:00:0${order}Z`,
    updated_at: '2026-11-01T00:00:00Z',
  };
}

describe('habitOrder reorder & sorting utilities', () => {
  it('moves an item down and re-indexes order 0..n-1', () => {
    const list = [makeHabit('a', 0), makeHabit('b', 1), makeHabit('c', 2)];
    const reordered = reorderHabitList(list, 'a', 'c');

    expect(reordered.map((h) => h.id)).toEqual(['b', 'c', 'a']);
    expect(reordered.map((h) => h.order)).toEqual([0, 1, 2]);
    expect(buildReorderBatchItems(reordered)).toEqual([
      { id: 'b', order: 0 },
      { id: 'c', order: 1 },
      { id: 'a', order: 2 },
    ]);
  });

  it('moves an item up and re-indexes order 0..n-1', () => {
    const list = [makeHabit('a', 0), makeHabit('b', 1), makeHabit('c', 2)];
    const reordered = reorderHabitList(list, 'c', 'a');

    expect(reordered.map((h) => h.id)).toEqual(['c', 'a', 'b']);
    expect(reordered.map((h) => h.order)).toEqual([0, 1, 2]);
  });

  it('returns the original array reference when activeId equals overId or is missing', () => {
    const list = [makeHabit('a', 0), makeHabit('b', 1)];
    expect(reorderHabitList(list, 'a', 'a')).toBe(list);
    expect(reorderHabitList(list, 'a', 'missing')).toBe(list);
  });

  it('merges a reordered category without disturbing other categories', () => {
    const all = [
      makeHabit('d1', 0, 'daily'),
      makeHabit('d2', 1, 'daily'),
      makeHabit('w1', 0, 'weekly'),
      makeHabit('w2', 1, 'weekly'),
      makeHabit('m1', 0, 'monthly'),
    ];

    const reorderedDaily = reorderHabitList(
      all.filter((h) => h.frequency === 'daily'),
      'd2',
      'd1'
    );

    const merged = mergeReorderedCategory(all, reorderedDaily);
    const dailyIds = merged.filter((h) => h.frequency === 'daily').map((h) => h.id);
    const weeklyIds = merged.filter((h) => h.frequency === 'weekly').map((h) => h.id);
    const monthlyIds = merged.filter((h) => h.frequency === 'monthly').map((h) => h.id);

    expect(dailyIds).toEqual(['d2', 'd1']);
    expect(weeklyIds).toEqual(['w1', 'w2']);
    expect(monthlyIds).toEqual(['m1']);
  });

  it('sorts stably even with order gaps after archiving/deleting', () => {
    const gapped = [makeHabit('c', 5), makeHabit('a', 0), makeHabit('b', 2)];
    expect(sortHabitsByOrder(gapped).map((h) => h.id)).toEqual(['a', 'b', 'c']);
  });

  it('groups by frequency category then order for manage/mobile views', () => {
    const mixed = [
      makeHabit('m1', 0, 'monthly'),
      makeHabit('d2', 1, 'daily'),
      makeHabit('w1', 0, 'weekly'),
      makeHabit('d1', 0, 'daily'),
    ];
    expect(sortHabitsByCategoryAndOrder(mixed).map((h) => h.id)).toEqual([
      'd1',
      'd2',
      'w1',
      'm1',
    ]);
  });
});
