import { Habit } from '../types';

export type HabitFrequency = 'daily' | 'weekly' | 'monthly';

const FREQUENCY_RANK: Record<HabitFrequency, number> = {
  daily: 0,
  weekly: 1,
  monthly: 2,
};

export function getHabitFrequency(habit: Pick<Habit, 'frequency'>): HabitFrequency {
  return habit.frequency || 'daily';
}

/**
 * Sorts habits deterministically by `order` ascending (gap-tolerant),
 * breaking ties by `created_at` then `id`.
 */
export function sortHabitsByOrder<T extends Pick<Habit, 'id' | 'order' | 'created_at'>>(
  habits: T[]
): T[] {
  return [...habits].sort((a, b) => {
    const orderDiff = (a.order ?? 0) - (b.order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    const createdDiff = (a.created_at || '').localeCompare(b.created_at || '');
    if (createdDiff !== 0) return createdDiff;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Sorts habits grouped by category (daily -> weekly -> monthly),
 * then by `order` within each category.
 */
export function sortHabitsByCategoryAndOrder<
  T extends Pick<Habit, 'id' | 'frequency' | 'order' | 'created_at'>
>(habits: T[]): T[] {
  return [...habits].sort((a, b) => {
    const freqDiff =
      FREQUENCY_RANK[getHabitFrequency(a)] - FREQUENCY_RANK[getHabitFrequency(b)];
    if (freqDiff !== 0) return freqDiff;
    const orderDiff = (a.order ?? 0) - (b.order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return (a.created_at || '').localeCompare(b.created_at || '');
  });
}

/**
 * Moves `activeId` to `overId`'s position within `habits` and re-indexes `order` (0..n-1).
 * Returns the original array reference if no change is needed.
 */
export function reorderHabitList(
  habits: Habit[],
  activeId: string,
  overId: string
): Habit[] {
  if (!activeId || !overId || activeId === overId) return habits;

  const oldIndex = habits.findIndex((h) => h.id === activeId);
  const newIndex = habits.findIndex((h) => h.id === overId);
  if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
    return habits;
  }

  const next = [...habits];
  const [moved] = next.splice(oldIndex, 1);
  next.splice(newIndex, 0, moved);

  return next.map((habit, index) => ({
    ...habit,
    order: index,
  }));
}

/**
 * Merges a reordered category subset back into the full habits list,
 * preserving other categories and sorting each category by `order`.
 */
export function mergeReorderedCategory(
  allHabits: Habit[],
  reorderedCategoryHabits: Habit[]
): Habit[] {
  const updatedById = new Map(reorderedCategoryHabits.map((h) => [h.id, h]));
  const merged = allHabits.map((h) => updatedById.get(h.id) || h);
  return sortHabitsByOrder(merged);
}

/**
 * Builds the minimal payload needed to persist `order` (0..n-1) for a list.
 */
export function buildReorderBatchItems(
  reorderedHabits: Habit[]
): { id: string; order: number }[] {
  return reorderedHabits.map((habit, index) => ({
    id: habit.id,
    order: index,
  }));
}
