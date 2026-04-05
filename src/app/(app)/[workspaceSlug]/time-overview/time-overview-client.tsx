"use client";

import { useState, useMemo } from "react";
import { Clock, Trash2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { deleteTimeEntry } from "@/lib/actions/time";
import { useRouter } from "next/navigation";

// ─── Types ──────────────────────────────────────────────────────────────────

interface TimeEntry {
  id: string;
  userId: string;
  projectId: string;
  clockIn: Date;
  clockOut: Date | null;
  durationMin: number | null;
  note: string | null;
  userName: string | null;
  userEmail: string | null;
  projectName: string;
}

interface TimeOverviewClientProps {
  entries: TimeEntry[];
  workspaceId: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function toDateString(date: Date): string {
  return date.toISOString().split("T")[0];
}

type RangePreset = "today" | "week" | "month" | "year" | "custom";

function getPresetRange(preset: RangePreset): { from: Date; to: Date } {
  const now = new Date();
  const today = startOfDay(now);

  switch (preset) {
    case "today":
      return { from: today, to: endOfDay(now) };
    case "week": {
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - today.getDay()); // Sunday
      return { from: weekStart, to: endOfDay(now) };
    }
    case "month": {
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: monthStart, to: endOfDay(now) };
    }
    case "year": {
      const yearStart = new Date(today.getFullYear(), 0, 1);
      return { from: yearStart, to: endOfDay(now) };
    }
    case "custom":
      return { from: today, to: endOfDay(now) };
  }
}

const selectClasses =
  "flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23888%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-size-[16px] bg-position-[right_8px_center] bg-no-repeat pr-8";

// ─── Component ──────────────────────────────────────────────────────────────

