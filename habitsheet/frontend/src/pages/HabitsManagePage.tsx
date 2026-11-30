import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DndContext, DragEndEvent, closestCenter } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  createHabit,
  deleteHabit,
  listHabits,
  persistHabitOrder,
  subscribeToHabits,
  updateHabit,
} from '../api/habits';
import { useAuthStore } from '../store/authStore';
import { Habit, MonthViewData } from '../types';
import { HabitModal } from '../components/HabitModal';
import { triggerDragHaptic, useHabitDndSensors } from '../hooks/useHabitDndSensors';
import {
  buildReorderBatchItems,
  getHabitFrequency,
  mergeReorderedCategory,
  reorderHabitList,
  sortHabitsByCategoryAndOrder,
} from '../services/habitOrder';

const WEEKDAY_NAMES = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

interface SortableManageRowProps {
  habit: Habit;
  onEdit: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}

const SortableManageRow = React.memo<SortableManageRowProps>(
  ({ habit, onEdit, onDelete }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: habit.id });

    const rowStyle: React.CSSProperties = {
      transform: CSS.Translate.toString(transform),
      transition,
    };

    const handleStyle: React.CSSProperties = {
      touchAction: isDragging ? 'none' : 'pan-y',
    };

    return (
      <tr
        ref={setNodeRef}
        style={rowStyle}
        className={
          isDragging
            ? 'relative z-30 bg-[#FDF7FA] shadow-[0_8px_20px_-4px_rgba(141,45,91,0.22)]'
            : 'hover:bg-[#F8F9FA]'
        }
      >
        <td
          {...attributes}
          {...listeners}
          style={handleStyle}
          onContextMenu={(e) => e.preventDefault()}
          className={`habit-drag-handle px-4 py-3 font-medium text-[#202124] flex items-center space-x-2 ${
            isDragging ? 'cursor-grabbing' : ''
          }`}
        >
          <span className="text-xl">{habit.emoji}</span>
          <span>{habit.name}</span>
        </td>
        <td className="px-4 py-3 text-center font-mono font-semibold text-[#0F9D58]">
          {habit.monthly_goal} days
        </td>
        <td className="px-4 py-3">
          <div className="flex space-x-1">
            {WEEKDAY_NAMES.map((name, idx) => {
              const active = habit.active_days.includes(idx);
              return (
                <span
                  key={idx}
                  className={`w-5 h-5 rounded-xs flex items-center justify-center text-[10px] font-bold ${
                    active
                      ? 'bg-[#0F9D58] text-white'
                      : 'bg-[#F1F3F4] text-[#BDC1C6]'
                  }`}
                >
                  {name}
                </span>
              );
            })}
          </div>
        </td>
        <td className="px-4 py-3 text-center">
          <div
            className="w-4 h-4 rounded-full mx-auto"
            style={{ backgroundColor: habit.color }}
          />
        </td>
        <td className="px-4 py-3 text-right">
          <div className="flex items-center justify-end space-x-2">
            <button
              onClick={() => onEdit(habit)}
              className="p-1 hover:bg-[#F1F3F4] text-[#5F6368] hover:text-[#0F9D58] rounded transition"
              title="Edit"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => onDelete(habit)}
              className="p-1 hover:bg-[#FCE8E6] text-[#5F6368] hover:text-[#D93025] rounded transition"
              title="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>
    );
  }
);

SortableManageRow.displayName = 'SortableManageRow';

