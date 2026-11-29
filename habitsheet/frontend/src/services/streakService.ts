import {
  addDaysUTC,
  formatDateUTC,
  getIsoWeekdayUTC,
  parseDateStrUTC,
} from './timezone';

/**
 * Port of backend/app/services/streak_service.py `calculate_habit_streaks`.
 * Computes [currentStreak, bestStreak].
 * activeDays: array of weekday integers (0=Monday .. 6=Sunday).
 * Scheduled off days (not in activeDays) do not break the streak.
 */
export function calculateHabitStreaks(
  activeDays: number[],
  completedDates: Set<string> | Iterable<string>,
  todayStr: string,
  habitCreatedDateStr?: string | null
): [number, number] {
  const effectiveActiveDays =
    activeDays && activeDays.length > 0 ? activeDays : [0, 1, 2, 3, 4, 5, 6];
  const activeDaysSet = new Set<number>(effectiveActiveDays);
  const completedSet =
    completedDates instanceof Set ? completedDates : new Set<string>(completedDates);

  const today = parseDateStrUTC(todayStr);
  if (!today) {
    return [0, 0];
  }

  const habitCreatedDate = habitCreatedDateStr
    ? parseDateStrUTC(habitCreatedDateStr)
    : null;

  const todayActive = activeDaysSet.has(getIsoWeekdayUTC(today));
  const todayDone = completedSet.has(todayStr);

  // 1. Current streak calculation
  let currentStreak = 0;
  let checkDate: Date;

  if (todayActive && todayDone) {
    currentStreak += 1;
    checkDate = addDaysUTC(today, -1);
  } else {
    // Today is either not completed yet or a scheduled rest day; streak continues from yesterday
    checkDate = addDaysUTC(today, -1);
  }

  // Walk back up to 365 days
  for (let i = 0; i < 365; i++) {
    if (habitCreatedDate && checkDate.getTime() < habitCreatedDate.getTime()) {
      break;
    }

    if (activeDaysSet.has(getIsoWeekdayUTC(checkDate))) {
      const dStr = formatDateUTC(checkDate);
      if (completedSet.has(dStr)) {
        currentStreak += 1;
      } else {
        // Missed an active day -> streak breaks
        break;
      }
    }
    checkDate = addDaysUTC(checkDate, -1);
  }

  // 2. Best streak calculation
  const validCompletedDates: Date[] = [];
  for (const dStr of completedSet) {
    const d = parseDateStrUTC(dStr);
    if (d && activeDaysSet.has(getIsoWeekdayUTC(d))) {
      validCompletedDates.push(d);
    }
  }

  validCompletedDates.sort((a, b) => a.getTime() - b.getTime());

  let bestStreak = 0;
  if (validCompletedDates.length > 0) {
    let curr = 0;
    let prevDate: Date | null = null;

    for (const d of validCompletedDates) {
      if (prevDate === null) {
        curr = 1;
      } else {
        let gapDate = addDaysUTC(prevDate, 1);
        let activeDaysInGap = 0;
        while (gapDate.getTime() < d.getTime()) {
          if (activeDaysSet.has(getIsoWeekdayUTC(gapDate))) {
            activeDaysInGap += 1;
          }
          gapDate = addDaysUTC(gapDate, 1);
        }

        if (activeDaysInGap === 0) {
          curr += 1;
        } else {
          curr = 1;
        }
      }
      prevDate = d;
      if (curr > bestStreak) {
        bestStreak = curr;
      }
    }
  }

  bestStreak = Math.max(bestStreak, currentStreak);
  return [currentStreak, bestStreak];
}
