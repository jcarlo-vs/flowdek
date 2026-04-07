"use server";

import { db } from "@/lib/db";
import {
  tasks,
  timeEntries,
  invoices,
  projects,
  workspaceMembers,
  users,
  boardColumns,
} from "@/lib/db/schema";
import { eq, and, sql, gte, desc, isNotNull } from "drizzle-orm";

/**
 * Get dashboard stats for a workspace.
 */
export async function getDashboardStats(workspaceId: string) {
  // Get all workspace project IDs
  const workspaceProjects = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.workspaceId, workspaceId));

  const projectIds = workspaceProjects.map((p) => p.id);

  if (projectIds.length === 0) {
    return {
      totalHoursThisMonth: 0,
      tasksCompleted: 0,
      totalTasks: 0,
      pendingInvoices: 0,
      pendingInvoiceAmount: 0,
      paidInvoiceAmount: 0,
    };
  }

  // Total hours this month
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [hoursResult] = await db
    .select({
      total: sql<number>`coalesce(sum(${timeEntries.durationMin}), 0)`,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(
      and(
        eq(projects.workspaceId, workspaceId),
        gte(timeEntries.clockIn, monthStart),
        isNotNull(timeEntries.clockOut),
      ),
    );

  // Tasks completed (in "Done" columns)
  const [tasksCompletedResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(tasks)
    .innerJoin(boardColumns, eq(tasks.columnId, boardColumns.id))
    .innerJoin(projects, eq(tasks.projectId, projects.id))
    .where(
      and(
        eq(projects.workspaceId, workspaceId),
        eq(boardColumns.name, "Done"),
      ),
    );

  // Total tasks
  const [totalTasksResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(tasks)
    .innerJoin(projects, eq(tasks.projectId, projects.id))
    .where(eq(projects.workspaceId, workspaceId));

  // Pending invoices (draft + sent)
  const [pendingResult] = await db
    .select({
      count: sql<number>`count(*)`,
      total: sql<number>`coalesce(sum(cast(${invoices.total} as numeric)), 0)`,
    })
    .from(invoices)
    .where(
      and(
        eq(invoices.workspaceId, workspaceId),
        sql`${invoices.status} IN ('draft', 'sent', 'overdue')`,
      ),
    );

  // Paid invoices total
  const [paidResult] = await db
    .select({
      total: sql<number>`coalesce(sum(cast(${invoices.total} as numeric)), 0)`,
    })
    .from(invoices)
    .where(
      and(
        eq(invoices.workspaceId, workspaceId),
        eq(invoices.status, "paid"),
      ),
    );

  return {
    totalHoursThisMonth: Math.round((hoursResult?.total ?? 0) / 60 * 10) / 10,
    tasksCompleted: tasksCompletedResult?.count ?? 0,
    totalTasks: totalTasksResult?.count ?? 0,
    pendingInvoices: pendingResult?.count ?? 0,
    pendingInvoiceAmount: Math.round((pendingResult?.total ?? 0) * 100) / 100,
    paidInvoiceAmount: Math.round((paidResult?.total ?? 0) * 100) / 100,
  };
}

/**
 * Get weekly hours for the last 8 weeks (for trend chart).
 */
export async function getWeeklyHours(workspaceId: string) {
  const eightWeeksAgo = new Date();
  eightWeeksAgo.setDate(eightWeeksAgo.getDate() - 56);
  eightWeeksAgo.setHours(0, 0, 0, 0);

  const rows = await db
    .select({
      week: sql<string>`to_char(date_trunc('week', ${timeEntries.clockIn}), 'Mon DD')`,
      totalMin: sql<number>`coalesce(sum(${timeEntries.durationMin}), 0)`,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(
      and(
        eq(projects.workspaceId, workspaceId),
        gte(timeEntries.clockIn, eightWeeksAgo),
        isNotNull(timeEntries.clockOut),
      ),
    )
    .groupBy(sql`date_trunc('week', ${timeEntries.clockIn})`)
    .orderBy(sql`date_trunc('week', ${timeEntries.clockIn})`);

  return rows.map((r) => ({
    week: r.week,
    hours: Math.round((r.totalMin / 60) * 10) / 10,
  }));
}

/**
 * Get task counts by column (for status distribution).
 */
export async function getTasksByStatus(workspaceId: string) {
  const rows = await db
    .select({
      columnName: boardColumns.name,
      count: sql<number>`count(*)`,
    })
    .from(tasks)
    .innerJoin(boardColumns, eq(tasks.columnId, boardColumns.id))
    .innerJoin(projects, eq(tasks.projectId, projects.id))
    .where(eq(projects.workspaceId, workspaceId))
    .groupBy(boardColumns.name, boardColumns.position)
    .orderBy(boardColumns.position);

  return rows.map((r) => ({
    status: r.columnName,
    count: r.count,
  }));
}

/**
 * Get top contributors by hours this month.
 */
export async function getTopContributors(workspaceId: string) {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const rows = await db
    .select({
      userId: users.id,
      name: users.fullName,
      email: users.email,
      totalMin: sql<number>`coalesce(sum(${timeEntries.durationMin}), 0)`,
    })
    .from(timeEntries)
    .innerJoin(users, eq(timeEntries.userId, users.id))
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(
      and(
        eq(projects.workspaceId, workspaceId),
        gte(timeEntries.clockIn, monthStart),
        isNotNull(timeEntries.clockOut),
      ),
    )
    .groupBy(users.id, users.fullName, users.email)
    .orderBy(desc(sql`sum(${timeEntries.durationMin})`))
    .limit(5);

  return rows.map((r) => ({
    name: r.name ?? r.email ?? "Unknown",
    hours: Math.round((r.totalMin / 60) * 10) / 10,
  }));
}

/**
 * Get task due dates and time entries for calendar view.
 */
export async function getCalendarEvents(projectId: string) {
  // Tasks with due dates
  const taskEvents = await db
    .select({
      id: tasks.id,
      title: tasks.title,
      dueDate: tasks.dueDate,
      priority: tasks.priority,
      columnName: boardColumns.name,
    })
    .from(tasks)
    .innerJoin(boardColumns, eq(tasks.columnId, boardColumns.id))
    .where(
      and(
        eq(tasks.projectId, projectId),
        isNotNull(tasks.dueDate),
      ),
    );

  // Time entries
  const timeEvents = await db
    .select({
      id: timeEntries.id,
      clockIn: timeEntries.clockIn,
      durationMin: timeEntries.durationMin,
      note: timeEntries.note,
      userName: users.fullName,
    })
    .from(timeEntries)
    .leftJoin(users, eq(timeEntries.userId, users.id))
    .where(
      and(
        eq(timeEntries.projectId, projectId),
        isNotNull(timeEntries.clockOut),
      ),
    );

  return { taskEvents, timeEvents };
}
