import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { addMonths, format, parse, subMonths } from 'date-fns';
import toast from 'react-hot-toast';
import { MonthViewData, Habit } from '../types';
import { useAuthStore } from '../store/authStore';
import { computeMonthView, getMonthLogs, subscribeToMonthLogs, toggleLog } from '../api/logs';
import { createHabit, deleteHabit, persistHabitOrder, updateHabit } from '../api/habits';
import { DEFAULT_TIMEZONE, getUserTodayStr } from '../services/timezone';
import {
  buildReorderBatchItems,
  getHabitFrequency,
  mergeReorderedCategory,
  sortHabitsByOrder,
} from '../services/habitOrder';
import { AestheticHeader } from '../components/AestheticHeader';
import { TopAnalyticsCard } from '../components/TopAnalyticsCard';
import { DailyHabitsTable } from '../components/DailyHabitsTable';
import { WeeklyMonthlyTables } from '../components/WeeklyMonthlyTables';
import { HabitModal } from '../components/HabitModal';

export const TrackerPage: React.FC = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const uid = user?.id || '';
  const timezone = user?.timezone || DEFAULT_TIMEZONE;

  const [currentMonth, setCurrentMonth] = useState<string>(() =>
    getUserTodayStr(timezone).slice(0, 7)
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  // Fetch month data (single logs query for the selected month)
  const { data, isLoading, error } = useQuery<MonthViewData>({
    queryKey: ['month-logs', uid, currentMonth],
    queryFn: () => getMonthLogs(uid, currentMonth, timezone),
    enabled: Boolean(uid),
  });

  // Real-time Firestore subscription so mobile <-> laptop changes sync live when online
  useEffect(() => {
    if (!uid) return;
    const unsubscribe = subscribeToMonthLogs(uid, currentMonth, timezone, (freshData) => {
      queryClient.setQueryData<MonthViewData>(
        ['month-logs', uid, currentMonth],
        freshData
      );
    });
    return () => unsubscribe();
  }, [uid, currentMonth, timezone, queryClient]);

  // Prefetch previous & next months on idle for instant month switching
  useEffect(() => {
    if (!uid || !data) return;

    const scheduleIdle = (cb: () => void) => {
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        const id = (window as unknown as { requestIdleCallback: (fn: () => void) => number }).requestIdleCallback(cb);
        return () => (window as unknown as { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(id);
      }
      const timer = setTimeout(cb, 300);
      return () => clearTimeout(timer);
    };

    return scheduleIdle(() => {
      const monthDate = parse(currentMonth, 'yyyy-MM', new Date());
      const prevMonth = format(subMonths(monthDate, 1), 'yyyy-MM');
      const nextMonth = format(addMonths(monthDate, 1), 'yyyy-MM');

      [prevMonth, nextMonth].forEach((m) => {
        queryClient.prefetchQuery({
          queryKey: ['month-logs', uid, m],
          queryFn: () => getMonthLogs(uid, m, timezone),
        });
      });
    });
  }, [uid, currentMonth, timezone, data, queryClient]);

  // Toggle log mutation (Supports daily, weekly, and monthly targets)
  const toggleMutation = useMutation({
    mutationFn: async ({
      habitId,
      dateStr,
      completed,
    }: {
      habitId: string;
      dateStr: string;
      completed: boolean;
    }) => {
      return toggleLog(uid, habitId, completed, dateStr, timezone);
    },
    onMutate: async ({ habitId, dateStr, completed }) => {
      const queryKey = ['month-logs', uid, currentMonth];
      await queryClient.cancelQueries({ queryKey });
      const previousData = queryClient.getQueryData<MonthViewData>(queryKey);

      if (previousData) {
        const nextLogs = {
          ...previousData.logs,
          [habitId]: {
            ...(previousData.logs[habitId] || {}),
            [dateStr]: completed,
          },
        };
        const optimisticView = computeMonthView(
          previousData.month,
          previousData.server_today,
          previousData.habits,
          nextLogs
        );
        queryClient.setQueryData<MonthViewData>(queryKey, optimisticView);
      }
      return { previousData };
    },
    onError: (err: Error, _, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['month-logs', uid, currentMonth], context.previousData);
      }
      toast.error(err.message || 'Could not toggle check.');
    },
  });

  // Reorder habits mutation (single writeBatch for affected category, zero month refetch)
  const reorderMutation = useMutation({
    mutationFn: async (reorderedCategory: Habit[]) => {
      await persistHabitOrder(uid, buildReorderBatchItems(reorderedCategory));
    },
    onMutate: async (reorderedCategory) => {
      const queryKey = ['month-logs', uid, currentMonth];
      await queryClient.cancelQueries({ queryKey });
      const previousData = queryClient.getQueryData<MonthViewData>(queryKey);
      const previousManage = queryClient.getQueryData<Habit[]>(['habits-manage', uid]);

      if (previousData) {
        const nextHabits = mergeReorderedCategory(previousData.habits, reorderedCategory);
        queryClient.setQueriesData<MonthViewData>(
          { queryKey: ['month-logs', uid] },
          (old) => (old ? { ...old, habits: mergeReorderedCategory(old.habits, reorderedCategory) } : old)
        );
        if (previousManage) {
          queryClient.setQueryData<Habit[]>(
            ['habits-manage', uid],
            mergeReorderedCategory(previousManage, reorderedCategory)
          );
        }
        return { previousData, previousManage, nextHabits };
      }
      return { previousData, previousManage };
    },
    onError: (_, __, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['month-logs', uid, currentMonth], context.previousData);
      }
      if (context?.previousManage) {
        queryClient.setQueryData(['habits-manage', uid], context.previousManage);
      }
      toast.error('Failed to save habit order.');
    },
  });

  // Save habit mutation (Create or Update)
  const saveHabitMutation = useMutation({
    mutationFn: async (payload: Partial<Habit>) => {
      if (editingHabit) {
        await updateHabit(uid, editingHabit.id, payload);
      } else {
        await createHabit(uid, payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['month-logs', uid] });
      queryClient.invalidateQueries({ queryKey: ['habits-manage', uid] });
      toast.success(editingHabit ? 'Habit updated!' : 'Habit added!');
      setIsModalOpen(false);
      setEditingHabit(null);
    },
    onError: () => {
      toast.error('Failed to save habit.');
    },
  });

  // Delete habit mutation
  const deleteHabitMutation = useMutation({
    mutationFn: async (habitId: string) => {
      await deleteHabit(uid, habitId, true);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['month-logs', uid] });
      queryClient.invalidateQueries({ queryKey: ['habits-manage', uid] });
      toast.success('Habit removed.');
    },
    onError: () => {
      toast.error('Failed to remove habit.');
    },
  });

  const handleToggle = useCallback(
    (habitId: string, dateStr: string, completed: boolean) => {
      toggleMutation.mutate({ habitId, dateStr, completed });
    },
    [toggleMutation]
  );

  const handleReorderCategory = useCallback(
    (reorderedCategory: Habit[]) => {
      reorderMutation.mutate(reorderedCategory);
    },
    [reorderMutation]
  );

  const handleEditHabit = useCallback((habit: Habit) => {
    setEditingHabit(habit);
    setIsModalOpen(true);
  }, []);

  const handleDeleteHabit = useCallback(
    (habitId: string) => {
      if (confirm('Delete this habit entry?')) {
        deleteHabitMutation.mutate(habitId);
      }
    },
    [deleteHabitMutation]
  );

  const handleOpenNewHabit = useCallback(() => {
    setEditingHabit(null);
    setIsModalOpen(true);
  }, []);

  // Group habits by frequency category, sorted by `order`
  const { dailyHabits, weeklyHabits, monthlyHabits } = useMemo(() => {
    const all = data?.habits || [];
    return {
      dailyHabits: sortHabitsByOrder(all.filter((h) => getHabitFrequency(h) === 'daily')),
      weeklyHabits: sortHabitsByOrder(all.filter((h) => getHabitFrequency(h) === 'weekly')),
      monthlyHabits: sortHabitsByOrder(all.filter((h) => getHabitFrequency(h) === 'monthly')),
    };
  }, [data?.habits]);

  return (
    <div className="min-h-screen bg-[#FAF4F7] flex flex-col select-none text-[#4A3540]">
      {/* Top Header */}
      <AestheticHeader
        currentMonth={currentMonth}
        onMonthChange={setCurrentMonth}
        onOpenNewHabit={handleOpenNewHabit}
        serverToday={data?.server_today || getUserTodayStr(timezone)}
      />

      {/* Main Content Area */}
      <main className="flex-1 pb-16">
        {isLoading ? (
          <div className="max-w-[1780px] mx-auto px-2 sm:px-4 lg:px-6 space-y-5">
            <div className="bg-white border border-[#F1DEE7] rounded-lg shadow-sm p-4 sm:p-5 lg:p-6 flex flex-col md:flex-row items-center gap-6">
              <div className="w-36 h-36 rounded-full border-[14px] border-lavender-400/50 animate-pulse flex-shrink-0" />
              <div className="flex-1 w-full h-44 rounded bg-[#FAF4F7] animate-pulse" />
            </div>
            <div className="bg-white border border-[#F1DEE7] rounded-lg shadow-sm p-4 space-y-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-7 w-full rounded bg-[#FAF4F7] animate-pulse" />
              ))}
            </div>
          </div>
        ) : error || !data ? (
          <div className="max-w-[1780px] mx-auto px-2 sm:px-4 lg:px-6 mt-8">
            <div className="bg-white border border-[#F1DEE7] rounded-md p-8 text-center text-xs text-red-600">
              Failed to load planner data. Please check your Firebase configuration and connection.
            </div>
          </div>
        ) : (
          <>
            {/* Top Row: Donut Chart ("Total Completed") & 0%-80% Area Curve */}
            <TopAnalyticsCard data={data} dailyHabits={dailyHabits} />

            {/* Main Row: Daily Habits Table (1..31, TOTAL, % COMPLETED bars, and Lavender bottom row with peak day) */}
            <DailyHabitsTable
              data={data}
              habits={dailyHabits}
              onToggleDay={handleToggle}
              onEditHabit={handleEditHabit}
              onDeleteHabit={handleDeleteHabit}
              onAddHabit={handleOpenNewHabit}
              onReorderHabits={handleReorderCategory}
            />

            {/* Bottom Row: Weekly Habits (Week 1..5) & Monthly Habits (Done) side-by-side */}
            <WeeklyMonthlyTables
              data={data}
              weeklyHabits={weeklyHabits}
              monthlyHabits={monthlyHabits}
              onToggleWeek={handleToggle}
              onToggleMonthDone={handleToggle}
              onEditHabit={handleEditHabit}
              onDeleteHabit={handleDeleteHabit}
              onReorderWeekly={handleReorderCategory}
              onReorderMonthly={handleReorderCategory}
            />
          </>
        )}
      </main>

      {/* Habit Create / Edit Modal */}
      <HabitModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingHabit(null);
        }}
        initialHabit={editingHabit}
        onSave={async (habitData) => {
          await saveHabitMutation.mutateAsync(habitData);
        }}
      />
    </div>
  );
};
