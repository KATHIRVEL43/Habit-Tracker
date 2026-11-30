import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { sortHabitsByOrder } from '../services/habitOrder';
import { calculateHabitStreaks } from '../services/streakService';
import { DEFAULT_TIMEZONE, getDaysInMonth, getUserTodayStr } from '../services/timezone';
import { resolveTargetLogDate } from '../services/todayRule';
import { Habit, HabitMonthSummary, MonthViewData } from '../types';
import { listHabits, mapHabitDoc } from './habits';

export interface LogToggleResult {
  id: string;
  habit_id: string;
  user_id: string;
  date: string;
  month: string;
  completed: boolean;
  updated_at: string;
}

/**
 * Computes summaries and overall_progress from already-fetched habits and month logs.
 * Used both on initial month load and synchronously during optimistic toggles.
 */
export function computeMonthView(
  month: string,
  serverToday: string,
  habits: Habit[],
  logsMap: Record<string, Record<string, boolean>>
): MonthViewData {
  const daysInMonth = getDaysInMonth(month);
  const summaries: Record<string, HabitMonthSummary> = {};
  let totalCompleted = 0;
  let totalGoals = 0;

  for (const habit of habits) {
    const habitLogs = logsMap[habit.id] || {};
    const completedDates = new Set<string>();
    let completedInMonth = 0;

    for (const [dateStr, done] of Object.entries(habitLogs)) {
      if (done) {
        completedDates.add(dateStr);
        if (dateStr.startsWith(month)) {
          completedInMonth++;
        }
      }
    }

    const goal = habit.monthly_goal || 1;
    const pct = Math.round((completedInMonth / goal) * 1000) / 10;

    const [currStreak, bestStreak] = calculateHabitStreaks(
      habit.active_days,
      completedDates,
      serverToday
    );

    summaries[habit.id] = {
      habit_id: habit.id,
      completed_count: completedInMonth,
      goal: habit.monthly_goal,
      completion_rate: pct,
      current_streak: currStreak,
      best_streak: bestStreak,
    };

    totalCompleted += completedInMonth;
    totalGoals += habit.monthly_goal;
  }

  const overallProgress =
    Math.round((totalCompleted / Math.max(totalGoals, 1)) * 1000) / 10;

  return {
    month,
    server_today: serverToday,
    days_in_month: daysInMonth,
    habits,
    logs: logsMap,
    summaries,
    overall_progress: overallProgress,
  };
}

/**
 * Fetches active habits + all logs for `month` in ONE logs query (`where('month', '==', month)`).
 */
export async function getMonthLogs(
  uid: string,
  month: string,
  timezone: string = DEFAULT_TIMEZONE
): Promise<MonthViewData> {
  const serverToday = getUserTodayStr(timezone);

  const [habits, logsSnap] = await Promise.all([
    listHabits(uid, false),
    getDocs(
      query(collection(db, 'users', uid, 'logs'), where('month', '==', month))
    ),
  ]);

  const logsMap: Record<string, Record<string, boolean>> = {};
  for (const h of habits) {
    logsMap[h.id] = {};
  }

  logsSnap.forEach((docSnap) => {
    const data = docSnap.data();
    const hid = data.habit_id as string;
    const dStr = data.date as string;
    const completed = Boolean(data.completed);
    if (hid && dStr && hid in logsMap) {
      logsMap[hid][dStr] = completed;
    }
  });

  return computeMonthView(month, serverToday, habits, logsMap);
}

/**
 * Real-time listener for habits + a month's logs.
 * Fires immediately from IndexedDB cache when offline, and syncs live across devices when online.
 */
export function subscribeToMonthLogs(
  uid: string,
  month: string,
  timezone: string = DEFAULT_TIMEZONE,
  onUpdate: (data: MonthViewData) => void
): () => void {
  let habitsReady = false;
  let logsReady = false;
  let latestHabits: Habit[] = [];
  let rawLogs: Array<{ habitId: string; date: string; completed: boolean }> = [];

  const emitIfReady = () => {
    if (!habitsReady || !logsReady) return;
    const logsMap: Record<string, Record<string, boolean>> = {};
    for (const h of latestHabits) {
      logsMap[h.id] = {};
    }
    for (const entry of rawLogs) {
      if (entry.habitId in logsMap) {
        logsMap[entry.habitId][entry.date] = entry.completed;
      }
    }
    onUpdate(
      computeMonthView(month, getUserTodayStr(timezone), latestHabits, logsMap)
    );
  };

  const habitsQuery = query(
    collection(db, 'users', uid, 'habits'),
    orderBy('order', 'asc')
  );
  const logsQuery = query(
    collection(db, 'users', uid, 'logs'),
    where('month', '==', month)
  );

  const unsubHabits = onSnapshot(
    habitsQuery,
    (snap) => {
      const next: Habit[] = [];
      snap.forEach((docSnap) => {
        const habit = mapHabitDoc(docSnap.id, uid, docSnap.data());
        if (!habit.archived) {
          next.push(habit);
        }
      });
      latestHabits = sortHabitsByOrder(next);
      habitsReady = true;
      emitIfReady();
    },
    () => {
      // Ignore transient listener errors while offline; cached queries still work
    }
  );

  const unsubLogs = onSnapshot(
    logsQuery,
    (snap) => {
      const entries: Array<{ habitId: string; date: string; completed: boolean }> = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const hid = data.habit_id as string;
        const dStr = data.date as string;
        if (hid && dStr) {
          entries.push({
            habitId: hid,
            date: dStr,
            completed: Boolean(data.completed),
          });
        }
      });
      rawLogs = entries;
      logsReady = true;
      emitIfReady();
    },
    () => {
      // Ignore transient listener errors while offline
    }
  );

  return () => {
    unsubHabits();
    unsubLogs();
  };
}

/**
 * Toggles a habit log using deterministic doc ID `${habitId}_${targetDate}` to prevent duplicates.
 * Stores `month` (YYYY-MM) so month views load with a single equality query.
 */
export async function toggleLog(
  uid: string,
  habitId: string,
  completed: boolean,
  requestedDate?: string | null,
  timezone: string = DEFAULT_TIMEZONE
): Promise<LogToggleResult> {
  const targetDate = resolveTargetLogDate(requestedDate, timezone);
  const month = targetDate.slice(0, 7);
  const logId = `${habitId}_${targetDate}`;
  const nowIso = new Date().toISOString();

  const payload: LogToggleResult = {
    id: logId,
    habit_id: habitId,
    user_id: uid,
    date: targetDate,
    month,
    completed,
    updated_at: nowIso,
  };

  await setDoc(
    doc(db, 'users', uid, 'logs', logId),
    {
      habit_id: habitId,
      user_id: uid,
      date: targetDate,
      month,
      completed,
      updated_at: nowIso,
    },
    { merge: true }
  );

  return payload;
}
