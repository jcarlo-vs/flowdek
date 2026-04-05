"use server";

import { createClient } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { timeEntries, users, projects } from "@/lib/db/schema";
import { eq, and, desc, isNull, sql } from "drizzle-orm";
import { z } from "zod/v4";
import { getWorkspaceMembership, canManageWorkspace } from "@/lib/permissions";

// ─── Helpers ────────────────────────────────────────────────────────────────

async function requireAuth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return user;
}

export type TimeResult = {
  error?: string;
  success?: boolean;
};

// ─── Queries ────────────────────────────────────────────────────────────────

/**
 * Get the user's currently active timer (clocked in, not clocked out)
 * across ALL projects. Returns null if no active timer.
 */
export async function getActiveTimer(userId: string) {
  const [entry] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.userId, userId),
        isNull(timeEntries.clockOut),
      ),
    )
    .limit(1);

  return entry ?? null;
}

/**
 * Get all time entries for a project, with user info.
 */
export async function getProjectTimeEntries(projectId: string) {
  return db
    .select({
      id: timeEntries.id,
      userId: timeEntries.userId,
      projectId: timeEntries.projectId,
      taskId: timeEntries.taskId,
      clockIn: timeEntries.clockIn,
      clockOut: timeEntries.clockOut,
      durationMin: timeEntries.durationMin,
      note: timeEntries.note,
      createdAt: timeEntries.createdAt,
      userName: users.fullName,
      userEmail: users.email,
    })
    .from(timeEntries)
    .leftJoin(users, eq(timeEntries.userId, users.id))
    .where(eq(timeEntries.projectId, projectId))
    .orderBy(desc(timeEntries.clockIn));
}

/**
 * Get all time entries across all projects in a workspace, with user + project info.
 */
export async function getWorkspaceTimeEntries(workspaceId: string) {
  return db
    .select({
      id: timeEntries.id,
      userId: timeEntries.userId,
      projectId: timeEntries.projectId,
      taskId: timeEntries.taskId,
      clockIn: timeEntries.clockIn,
      clockOut: timeEntries.clockOut,
      durationMin: timeEntries.durationMin,
      note: timeEntries.note,
      createdAt: timeEntries.createdAt,
      userName: users.fullName,
      userEmail: users.email,
      projectName: projects.name,
    })
    .from(timeEntries)
    .leftJoin(users, eq(timeEntries.userId, users.id))
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(eq(projects.workspaceId, workspaceId))
    .orderBy(desc(timeEntries.clockIn));
}

// ─── Actions ────────────────────────────────────────────────────────────────

/**
 * Clock in — start a new timer. Only one active timer per user allowed.
 */
export async function clockIn(
  projectId: string,
  taskId?: string,
  note?: string,
): Promise<TimeResult> {
  const user = await requireAuth();

  // Check for existing active timer
  const active = await getActiveTimer(user.id);
  if (active) {
    return { error: "You already have an active timer. Clock out first." };
  }

  await db.insert(timeEntries).values({
    userId: user.id,
    projectId,
    taskId: taskId ?? null,
    clockIn: new Date(),
    note: note ?? null,
  });

  return { success: true };
}

/**
 * Clock out — stop the active timer and compute duration.
 */
export async function clockOut(
  entryId: string,
): Promise<TimeResult> {
  const user = await requireAuth();

  const [entry] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, entryId),
        eq(timeEntries.userId, user.id),
        isNull(timeEntries.clockOut),
      ),
    )
    .limit(1);

  if (!entry) return { error: "No active timer found" };

  const now = new Date();
  const durationMin = Math.round(
    (now.getTime() - entry.clockIn.getTime()) / 60000,
  );

  await db
    .update(timeEntries)
    .set({
      clockOut: now,
      durationMin,
    })
    .where(eq(timeEntries.id, entryId));

  return { success: true };
}

/**
 * Add a manual time entry (already completed).
 */
const manualEntrySchema = z.object({
  date: z.string().min(1, "Date is required"),
  hours: z.string().min(1, "Hours are required"),
  note: z.string().max(500).optional(),
});

export async function addManualEntry(
  projectId: string,
  data: { date: string; hours: string; note?: string },
): Promise<TimeResult> {
  const parsed = manualEntrySchema.safeParse(data);
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error);
    const firstError = Object.values(flat.fieldErrors)[0]?.[0];
    return { error: firstError ?? "Invalid input" };
  }

  const user = await requireAuth();

  const hours = parseFloat(parsed.data.hours);
  if (isNaN(hours) || hours <= 0) {
    return { error: "Hours must be a positive number" };
  }

  const durationMin = Math.round(hours * 60);
  const clockIn = new Date(`${parsed.data.date}T09:00:00`);
  const clockOut = new Date(clockIn.getTime() + durationMin * 60000);

  await db.insert(timeEntries).values({
    userId: user.id,
    projectId,
    clockIn,
    clockOut,
    durationMin,
    note: parsed.data.note ?? null,
  });

  return { success: true };
}

/**
 * Delete a time entry. Users can delete their own;
 * admins/cofounders can delete any entry in their workspace.
 */
export async function deleteTimeEntry(
  entryId: string,
  workspaceId?: string,
): Promise<TimeResult> {
  const user = await requireAuth();

  const [entry] = await db
    .select()
    .from(timeEntries)
    .where(eq(timeEntries.id, entryId))
    .limit(1);

  if (!entry) return { error: "Time entry not found" };

  // Owner can always delete
  if (entry.userId === user.id) {
    await db.delete(timeEntries).where(eq(timeEntries.id, entryId));
    return { success: true };
  }

  // Admin/cofounder can delete if workspaceId is provided
  if (workspaceId) {
    const membership = await getWorkspaceMembership(workspaceId, user.id);
    if (membership && canManageWorkspace(membership.role)) {
      await db.delete(timeEntries).where(eq(timeEntries.id, entryId));
      return { success: true };
    }
  }

  return { error: "You don't have permission to delete this entry" };
}

/**
 * Update a time entry's note.
 */
export async function updateTimeEntryNote(
  entryId: string,
  note: string,
): Promise<TimeResult> {
  const user = await requireAuth();

  const [entry] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, entryId),
        eq(timeEntries.userId, user.id),
      ),
    )
    .limit(1);

  if (!entry) return { error: "Time entry not found" };

  await db
    .update(timeEntries)
    .set({ note })
    .where(eq(timeEntries.id, entryId));

  return { success: true };
}
