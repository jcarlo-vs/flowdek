"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Clock, Square, Play, Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  clockIn,
  clockOut,
  addManualEntry,
  deleteTimeEntry,
} from "@/lib/actions/time";
import { useRouter } from "next/navigation";

// ─── Types ──────────────────────────────────────────────────────────────────

interface TimeEntry {
  id: string;
  userId: string;
  projectId: string;
  taskId: string | null;
  clockIn: Date;
  clockOut: Date | null;
  durationMin: number | null;
  note: string | null;
  createdAt: Date;
  userName: string | null;
  userEmail: string | null;
}

interface ActiveTimerData {
  id: string;
  clockIn: Date;
}

interface TimeTrackerProps {
  projectId: string;
  entries: TimeEntry[];
  activeTimer: ActiveTimerData | null;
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

// ─── Component ──────────────────────────────────────────────────────────────

export function TimeTracker({
  projectId,
  entries,
  activeTimer,
}: TimeTrackerProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualError, setManualError] = useState("");
  const [manualSaving, setManualSaving] = useState(false);

  async function handleClockIn() {
    setLoading(true);
    const result = await clockIn(projectId);
    setLoading(false);
    if (result.error) {
      alert(result.error);
      return;
    }
    router.refresh();
  }

  async function handleClockOut() {
    if (!activeTimer) return;
    setLoading(true);
    await clockOut(activeTimer.id);
    setLoading(false);
    router.refresh();
  }

  async function handleDelete(entryId: string) {
    if (!confirm("Delete this time entry?")) return;
    await deleteTimeEntry(entryId);
    router.refresh();
  }

  async function handleManualSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setManualSaving(true);
    setManualError("");

    const form = new FormData(e.currentTarget);
    const result = await addManualEntry(projectId, {
      date: form.get("date") as string,
      hours: form.get("hours") as string,
      note: (form.get("note") as string) || undefined,
    });

    setManualSaving(false);

    if (result.error) {
      setManualError(result.error);
      return;
    }

    setManualOpen(false);
    router.refresh();
  }

  // Group entries by date
  const grouped = entries.reduce<Record<string, TimeEntry[]>>((acc, entry) => {
    const dateKey = formatDate(entry.clockIn);
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(entry);
    return acc;
  }, {});

  return (
    <div>
      {/* Controls */}
      <div className="flex items-center gap-3 mb-6">
        {activeTimer ? (
          <Button
            onClick={handleClockOut}
            disabled={loading}
            variant="destructive"
          >
            <Square className="mr-2 h-4 w-4 fill-current" />
            {loading ? "Stopping..." : "Clock Out"}
          </Button>
        ) : (
          <Button onClick={handleClockIn} disabled={loading}>
            <Play className="mr-2 h-4 w-4 fill-current" />
            {loading ? "Starting..." : "Clock In"}
          </Button>
        )}

        <Button
          variant="outline"
          onClick={() => {
            setManualError("");
            setManualOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          Manual Entry
        </Button>
      </div>

      {/* Active timer indicator */}
      {activeTimer && (
        <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-4 mb-6">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-green-400 animate-pulse" />
            <span className="text-sm font-medium text-green-400">
              Timer running since {formatTime(activeTimer.clockIn)}
            </span>
          </div>
        </div>
      )}

      {/* Time entries log */}
      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <Clock className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
          <h3 className="text-lg font-medium mb-1">No time entries yet</h3>
          <p className="text-sm text-muted-foreground">
            Clock in to start tracking or add a manual entry.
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
                            {formatTime(entry.clockIn)}
                            {entry.clockOut
                              ? ` — ${formatTime(entry.clockOut)}`
                              : " — running"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {entry.note && (
                          <span className="text-xs text-muted-foreground max-w-32 truncate hidden sm:block">
                            {entry.note}
                          </span>
                        )}
                        <span className="text-sm font-mono font-medium shrink-0">
                          {entry.durationMin != null
                            ? formatDuration(entry.durationMin)
                            : "—"}
                        </span>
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

      {/* Manual entry dialog */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add manual time entry</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleManualSubmit} className="space-y-3">
            {manualError && (
              <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {manualError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="manual-date">
                Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="manual-date"
                name="date"
                type="date"
                required
                defaultValue={new Date().toISOString().split("T")[0]}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-hours">
                Hours <span className="text-red-500">*</span>
              </Label>
              <Input
                id="manual-hours"
                name="hours"
                type="number"
                step="0.25"
                min="0.25"
                placeholder="2.5"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-note">Note</Label>
              <Input
                id="manual-note"
                name="note"
                placeholder="What did you work on?"
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={manualSaving}>
                {manualSaving ? "Adding..." : "Add entry"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
