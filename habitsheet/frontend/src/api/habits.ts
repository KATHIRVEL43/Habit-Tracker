import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
  DocumentData,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getHabitFrequency, sortHabitsByOrder } from '../services/habitOrder';
import { Habit } from '../types';

export function mapHabitDoc(id: string, uid: string, data: DocumentData): Habit {
  const nowIso = new Date().toISOString();
  return {
    id,
    user_id: (data.user_id as string) || uid,
    name: (data.name as string) || '',
    frequency: (data.frequency as Habit['frequency']) || 'daily',
    monthly_goal: typeof data.monthly_goal === 'number' ? data.monthly_goal : 20,
    color: (data.color as string) || '#8D2D5B',
    emoji: (data.emoji as string) || '🌸',
    active_days: Array.isArray(data.active_days)
      ? (data.active_days as number[])
      : [0, 1, 2, 3, 4, 5, 6],
    order: typeof data.order === 'number' ? data.order : 0,
    archived: Boolean(data.archived),
    created_at: (data.created_at as string) || nowIso,
    updated_at: (data.updated_at as string) || nowIso,
  };
}

export async function listHabits(
  uid: string,
  includeArchived: boolean = false
): Promise<Habit[]> {
  const habitsCol = collection(db, 'users', uid, 'habits');
  const q = query(habitsCol, orderBy('order', 'asc'));
  const snap = await getDocs(q);

  const habits: Habit[] = [];
  snap.forEach((docSnap) => {
    const habit = mapHabitDoc(docSnap.id, uid, docSnap.data());
    if (includeArchived || !habit.archived) {
      habits.push(habit);
    }
  });
  return sortHabitsByOrder(habits);
}

export async function createHabit(
  uid: string,
  payload: Partial<Habit>
): Promise<Habit> {
  const existing = await listHabits(uid, false);
  const frequency = payload.frequency || 'daily';
  const categoryCount = existing.filter(
    (h) => getHabitFrequency(h) === frequency
  ).length;
  const nowIso = new Date().toISOString();

  const docData = {
    user_id: uid,
    name: (payload.name || '').trim(),
    frequency,
    monthly_goal:
      typeof payload.monthly_goal === 'number' ? payload.monthly_goal : 20,
    color: payload.color || '#8D2D5B',
    emoji: payload.emoji || '🌸',
    active_days:
      payload.active_days && payload.active_days.length > 0
        ? payload.active_days
        : [0, 1, 2, 3, 4, 5, 6],
    order: categoryCount,
    archived: false,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const docRef = await addDoc(collection(db, 'users', uid, 'habits'), docData);
  return {
    id: docRef.id,
    ...docData,
  };
}

export async function updateHabit(
  uid: string,
  habitId: string,
  payload: Partial<Habit>
): Promise<Habit> {
  const habitRef = doc(db, 'users', uid, 'habits', habitId);
  const updates: Record<string, unknown> = {};

  if (payload.name !== undefined) updates.name = payload.name.trim();
  if (payload.frequency !== undefined) updates.frequency = payload.frequency;
  if (payload.monthly_goal !== undefined)
    updates.monthly_goal = Number(payload.monthly_goal);
  if (payload.color !== undefined) updates.color = payload.color;
  if (payload.emoji !== undefined) updates.emoji = payload.emoji;
  if (payload.active_days !== undefined) updates.active_days = payload.active_days;
  if (payload.order !== undefined) updates.order = payload.order;
  if (payload.archived !== undefined) updates.archived = payload.archived;

  if (Object.keys(updates).length > 0) {
    updates.updated_at = new Date().toISOString();
    await updateDoc(habitRef, updates);
  }

  const snap = await getDoc(habitRef);
  if (!snap.exists()) {
    throw new Error('Habit not found.');
  }
  return mapHabitDoc(snap.id, uid, snap.data());
}

/**
 * Re-indexes remaining active habits in `frequency` (0..n-1) when an item is archived/deleted.
 */
async function reindexCategoryAfterRemoval(
  uid: string,
  frequency: Habit['frequency']
): Promise<void> {
  const remaining = await listHabits(uid, false);
  const targetFreq = frequency || 'daily';
  const categoryHabits = remaining.filter(
    (h) => getHabitFrequency(h) === targetFreq
  );

  const updates = categoryHabits
    .map((h, idx) => ({ id: h.id, currentOrder: h.order, nextOrder: idx }))
    .filter((item) => item.currentOrder !== item.nextOrder);

  if (updates.length === 0) return;

  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();
  for (const item of updates) {
    batch.update(doc(db, 'users', uid, 'habits', item.id), {
      order: item.nextOrder,
      updated_at: nowIso,
    });
  }
  await batch.commit();
}

export async function deleteHabit(
  uid: string,
  habitId: string,
  hardDelete: boolean = false
): Promise<void> {
  const habitRef = doc(db, 'users', uid, 'habits', habitId);
  const snap = await getDoc(habitRef);
  const removedFrequency = snap.exists()
    ? ((snap.data().frequency as Habit['frequency']) || 'daily')
    : 'daily';

  if (!hardDelete) {
    await updateDoc(habitRef, {
      archived: true,
      updated_at: new Date().toISOString(),
    });
    await reindexCategoryAfterRemoval(uid, removedFrequency);
    return;
  }

  await deleteDoc(habitRef);

  // Clean up associated logs in batches of <= 450
  const logsQuery = query(
    collection(db, 'users', uid, 'logs'),
    where('habit_id', '==', habitId)
  );
  const logsSnap = await getDocs(logsQuery);

  let batch = writeBatch(db);
  let opCount = 0;
  for (const logDoc of logsSnap.docs) {
    batch.delete(logDoc.ref);
    opCount++;
    if (opCount >= 450) {
      await batch.commit();
      batch = writeBatch(db);
      opCount = 0;
    }
  }
  if (opCount > 0) {
    await batch.commit();
  }

  await reindexCategoryAfterRemoval(uid, removedFrequency);
}

/**
 * Persists `order` (0..n-1) for habits in the affected list using a single Firestore writeBatch.
 */
export async function persistHabitOrder(
  uid: string,
  items: { id: string; order: number }[]
): Promise<void> {
  if (items.length === 0) return;

  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();
  for (const item of items) {
    const ref = doc(db, 'users', uid, 'habits', item.id);
    batch.update(ref, { order: item.order, updated_at: nowIso });
  }
  await batch.commit();
}

export async function reorderHabits(
  uid: string,
  items: { id: string; order: number }[]
): Promise<Habit[]> {
  await persistHabitOrder(uid, items);
  return listHabits(uid, false);
}

/**
 * Real-time subscription for active habits (syncs offline cache + cloud changes across devices).
 */
export function subscribeToHabits(
  uid: string,
  onUpdate: (habits: Habit[]) => void,
  includeArchived: boolean = false
): () => void {
  const q = query(collection(db, 'users', uid, 'habits'), orderBy('order', 'asc'));
  return onSnapshot(q, (snap) => {
    const habits: Habit[] = [];
    snap.forEach((docSnap) => {
      const habit = mapHabitDoc(docSnap.id, uid, docSnap.data());
      if (includeArchived || !habit.archived) {
        habits.push(habit);
      }
    });
    onUpdate(sortHabitsByOrder(habits));
  });
}
