import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getUserTodayStr, DEFAULT_TIMEZONE } from '../services/timezone';
import { useAuthStore } from '../store/authStore';

export function useToday(serverTodayStr?: string) {
  const queryClient = useQueryClient();
  const timezone = useAuthStore((s) => s.user?.timezone || DEFAULT_TIMEZONE);
  const [todayStr, setTodayStr] = useState<string>(() => {
    return serverTodayStr || getUserTodayStr(timezone);
  });

  useEffect(() => {
    if (serverTodayStr) {
      setTodayStr(serverTodayStr);
    }
  }, [serverTodayStr]);

  useEffect(() => {
    // Schedule check at midnight
    const now = new Date();
    const midnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      1
    );
    const msUntilMidnight = midnight.getTime() - now.getTime();

    const timer = setTimeout(() => {
      const nextDayStr = getUserTodayStr(timezone);
      setTodayStr(nextDayStr);
      // Invalidate month logs query so today's column automatically shifts
      queryClient.invalidateQueries({ queryKey: ['month-logs'] });
    }, msUntilMidnight);

    return () => clearTimeout(timer);
  }, [todayStr, timezone, queryClient]);

  return todayStr;
}
