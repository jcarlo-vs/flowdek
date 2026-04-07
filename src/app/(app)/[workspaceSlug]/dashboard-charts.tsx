"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface WeeklyData {
  week: string;
  hours: number;
}

interface StatusData {
  status: string;
  count: number;
}

interface ContributorData {
  name: string;
  hours: number;
}

const PIE_COLORS = [
  "hsl(220, 70%, 55%)",
  "hsl(160, 60%, 45%)",
  "hsl(45, 85%, 55%)",
  "hsl(10, 75%, 55%)",
  "hsl(280, 60%, 55%)",
  "hsl(190, 70%, 45%)",
];

export function WeeklyHoursChart({ data }: { data: WeeklyData[] }) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
        No time data yet
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(0, 0%, 20%)" />
        <XAxis
          dataKey="week"
          tick={{ fontSize: 11, fill: "hsl(0, 0%, 60%)" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "hsl(0, 0%, 60%)" }}
          axisLine={false}
          tickLine={false}
          width={30}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "hsl(0, 0%, 12%)",
            border: "1px solid hsl(0, 0%, 20%)",
            borderRadius: "8px",
            fontSize: 12,
          }}
          formatter={(value) => [`${value}h`, "Hours"]}
        />
        <Bar dataKey="hours" fill="hsl(220, 70%, 55%)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TaskStatusChart({ data }: { data: StatusData[] }) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
        No tasks yet
      </div>
    );
  }

  return (
    <div className="flex items-center gap-6">
      <ResponsiveContainer width={140} height={140}>
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="status"
            cx="50%"
            cy="50%"
            innerRadius={35}
            outerRadius={60}
            paddingAngle={2}
          >
            {data.map((_, index) => (
              <Cell
                key={index}
                fill={PIE_COLORS[index % PIE_COLORS.length]}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: "hsl(0, 0%, 12%)",
              border: "1px solid hsl(0, 0%, 20%)",
              borderRadius: "8px",
              fontSize: 12,
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="space-y-1.5">
        {data.map((item, index) => (
          <div key={item.status} className="flex items-center gap-2 text-sm">
            <div
              className="h-2.5 w-2.5 rounded-full"
              style={{
                backgroundColor: PIE_COLORS[index % PIE_COLORS.length],
              }}
            />
            <span className="text-muted-foreground">{item.status}</span>
            <span className="font-medium">{item.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TopContributorsChart({
  data,
}: {
  data: ContributorData[];
}) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
        No time tracked this month
      </div>
    );
  }

  const maxHours = Math.max(...data.map((d) => d.hours));

  return (
    <div className="space-y-3">
      {data.map((person) => (
        <div key={person.name} className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span>{person.name}</span>
            <span className="font-mono text-muted-foreground">
              {person.hours}h
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary/70 transition-all"
              style={{
                width: `${maxHours > 0 ? (person.hours / maxHours) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
