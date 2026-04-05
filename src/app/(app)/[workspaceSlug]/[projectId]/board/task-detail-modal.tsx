"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { updateTask, deleteTask } from "@/lib/actions/task";
import { Trash2 } from "lucide-react";
import type { TaskData } from "./task-card";

interface Member {
  userId: string;
  fullName: string;
  email: string;
}

interface TaskDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TaskData;
  members: Member[];
  onUpdated: () => void;
}

export function TaskDetailModal({
  open,
  onOpenChange,
  task,
  members,
  onUpdated,
}: TaskDetailModalProps) {
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const form = new FormData(e.currentTarget);
    const result = await updateTask(task.id, {
      title: form.get("title") as string,
      description: (form.get("description") as string) || null,
      priority: form.get("priority") as string,
      assigneeId: (form.get("assigneeId") as string) || null,
      dueDate: (form.get("dueDate") as string) || null,
      estimatedHours: (form.get("estimatedHours") as string) || null,
    });

    setSaving(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    onOpenChange(false);
    onUpdated();
  }

  async function handleDelete() {
    if (!confirm("Delete this task? This cannot be undone.")) return;
    setDeleting(true);
    await deleteTask(task.id);
    setDeleting(false);
    onOpenChange(false);
    onUpdated();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit task</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="edit-title">Title <span className="text-red-500">*</span></Label>
            <Input
              id="edit-title"
              name="title"
              defaultValue={task.title}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-description">Description</Label>
            <textarea
              id="edit-description"
              name="description"
              defaultValue={task.description ?? ""}
              rows={3}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-priority">Priority</Label>
              <select
                id="edit-priority"
                name="priority"
                defaultValue={task.priority ?? "medium"}
                className="flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23888%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-size-[16px] bg-position-[right_8px_center] bg-no-repeat pr-8"
              >
                <option value="low" className="bg-background text-foreground">Low</option>
                <option value="medium" className="bg-background text-foreground">Medium</option>
                <option value="high" className="bg-background text-foreground">High</option>
                <option value="urgent" className="bg-background text-foreground">Urgent</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-assigneeId">Assignee</Label>
              <select
                id="edit-assigneeId"
                name="assigneeId"
                defaultValue={task.assigneeId ?? ""}
                className="flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23888%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-size-[16px] bg-position-[right_8px_center] bg-no-repeat pr-8"
              >
                <option value="" className="bg-background text-foreground">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId} className="bg-background text-foreground">
                    {m.fullName || m.email}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-dueDate">Due date</Label>
              <Input
                id="edit-dueDate"
                name="dueDate"
                type="date"
                defaultValue={task.dueDate ?? ""}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-estimatedHours">Est. hours</Label>
              <Input
                id="edit-estimatedHours"
                name="estimatedHours"
                type="number"
                step="0.5"
                defaultValue={task.estimatedHours ?? ""}
              />
            </div>
          </div>

          <DialogFooter className="justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              {deleting ? "Deleting..." : "Delete"}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