export const HabitsManagePage: React.FC = () => {
  const queryClient = useQueryClient();
  const sensors = useHabitDndSensors();
  const uid = useAuthStore((s) => s.user?.id || '');
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: rawHabits = [], isLoading } = useQuery<Habit[]>({
    queryKey: ['habits-manage', uid],
    queryFn: () => listHabits(uid, false),
    enabled: Boolean(uid),
  });

  useEffect(() => {
    if (!uid) return;
    const unsubscribe = subscribeToHabits(uid, (freshHabits) => {
      queryClient.setQueryData<Habit[]>(['habits-manage', uid], freshHabits);
    });
    return () => unsubscribe();
  }, [uid, queryClient]);

  const habits = useMemo(
    () => sortHabitsByCategoryAndOrder(rawHabits),
    [rawHabits]
  );
  const habitIds = useMemo(() => habits.map((h) => h.id), [habits]);

  const reorderMutation = useMutation({
    mutationFn: async (reorderedCategory: Habit[]) => {
      await persistHabitOrder(uid, buildReorderBatchItems(reorderedCategory));
    },
    onMutate: async (reorderedCategory) => {
      await queryClient.cancelQueries({ queryKey: ['habits-manage', uid] });
      const previousHabits = queryClient.getQueryData<Habit[]>(['habits-manage', uid]);
      const previousMonths = queryClient.getQueriesData<MonthViewData>({
        queryKey: ['month-logs', uid],
      });

      if (previousHabits) {
        queryClient.setQueryData<Habit[]>(
          ['habits-manage', uid],
          sortHabitsByCategoryAndOrder(
            mergeReorderedCategory(previousHabits, reorderedCategory)
          )
        );
      }

      queryClient.setQueriesData<MonthViewData>(
        { queryKey: ['month-logs', uid] },
        (old) =>
          old
            ? { ...old, habits: mergeReorderedCategory(old.habits, reorderedCategory) }
            : old
      );

      return { previousHabits, previousMonths };
    },
    onError: (_, __, context) => {
      if (context?.previousHabits) {
        queryClient.setQueryData(['habits-manage', uid], context.previousHabits);
      }
      if (context?.previousMonths) {
        context.previousMonths.forEach(([key, val]) => {
          queryClient.setQueryData(key, val);
        });
      }
      toast.error('Failed to save habit order.');
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: Partial<Habit>) => {
      if (editingHabit) {
        await updateHabit(uid, editingHabit.id, payload);
      } else {
        await createHabit(uid, payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits-manage', uid] });
      queryClient.invalidateQueries({ queryKey: ['month-logs', uid] });
      toast.success(editingHabit ? 'Habit updated!' : 'Habit created!');
      setIsModalOpen(false);
      setEditingHabit(null);
    },
    onError: () => {
      toast.error('Failed to save habit.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (habitId: string) => {
      await deleteHabit(uid, habitId, true);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits-manage', uid] });
      queryClient.invalidateQueries({ queryKey: ['month-logs', uid] });
      toast.success('Habit deleted.');
    },
    onError: () => {
      toast.error('Failed to delete habit.');
    },
  });

  const handleOpenAdd = () => {
    setEditingHabit(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (habit: Habit) => {
    setEditingHabit(habit);
    setIsModalOpen(true);
  };

  const handleDelete = (habit: Habit) => {
    if (confirm(`Are you sure you want to delete "${habit.name}"?`)) {
      deleteMutation.mutate(habit.id);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeHabit = habits.find((h) => h.id === String(active.id));
    const overHabit = habits.find((h) => h.id === String(over.id));
    if (!activeHabit || !overHabit) return;

    const activeFreq = getHabitFrequency(activeHabit);
    if (activeFreq !== getHabitFrequency(overHabit)) {
      return;
    }

    const categoryHabits = habits.filter((h) => getHabitFrequency(h) === activeFreq);
    const reordered = reorderHabitList(categoryHabits, activeHabit.id, overHabit.id);
    if (reordered !== categoryHabits) {
      reorderMutation.mutate(reordered);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-4 pb-20 select-none">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#202124]">Manage Habit Rows</h2>
          <p className="text-xs text-[#5F6368]">Configure targets, active schedule days, and colors</p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-[#0F9D58] hover:bg-[#0B7A43] text-white text-xs font-medium rounded shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>New Habit</span>
        </button>
      </div>

      {/* Habits Table */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
        onDragStart={triggerDragHaptic}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={habitIds} strategy={verticalListSortingStrategy}>
          <div className="bg-white rounded border border-[#DADCE0] shadow-2xs overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8F9FA] text-[#5F6368] font-medium border-b border-[#DADCE0]">
                <tr>
                  <th className="px-4 py-2 font-semibold">NAME & EMOJI</th>
                  <th className="px-4 py-2 font-semibold text-center">MONTHLY GOAL</th>
                  <th className="px-4 py-2 font-semibold">ACTIVE SCHEDULE</th>
                  <th className="px-4 py-2 font-semibold text-center">COLOR</th>
                  <th className="px-4 py-2 font-semibold text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAED]">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-[#5F6368]">
                      Loading habits...
                    </td>
                  </tr>
                ) : habits.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-[#5F6368]">
                      No active habits found. Click "+ New Habit" to create your first row.
                    </td>
                  </tr>
                ) : (
                  habits.map((habit) => (
                    <SortableManageRow
                      key={habit.id}
                      habit={habit}
                      onEdit={handleOpenEdit}
                      onDelete={handleDelete}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SortableContext>
      </DndContext>

      <HabitModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingHabit(null);
        }}
        initialHabit={editingHabit}
        onSave={async (data) => {
          await saveMutation.mutateAsync(data);
        }}
      />
    </div>
  );
};
