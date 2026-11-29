import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { calculateHabitStreaks } from '../services/streakService';
import { DEFAULT_TIMEZONE, getDaysInMonth, getUserTodayStr } from '../services/timezone';
import { resolveTargetLogDate } from '../services/todayRule';
import { Habit, HabitMonthSummary, MonthViewData } from '../types';
import { listHabits } from './habits';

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
