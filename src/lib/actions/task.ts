"use server";

import { createClient } from "@/lib/auth/server";
import { db } from "@/lib/db";
import {
  tasks,
  boardColumns,
  projects,
  users,
  projectMembers,
  workspaceMembers,
} from "@/lib/db/schema";
import { eq, and, asc, sql } from "drizzle-orm";
import { z } from "zod/v4";
import { notifyTaskAssigned } from "@/lib/actions/notification";

// ─── Helpers ────────────────────────────────────────────────────────────────

async function requireAuth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return user;
}

export type TaskResult = {
  error?: string;
  success?: boolean;
};

// ─── Schemas ────────────────────────────────────────────────────────────────

const createTaskSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().max(2000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  assigneeId: z.string().uuid().optional(),
  dueDate: z.string().optional(),
  estimatedHours: z.string().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(1, "Title is required").max(200).optional(),
  description: z.string().max(2000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  estimatedHours: z.string().nullable().optional(),
});

// ─── Queries ────────────────────────────────────────────────────────────────

export async function getBoardData(projectId: string) {
  const columns = await db
    .select()
    .from(boardColumns)
    .where(eq(boardColumns.projectId, projectId))
    .orderBy(asc(boardColumns.position));

  const allTasks = await db
    .select({
      id: tasks.id,
      projectId: tasks.projectId,
      columnId: tasks.columnId,
      title: tasks.title,
      description: tasks.description,
      priority: tasks.priority,
      position: tasks.position,
      assigneeId: tasks.assigneeId,
      createdBy: tasks.createdBy,
      dueDate: tasks.dueDate,
      estimatedHours: tasks.estimatedHours,
      createdAt: tasks.createdAt,
      updatedAt: tasks.updatedAt,
      assigneeName: users.fullName,
      assigneeEmail: users.email,
    })
    .from(tasks)
    .leftJoin(users, eq(tasks.assigneeId, users.id))
    .where(eq(tasks.projectId, projectId))
    .orderBy(asc(tasks.position));

  return { columns, tasks: allTasks };
}

export async function getProjectMembers(projectId: string) {
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);

  if (!project) return [];

  // Get explicit project members (freelancers assigned to this project)
  const explicitMembers = await db
    .select({
      userId: users.id,
      fullName: users.fullName,
      email: users.email,
    })
    .from(projectMembers)
    .innerJoin(users, eq(projectMembers.userId, users.id))
    .where(eq(projectMembers.projectId, projectId));

  // Get workspace admins/cofounders (they have implicit access to all projects)
  const adminMembers = await db
    .select({
      userId: users.id,
      fullName: users.fullName,
      email: users.email,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(workspaceMembers.userId, users.id))
    .where(
      and(
        eq(workspaceMembers.workspaceId, project.workspaceId),
        eq(workspaceMembers.inviteStatus, "accepted"),
        sql`${workspaceMembers.role} IN ('admin', 'cofounder')`,
      ),
    );

  // Deduplicate by userId
  const seen = new Set<string>();
  const allMembers: typeof explicitMembers = [];
  for (const m of [...adminMembers, ...explicitMembers]) {
    if (!seen.has(m.userId)) {
      seen.add(m.userId);
      allMembers.push(m);
    }
  }

  return allMembers;
}

// ─── Task Actions ───────────────────────────────────────────────────────────