export function TimeOverviewClient({ entries, workspaceId }: TimeOverviewClientProps) {
  const router = useRouter();
  const [memberFilter, setMemberFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");
  const [rangePreset, setRangePreset] = useState<RangePreset>("month");
  const [customFrom, setCustomFrom] = useState(toDateString(new Date()));
  const [customTo, setCustomTo] = useState(toDateString(new Date()));

  // Unique members and projects for filter dropdowns
  const members = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of entries) {
      if (e.userId && !map.has(e.userId)) {
        map.set(e.userId, e.userName ?? e.userEmail ?? "Unknown");
      }
    }
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [entries]);

  const projectList = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of entries) {
      if (!map.has(e.projectId)) {
        map.set(e.projectId, e.projectName);
      }
    }
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [entries]);

  // Date range
  const dateRange = useMemo(() => {
    if (rangePreset === "custom") {
      return {
        from: startOfDay(new Date(customFrom + "T00:00:00")),
        to: endOfDay(new Date(customTo + "T00:00:00")),
      };
    }
    return getPresetRange(rangePreset);
  }, [rangePreset, customFrom, customTo]);

  // Filter
  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (memberFilter !== "all" && e.userId !== memberFilter) return false;
      if (projectFilter !== "all" && e.projectId !== projectFilter)
        return false;
      const clockInTime = e.clockIn.getTime();
      if (clockInTime < dateRange.from.getTime()) return false;
      if (clockInTime > dateRange.to.getTime()) return false;
      return true;
    });
  }, [entries, memberFilter, projectFilter, dateRange]);

  // Group by date
  const grouped = useMemo(() => {
    const map: Record<string, TimeEntry[]> = {};
    for (const entry of filtered) {
      const dateKey = formatDate(entry.clockIn);
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(entry);
    }
    return map;
  }, [filtered]);

  // Per-member summary
  const memberSummary = useMemo(() => {
    const map = new Map<
      string,
      { name: string; totalMin: number; entries: number }
    >();
    for (const e of filtered) {
      const existing = map.get(e.userId) ?? {
        name: e.userName ?? e.userEmail ?? "Unknown",
        totalMin: 0,
        entries: 0,
      };
      existing.totalMin += e.durationMin ?? 0;
      existing.entries += 1;
      map.set(e.userId, existing);
    }
    return Array.from(map, ([id, data]) => ({ id, ...data })).sort(
      (a, b) => b.totalMin - a.totalMin,
    );
  }, [filtered]);

  // Per-project summary
  const projectSummary = useMemo(() => {
    const map = new Map<
      string,
      { name: string; totalMin: number; entries: number }
    >();
    for (const e of filtered) {
      const existing = map.get(e.projectId) ?? {
        name: e.projectName,
        totalMin: 0,
        entries: 0,
      };
      existing.totalMin += e.durationMin ?? 0;
      existing.entries += 1;
      map.set(e.projectId, existing);
    }
    return Array.from(map, ([id, data]) => ({ id, ...data })).sort(
      (a, b) => b.totalMin - a.totalMin,
    );
  }, [filtered]);

  async function handleDelete(entryId: string) {
    if (!confirm("Delete this time entry?")) return;
    await deleteTimeEntry(entryId, workspaceId);
    router.refresh();
  }

  // Summary stats
  const totalMinutes = filtered.reduce(
    (sum, e) => sum + (e.durationMin ?? 0),
    0,
  );
  const activeCount = filtered.filter((e) => !e.clockOut).length;

  return (
    <div>
      {/* Date range presets */}
      <div className="flex flex-wrap gap-2 mb-4">
        {(
          [
            ["today", "Today"],
            ["week", "This Week"],
            ["month", "This Month"],
            ["year", "This Year"],
            ["custom", "Custom Range"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={rangePreset === key ? "default" : "outline"}
            size="sm"
            onClick={() => setRangePreset(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {/* Custom date inputs */}
      {rangePreset === "custom" && (
        <div className="flex gap-3 mb-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">From</Label>
            <Input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">To</Label>
            <Input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="w-40"
            />
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 mb-6">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Member</Label>
          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className={selectClasses}
          >
            <option value="all" className="bg-background text-foreground">
              All members
            </option>
            {members.map((m) => (
              <option
                key={m.id}
                value={m.id}
                className="bg-background text-foreground"
              >
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Project</Label>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className={selectClasses}
          >
            <option value="all" className="bg-background text-foreground">
              All projects
            </option>
            {projectList.map((p) => (
              <option
                key={p.id}
                value={p.id}
                className="bg-background text-foreground"
              >
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <div className="rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Total tracked</p>
          <p className="text-2xl font-bold">{formatDuration(totalMinutes)}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Entries</p>
          <p className="text-2xl font-bold">{filtered.length}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Team members</p>
          <p className="text-2xl font-bold">{memberSummary.length}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Currently active</p>
          <p className="text-2xl font-bold">
            {activeCount > 0 ? (
              <span className="text-green-400">{activeCount}</span>
            ) : (
              "0"
            )}
          </p>
        </div>
      </div>

      {/* Per-member breakdown */}
      {memberSummary.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-medium text-muted-foreground mb-3">
            Hours per member
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {memberSummary.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-lg border px-4 py-3"
              >
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-medium">
                    {m.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{m.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.entries} {m.entries === 1 ? "entry" : "entries"}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-mono font-medium">
                  {formatDuration(m.totalMin)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-project breakdown */}
      {projectSummary.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-medium text-muted-foreground mb-3">
            Hours per project
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {projectSummary.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.entries} {p.entries === 1 ? "entry" : "entries"}
                  </p>
                </div>
                <span className="text-sm font-mono font-medium">
                  {formatDuration(p.totalMin)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Entries */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <Clock className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
          <h3 className="text-lg font-medium mb-1">No time entries</h3>
          <p className="text-sm text-muted-foreground">
            {entries.length > 0
              ? "No entries match the current filters."
              : "No one has tracked time yet."}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([date, dayEntries]) => {
            const totalMin = dayEntries.reduce(
              (sum, e) => sum + (e.durationMin ?? 0),
              0,
            );
            return (
              <div key={date}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-muted-foreground">
                    {date}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    Total: {formatDuration(totalMin)}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {dayEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between rounded-lg border px-4 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-medium shrink-0">
                          {(entry.userName ?? entry.userEmail ?? "?")
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {entry.userName ?? entry.userEmail}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {entry.projectName} · {formatTime(entry.clockIn)}
                            {entry.clockOut
                              ? ` — ${formatTime(entry.clockOut)}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {entry.note && (
                          <span className="text-xs text-muted-foreground max-w-32 truncate hidden sm:block">
                            {entry.note}
                          </span>
                        )}
                        {entry.clockOut ? (
                          <span className="text-sm font-mono font-medium shrink-0">
                            {entry.durationMin != null
                              ? formatDuration(entry.durationMin)
                              : "—"}
                          </span>
                        ) : (
                          <span className="text-xs text-green-400 font-medium shrink-0 flex items-center gap-1">
                            <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
                            Active
                          </span>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => handleDelete(entry.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
