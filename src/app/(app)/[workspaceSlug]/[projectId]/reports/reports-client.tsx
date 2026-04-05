"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, FileText, Pencil, Trash2 } from "lucide-react";
import { submitReport, deleteReport } from "@/lib/actions/report";
import { useRouter } from "next/navigation";

// ─── Types ──────────────────────────────────────────────────────────────────

interface Report {
  id: string;
  userId: string;
  reportDate: string;
  content: string;
  hoursWorked: string | null;
  createdAt: Date;
  updatedAt: Date;
  userName: string | null;
  userEmail: string | null;
}

interface TodayReport {
  id: string;
  content: string;
  hoursWorked: string | null;
}

interface ReportsClientProps {
  projectId: string;
  reports: Report[];
  todayReport: TodayReport | null;
  todayTrackedHours: number;
  currentUserId: string;
  isManager: boolean;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatReportDate(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const selectClasses =
  "flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23888%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-size-[16px] bg-position-[right_8px_center] bg-no-repeat pr-8";

// ─── Component ──────────────────────────────────────────────────────────────

export function ReportsClient({
  projectId,
  reports,
  todayReport,
  todayTrackedHours,
  currentUserId,
  isManager,
}: ReportsClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [memberFilter, setMemberFilter] = useState("all");

  // Unique members for filter
  const members = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of reports) {
      if (!map.has(r.userId)) {
        map.set(r.userId, r.userName ?? r.userEmail ?? "Unknown");
      }
    }
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [reports]);

  // Filter reports
  const filtered = useMemo(() => {
    if (!isManager) {
      return reports.filter((r) => r.userId === currentUserId);
    }
    if (memberFilter !== "all") {
      return reports.filter((r) => r.userId === memberFilter);
    }
    return reports;
  }, [reports, isManager, currentUserId, memberFilter]);

  // Group by date
  const grouped = useMemo(() => {
    const map: Record<string, Report[]> = {};
    for (const r of filtered) {
      if (!map[r.reportDate]) map[r.reportDate] = [];
      map[r.reportDate].push(r);
    }
    return map;
  }, [filtered]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const form = new FormData(e.currentTarget);
    const result = await submitReport(projectId, {
      content: form.get("content") as string,
      hoursWorked: (form.get("hoursWorked") as string) || undefined,
    });

    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }

    setModalOpen(false);
    router.refresh();
  }

  async function handleDelete(reportId: string) {
    if (!confirm("Delete this report?")) return;
    await deleteReport(reportId);
    router.refresh();
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Daily Reports</h1>
          <p className="text-sm text-muted-foreground">
            {todayReport
              ? "You've submitted today's report"
              : "Submit your daily update"}
          </p>
        </div>
        <Button
          onClick={() => {
            setError("");
            setModalOpen(true);
          }}
        >
          {todayReport ? (
            <>
              <Pencil className="mr-2 h-4 w-4" />
              Edit Today's Report
            </>
          ) : (
            <>
              <Plus className="mr-2 h-4 w-4" />
              Submit Report
            </>
          )}
        </Button>
      </div>

      {/* Filter (admin only) */}
      {isManager && members.length > 0 && (
        <div className="mb-6">
          <div className="space-y-1.5 w-48">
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
        </div>
      )}

      {/* Report list */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
          <h3 className="text-lg font-medium mb-1">No reports yet</h3>
          <p className="text-sm text-muted-foreground">
            {isManager
              ? "No team members have submitted reports yet."
              : "Submit your first daily report to get started."}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([date, dayReports]) => (
            <div key={date}>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">
                {formatReportDate(date)}
              </h3>
              <div className="space-y-3">
                {dayReports.map((report) => (
                  <div
                    key={report.id}
                    className="rounded-lg border p-4"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-medium">
                          {(report.userName ?? report.userEmail ?? "?")
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {report.userName ?? report.userEmail}
                          </p>
                          {report.hoursWorked && (
                            <p className="text-xs text-muted-foreground">
                              {report.hoursWorked}h worked
                            </p>
                          )}
                        </div>
                      </div>
                      {report.userId === currentUserId && (
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => {
                              setError("");
                              setModalOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => handleDelete(report.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="text-sm whitespace-pre-wrap leading-relaxed">
                      {report.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Submit/Edit modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {todayReport ? "Edit today's report" : "Submit daily report"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="report-content">
                What did you work on today?{" "}
                <span className="text-red-500">*</span>
              </Label>
              <textarea
                id="report-content"
                name="content"
                required
                defaultValue={todayReport?.content ?? ""}
                rows={6}
                placeholder="- Completed the landing page design&#10;- Fixed login bug&#10;- Started API integration"
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="report-hours">
                Hours worked
                {todayTrackedHours > 0 && (
                  <span className="text-xs text-muted-foreground ml-2">
                    (tracked: {todayTrackedHours}h)
                  </span>
                )}
              </Label>
              <Input
                id="report-hours"
                name="hoursWorked"
                type="number"
                step="0.25"
                min="0"
                placeholder={
                  todayTrackedHours > 0
                    ? String(todayTrackedHours)
                    : "0"
                }
                defaultValue={
                  todayReport?.hoursWorked ?? (todayTrackedHours > 0 ? String(todayTrackedHours) : "")
                }
              />
            </div>

            <DialogFooter>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : todayReport
                    ? "Update report"
                    : "Submit report"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