export async function createTask(
  projectId: string,
  columnId: string,
  data: {
    title: string;
    description?: string;
    priority?: string;
    assigneeId?: string;
    dueDate?: string;
    estimatedHours?: string;
  },
): Promise<TaskResult & { taskId?: string }> {
  const parsed = createTaskSchema.safeParse(data);
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error);
    const firstError = Object.values(flat.fieldErrors)[0]?.[0];
    return { error: firstError ?? "Invalid input" };
  }

  const user = await requireAuth();

  // Get max position in this column
  const [maxPos] = await db
    .select({ max: sql<number>`coalesce(max(${tasks.position}), -1)` })
    .from(tasks)
    .where(eq(tasks.columnId, columnId));

  const [task] = await db
    .insert(tasks)
    .values({
      projectId,
      columnId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      priority: parsed.data.priority as "low" | "medium" | "high" | "urgent" | undefined,
      position: (maxPos?.max ?? -1) + 1,
      assigneeId: parsed.data.assigneeId ?? null,
      createdBy: user.id,
      dueDate: parsed.data.dueDate || null,
      estimatedHours: parsed.data.estimatedHours || null,
    })
    .returning();

  // Notify assignee (if not self-assigning)
  if (parsed.data.assigneeId && parsed.data.assigneeId !== user.id) {
    const [project] = await db
      .select({ workspaceId: projects.workspaceId })
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);

    if (project) {
      notifyTaskAssigned(
        parsed.data.assigneeId,
        project.workspaceId,
        parsed.data.title,
        "",
      ).catch(() => {});
    }
  }

  return { success: true, taskId: task.id };
}

export async function updateTask(
  taskId: string,
  data: {
    title?: string;
    description?: string | null;
    priority?: string;
    assigneeId?: string | null;
    dueDate?: string | null;
    estimatedHours?: string | null;
  },
): Promise<TaskResult> {
  const user = await requireAuth();

  const [task] = await db
    .select()
    .from(tasks)
    .where(eq(tasks.id, taskId))
    .limit(1);

  if (!task) return { error: "Task not found" };

  const updateData: Record<string, unknown> = { updatedAt: new Date() };

  if (data.title !== undefined) updateData.title = data.title;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.priority !== undefined) updateData.priority = data.priority;
  if (data.assigneeId !== undefined) updateData.assigneeId = data.assigneeId;
  if (data.dueDate !== undefined) updateData.dueDate = data.dueDate;
  if (data.estimatedHours !== undefined) updateData.estimatedHours = data.estimatedHours;

  await db.update(tasks).set(updateData).where(eq(tasks.id, taskId));

  return { success: true };
}

export async function deleteTask(taskId: string): Promise<TaskResult> {
  const user = await requireAuth();

  const [task] = await db
    .select()
    .from(tasks)
    .where(eq(tasks.id, taskId))
    .limit(1);

  if (!task) return { error: "Task not found" };

  await db.delete(tasks).where(eq(tasks.id, taskId));

  return { success: true };
}

/**
 * Move a task to a target column at a specific position.
 * Uses a simple "overwrite all positions" approach that stays in sync
 * with the optimistic client state, avoiding gap-closing arithmetic
 * that can desync with rapid drag operations.
 */
export async function moveTask(
  taskId: string,
  targetColumnId: string,
  newPosition: number,
): Promise<TaskResult> {
  await requireAuth();

  const [task] = await db
    .select()
    .from(tasks)
    .where(eq(tasks.id, taskId))
    .limit(1);

  if (!task) return { error: "Task not found" };

  // Move the task to the target column first
  await db
    .update(tasks)
    .set({
      columnId: targetColumnId,
      position: newPosition,
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, taskId));

  // Re-normalize positions for the target column
  const targetTasks = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(eq(tasks.columnId, targetColumnId))
    .orderBy(asc(tasks.position), asc(tasks.updatedAt));

  for (let i = 0; i < targetTasks.length; i++) {
    await db
      .update(tasks)
      .set({ position: i })
      .where(eq(tasks.id, targetTasks[i].id));
  }

  // If cross-column move, also re-normalize the source column
  if (task.columnId !== targetColumnId) {
    const sourceTasks = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.columnId, task.columnId))
      .orderBy(asc(tasks.position), asc(tasks.updatedAt));

    for (let i = 0; i < sourceTasks.length; i++) {
      await db
        .update(tasks)
        .set({ position: i })
        .where(eq(tasks.id, sourceTasks[i].id));
    }
  }

  return { success: true };
}
