import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export interface DailyChartDatum {
  day: number;
  date: string;
  pct: number;
  count: number;
  total: number;
}

interface TopVelocityChartProps {
  dailyChartData: DailyChartDatum[];
}

const TopVelocityChart: React.FC<TopVelocityChartProps> = ({ dailyChartData }) => {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={dailyChartData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
        <defs>
          <linearGradient id="pinkGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#FDE6EF" stopOpacity={0.9} />
            <stop offset="95%" stopColor="#FFF5F9" stopOpacity={0.25} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2E1EB" />
        <XAxis
          dataKey="day"
          tick={{ fontSize: 9, fill: '#8D2D5B' }}
          interval="preserveStartEnd"
          tickLine={false}
          axisLine={{ stroke: '#F2E1EB' }}
        />
        <YAxis
          domain={[0, 80]}
          ticks={[0, 20, 40, 60, 80]}
          tickFormatter={(val) => `${val.toFixed(2)}%`}
          tick={{ fontSize: 8, fill: '#8D2D5B' }}
          tickLine={false}
          axisLine={false}
          width={45}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (active && payload && payload.length) {
              const item = payload[0].payload;
              return (
                <div className="bg-white border border-[#F1DEE7] shadow-md p-2 rounded text-[11px]">
                  <p className="font-bold text-plum-900">Day {item.day}</p>
                  <p className="text-[#EE78A7] font-semibold">{item.pct}% Completed</p>
                  <p className="text-gray-500 text-[10px]">
                    {item.count} of {item.total} habits checked
                  </p>
                </div>
              );
            }
            return null;
          }}
        />
        <Area
          type="monotone"
          dataKey="pct"
          stroke="#EE78A7"
          strokeWidth={2}
          fill="url(#pinkGradient)"
          dot={{ stroke: '#EE78A7', fill: '#EE78A7', r: 2.5 }}
          activeDot={{ stroke: '#8D2D5B', strokeWidth: 2, fill: '#EE78A7', r: 4.5 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
};

export default TopVelocityChart;
