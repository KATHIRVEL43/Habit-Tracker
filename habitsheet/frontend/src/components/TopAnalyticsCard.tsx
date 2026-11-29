import React, { Suspense, lazy, useMemo } from 'react';
import { MonthViewData, Habit } from '../types';
import type { DailyChartDatum } from './TopVelocityChart';

const TopVelocityChart = lazy(() => import('./TopVelocityChart'));

interface TopAnalyticsCardProps {
  data: MonthViewData;
  dailyHabits: Habit[];
}

export const TopAnalyticsCard: React.FC<TopAnalyticsCardProps> = ({ data, dailyHabits }) => {
  const { month, days_in_month, logs } = data;

  const { dailyChartData, overallPercent } = useMemo(() => {
    const days = Array.from({ length: days_in_month }, (_, i) => i + 1);
    const totalPossible = Math.max(dailyHabits.length, 1);

    const chartData: DailyChartDatum[] = days.map((dayNum) => {
      const dateStr = `${month}-${String(dayNum).padStart(2, '0')}`;
      let count = 0;
      dailyHabits.forEach((h) => {
        if (logs[h.id]?.[dateStr]) {
          count++;
        }
      });

      const pct = Math.round((count / totalPossible) * 100);

      return {
        day: dayNum,
        date: dateStr,
        pct,
        count,
        total: dailyHabits.length,
      };
    });

    let totalChecks = 0;
    const totalSlots = dailyHabits.length * days_in_month;
    chartData.forEach((d) => {
      totalChecks += d.count;
    });

    const overall = totalSlots > 0 ? ((totalChecks / totalSlots) * 100).toFixed(2) : '0.00';
    return { dailyChartData: chartData, overallPercent: overall };
  }, [month, days_in_month, logs, dailyHabits]);

  // Circular Donut constants
  const donutR = 48;
  const donutCirc = 2 * Math.PI * donutR;
  const numPct = parseFloat(overallPercent);
  const donutOffset = donutCirc - (Math.min(numPct, 100) / 100) * donutCirc;

  return (
    <div className="w-full max-w-[1780px] mx-auto px-2 sm:px-4 lg:px-6 mb-5 select-none">
      <div className="bg-white border border-[#F1DEE7] rounded-lg shadow-sm p-4 sm:p-5 lg:p-6 flex flex-col md:flex-row items-center gap-4 sm:gap-6 lg:gap-8">
        {/* Left: Circular Donut Chart */}
        <div className="w-full md:w-56 lg:w-72 flex flex-col items-center justify-center py-1 sm:py-2 flex-shrink-0">
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 lg:w-40 lg:h-40 flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
              {/* Lavender Track Ring */}
              <circle
                cx="60"
                cy="60"
                r={donutR}
                fill="transparent"
                stroke="#D7C7E1"
                strokeWidth="14"
              />
              {/* Dark Plum Progress Arc */}
              <circle
                cx="60"
                cy="60"
                r={donutR}
                fill="transparent"
                stroke="#8D2D5B"
                strokeWidth="14"
                strokeDasharray={donutCirc}
                strokeDashoffset={donutOffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl sm:text-2xl lg:text-3xl font-bold font-sans text-plum-900 tracking-tight">
                {overallPercent}%
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium text-plum-600/80 -mt-0.5">
                Total Completed
              </span>
            </div>
          </div>
        </div>

        {/* Right: Area Curve Chart with 0.00% to 80.00% Y-Axis & Pink Dots */}
        <div className="flex-1 w-full h-40 sm:h-48 lg:h-52">
          <Suspense fallback={<div className="w-full h-full rounded bg-[#FAF4F7]/70 animate-pulse" />}>
            <TopVelocityChart dailyChartData={dailyChartData} />
          </Suspense>
        </div>
      </div>
    </div>
  );
};
