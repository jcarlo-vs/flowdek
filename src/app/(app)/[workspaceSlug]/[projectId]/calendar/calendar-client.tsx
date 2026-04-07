"use client";

import { useMemo } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";

interface TaskEvent {
  id: string;
  title: string;
  dueDate: string | null;
  priority: string | null;
  columnName: string;
}

interface TimeEvent {
  id: string;
  clockIn: Date;
  durationMin: number | null;
  note: string | null;
  userName: string | null;
}

interface CalendarClientProps {
  taskEvents: TaskEvent[];
  timeEvents: TimeEvent[];
}

const priorityColors: Record<string, string> = {
  urgent: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#3b82f6",
};

export function CalendarClient({ taskEvents, timeEvents }: CalendarClientProps) {
  const events = useMemo(() => {
    const taskItems = taskEvents.map((t) => ({
      id: `task-${t.id}`,
      title: t.title,
      date: t.dueDate!,
      backgroundColor: priorityColors[t.priority ?? "medium"] ?? "#6b7280",
      borderColor: "transparent",
      textColor: "#fff",
      extendedProps: { type: "task", status: t.columnName },
    }));

    const timeItems = timeEvents.map((t) => {
      const hours = t.durationMin ? Math.round((t.durationMin / 60) * 10) / 10 : 0;
      return {
        id: `time-${t.id}`,
        title: `${t.userName ?? "User"} — ${hours}h${t.note ? `: ${t.note}` : ""}`,
        date: t.clockIn.toISOString().split("T")[0],
        backgroundColor: "hsl(160, 60%, 25%)",
        borderColor: "hsl(160, 60%, 40%)",
        textColor: "hsl(160, 60%, 75%)",
        extendedProps: { type: "time" },
      };
    });

    return [...taskItems, ...timeItems];
  }, [taskEvents, timeEvents]);

  return (
    <div className="calendar-wrapper">
      <FullCalendar
        plugins={[dayGridPlugin, interactionPlugin]}
        initialView="dayGridMonth"
        events={events}
        headerToolbar={{
          left: "prev,next today",
          center: "title",
          right: "dayGridMonth,dayGridWeek",
        }}
        height="auto"
        eventDisplay="block"
        dayMaxEvents={3}
      />

      {/* Legend */}
      <div className="flex flex-wrap gap-4 mt-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#ef4444" }} />
          Urgent
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#f97316" }} />
          High
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#eab308" }} />
          Medium
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#3b82f6" }} />
          Low
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "hsl(160, 60%, 40%)" }} />
          Time Entry
        </div>
      </div>

      <style jsx global>{`
        .calendar-wrapper .fc {
          --fc-border-color: hsl(0, 0%, 20%);
          --fc-page-bg-color: transparent;
          --fc-neutral-bg-color: hsl(0, 0%, 14%);
          --fc-today-bg-color: hsl(220, 70%, 55%, 0.08);
          --fc-event-text-color: #fff;
          font-size: 13px;
        }
        .calendar-wrapper .fc .fc-button {
          background: hsl(0, 0%, 18%);
          border-color: hsl(0, 0%, 25%);
          color: hsl(0, 0%, 85%);
          font-size: 12px;
          padding: 4px 10px;
        }
        .calendar-wrapper .fc .fc-button:hover {
          background: hsl(0, 0%, 25%);
        }
        .calendar-wrapper .fc .fc-button-active {
          background: hsl(220, 70%, 55%) !important;
          border-color: hsl(220, 70%, 55%) !important;
        }
        .calendar-wrapper .fc .fc-toolbar-title {
          font-size: 16px;
          font-weight: 600;
        }
        .calendar-wrapper .fc .fc-col-header-cell {
          padding: 8px 0;
          font-weight: 500;
          font-size: 12px;
          color: hsl(0, 0%, 60%);
        }
        .calendar-wrapper .fc .fc-daygrid-day-number {
          color: hsl(0, 0%, 70%);
          font-size: 12px;
          padding: 4px 8px;
        }
        .calendar-wrapper .fc .fc-event {
          border-radius: 4px;
          padding: 1px 4px;
          font-size: 11px;
          cursor: default;
        }
        .calendar-wrapper .fc .fc-more-link {
          color: hsl(0, 0%, 60%);
          font-size: 11px;
        }
      `}</style>
    </div>
  );
}
