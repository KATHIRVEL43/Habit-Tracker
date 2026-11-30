import React, { useMemo } from 'react';
import { DndContext, DragEndEvent, closestCenter } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { Habit, HabitMonthSummary, MonthViewData } from '../types';
import { Check, Flame, Calendar } from 'lucide-react';
import { getDay } from 'date-fns';
import { triggerDragHaptic, useHabitDndSensors } from '../hooks/useHabitDndSensors';
import {
  getHabitFrequency,
  reorderHabitList,
  sortHabitsByCategoryAndOrder,
} from '../services/habitOrder';

interface MobileTodayViewProps {
  data: MonthViewData;
  onToggleLog: (habitId: string, completed: boolean) => void;
  onReorderHabits?: (reordered: Habit[]) => void;
}

function getIsoWeekday(jsDay: number): number {
  return jsDay === 0 ? 6 : jsDay - 1;
}

interface SortableMobileCardProps {
  habit: Habit;
  isDone: boolean;
  summary?: HabitMonthSummary;
  onToggleLog: (habitId: string, completed: boolean) => void;
}

const SortableMobileCard = React.memo<SortableMobileCardProps>(
  ({ habit, isDone, summary, onToggleLog }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: habit.id });

    const cardStyle: React.CSSProperties = {
      transform: CSS.Translate.toString(transform),
      transition,
      touchAction: isDragging ? 'none' : 'pan-y',
    };

    return (
      <div
        ref={setNodeRef}
        style={cardStyle}
        {...attributes}
        {...listeners}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => onToggleLog(habit.id, !isDone)}
        className={`habit-drag-handle p-3.5 rounded-lg border transition flex items-center justify-between cursor-pointer active:scale-98 ${
          isDragging
            ? 'relative z-30 bg-[#FDF7FA] border-plum-300 shadow-[0_8px_20px_-4px_rgba(141,45,91,0.22)]'
            : isDone
            ? 'bg-[#E6F4EA]/50 border-[#81C995]'
            : 'bg-white border-[#DADCE0] hover:border-[#0F9D58]'
        }`}
      >
        <div className="flex items-center space-x-3">
          <span className="text-2xl">{habit.emoji}</span>
          <div>
            <h4 className="font-medium text-xs text-[#202124]">{habit.name}</h4>
            <div className="flex items-center space-x-2 text-[10px] text-[#5F6368] mt-0.5">
              <span>Goal: {habit.monthly_goal}d</span>
              {summary?.current_streak ? (
                <span className="flex items-center text-[#B06000] font-semibold">
                  <Flame className="w-3 h-3 text-[#F2994A] mr-0.5" />
                  {summary.current_streak}d streak
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div
          className={`w-6 h-6 rounded flex items-center justify-center transition border ${
            isDone
              ? 'bg-[#0F9D58] border-[#0B7A43]'
              : 'border-[#DADCE0] bg-white'
          }`}
        >
          {isDone && <Check className="w-4 h-4 text-white stroke-[3]" />}
        </div>
      </div>
    );
  }
);

SortableMobileCard.displayName = 'SortableMobileCard';

export const MobileTodayView: React.FC<MobileTodayViewProps> = ({
  data,
  onToggleLog,
  onReorderHabits,
}) => {
  const sensors = useHabitDndSensors();
  const { server_today, habits, logs, summaries } = data;
  const todayDateObj = new Date(`${server_today}T00:00:00`);
  const todayIsoDay = getIsoWeekday(getDay(todayDateObj));

  const scheduledToday = useMemo(
    () =>
      sortHabitsByCategoryAndOrder(
        habits.filter((h) => h.active_days.includes(todayIsoDay))
      ),
    [habits, todayIsoDay]
  );
  const scheduledIds = useMemo(
    () => scheduledToday.map((h) => h.id),
    [scheduledToday]
  );
  const completedCount = scheduledToday.filter((h) => logs[h.id]?.[server_today]).length;

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !onReorderHabits) return;

    const activeHabit = scheduledToday.find((h) => h.id === String(active.id));
    const overHabit = scheduledToday.find((h) => h.id === String(over.id));
    if (!activeHabit || !overHabit) return;

    const freq = getHabitFrequency(activeHabit);
    if (freq !== getHabitFrequency(overHabit)) return;

    const categoryHabits = sortHabitsByCategoryAndOrder(
      habits.filter((h) => getHabitFrequency(h) === freq)
    );
    const reordered = reorderHabitList(categoryHabits, activeHabit.id, overHabit.id);
    if (reordered !== categoryHabits) {
      onReorderHabits(reordered);
    }
  };

  return (
    <div className="p-4 space-y-4 md:hidden">
      <div className="bg-white rounded-lg border border-[#DADCE0] p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-1.5 text-xs text-[#5F6368]">
            <Calendar className="w-3.5 h-3.5 text-[#0F9D58]" />
            <span className="font-semibold text-[#202124]">Today: {server_today}</span>
          </div>
          <span className="text-xs font-mono font-bold text-[#0F9D58]">
            {completedCount} / {scheduledToday.length} Done
          </span>
        </div>
        <div className="w-full bg-[#E8EAED] h-2 rounded-full overflow-hidden">
          <div
            className="bg-[#0F9D58] h-full rounded-full transition-all duration-300"
            style={{
              width: `${scheduledToday.length > 0 ? (completedCount / scheduledToday.length) * 100 : 0}%`,
            }}
          />
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
        onDragStart={triggerDragHaptic}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={scheduledIds} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {scheduledToday.map((habit) => (
              <SortableMobileCard
                key={habit.id}
                habit={habit}
                isDone={Boolean(logs[habit.id]?.[server_today])}
                summary={summaries[habit.id]}
                onToggleLog={onToggleLog}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
};
