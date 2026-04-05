"use client";

import { CalendarDays } from "lucide-react";

export interface TaskData {
  id: string;
  title: string;
  description: string | null;
  priority: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneeEmail: string | null;
  dueDate: string | null;
  estimatedHours: string | null;
  position: number;
  columnId: string;
}

const priorityColors: Record<string, string> = {
  urgent: "bg-red-500/15 text-red-400 border-red-500/30",
  high: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  medium: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  low: "bg-blue-500/15 text-blue-400 border-blue-500/30",
};

interface TaskCardProps {
  task: TaskData;
  onClick: () => void;
  isDragging?: boolean;
}

export function TaskCard({ task, onClick, isDragging }: TaskCardProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick();
      }}
      className={`w-full text-left rounded-lg border p-3 transition-all select-none ${
        isDragging
          ? "bg-card shadow-lg shadow-black/20 border-primary/50 scale-[1.02] rotate-1"
          : "bg-card shadow-sm hover:border-primary/30 cursor-pointer"
      }`}
    >
      <p className="text-sm font-medium leading-snug">{task.title}</p>

      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
        {task.priority && (
          <span
            className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium capitalize ${priorityColors[task.priority] ?? ""}`}
          >
            {task.priority}
          </span>
        )}
        {task.dueDate && (
          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
            <CalendarDays className="h-3 w-3" />
            {new Date(task.dueDate + "T00:00:00").toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </span>
        )}
      </div>

      {task.assigneeName && (
        <div className="flex items-center gap-1.5 mt-2">
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-medium">
            {task.assigneeName.charAt(0).toUpperCase()}
          </div>
          <span className="text-xs text-muted-foreground truncate">
            {task.assigneeName}
          </span>
        </div>
      )}
    </div>
  );
}
