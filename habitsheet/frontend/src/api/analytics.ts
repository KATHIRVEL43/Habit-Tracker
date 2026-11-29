import { calculateHabitStreaks } from '../services/streakService';
import { getIsoWeekdayUTC, parseDateStrUTC } from '../services/timezone';
import {
  AnalyticsSummary,
  HeatmapItem,
  MonthViewData,
  StreakLeaderboardItem,
} from '../types';

/**
 * Computes AnalyticsSummary purely from already-fetched MonthViewData (zero network calls).
 */
export function computeAnalyticsSummary(data: MonthViewData): AnalyticsSummary {
  const { month, server_today, habits, logs } = data;
  const todayDate = parseDateStrUTC(server_today);
  const todayWeekday = todayDate ? getIsoWeekdayUTC(todayDate) : 0;

  let monthCompletions = 0;
  let todayCompleted = 0;
  let todayScheduled = 0;
  let totalGoals = 0;
  let bestStreakDays = 0;
  let bestStreakHabit = 'None';

  for (const h of habits) {
    totalGoals += h.monthly_goal || 0;
    const activeDays = h.active_days?.length ? h.active_days : [0, 1, 2, 3, 4, 5, 6];
    if (activeDays.includes(todayWeekday)) {
      todayScheduled++;
    }

    const habitLogs = logs[h.id] || {};
    const completedSet = new Set<string>();
    for (const [dStr, done] of Object.entries(habitLogs)) {
      if (done) {
        completedSet.add(dStr);
        if (dStr.startsWith(month)) {
          monthCompletions++;
        }
        if (dStr === server_today) {
          todayCompleted++;
        }
      }
    }

    const [curr] = calculateHabitStreaks(activeDays, completedSet, server_today);
    if (curr > bestStreakDays) {
      bestStreakDays = curr;
      bestStreakHabit = h.name;
    }
  }

  return {
    total_habits: habits.length,
    today_scheduled: todayScheduled,
    today_completed: todayCompleted,
    today_completion_pct:
      Math.round((todayCompleted / Math.max(todayScheduled, 1)) * 1000) / 10,
    month_completions: monthCompletions,
    total_goals: totalGoals,
    month_completion_pct:
      Math.round((monthCompletions / Math.max(totalGoals, 1)) * 1000) / 10,
    best_streak_habit: bestStreakHabit,
    best_streak_days: bestStreakDays,
  };
}

/**
 * Computes HeatmapItem[] purely from already-fetched MonthViewData (zero network calls).
 */
export function computeHeatmap(data: MonthViewData): HeatmapItem[] {
  const { habits, logs } = data;
  const habitsCount = habits.length;
  const dateCounts: Record<string, number> = {};

  for (const h of habits) {
    const habitLogs = logs[h.id] || {};
    for (const [dStr, done] of Object.entries(habitLogs)) {
      if (done && /^\d{4}-\d{2}-\d{2}$/.test(dStr)) {
        dateCounts[dStr] = (dateCounts[dStr] || 0) + 1;
      }
    }
  }

  return Object.entries(dateCounts)
    .map(([date, count]) => ({
      date,
      count,
      total_habits: habitsCount,
      level:
        count > 0
          ? Math.min(4, Math.floor((count / Math.max(habitsCount, 1)) * 4))
          : 0,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Computes StreakLeaderboardItem[] purely from already-fetched MonthViewData (zero network calls).
 */
export function computeStreakLeaderboard(
  data: MonthViewData
): StreakLeaderboardItem[] {
  const { server_today, habits, logs } = data;

  return habits
    .map((h) => {
      const habitLogs = logs[h.id] || {};
      const completedSet = new Set<string>();
      for (const [dStr, done] of Object.entries(habitLogs)) {
        if (done) completedSet.add(dStr);
      }

      const [curr, best] = calculateHabitStreaks(
        h.active_days,
        completedSet,
        server_today
      );

      return {
        id: h.id,
        name: h.name,
        emoji: h.emoji,
        color: h.color,
        current_streak: curr,
        best_streak: best,
        total_completed: completedSet.size,
      };
    })
    .sort((a, b) => b.current_streak - a.current_streak);
}
