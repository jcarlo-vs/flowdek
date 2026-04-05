"use server";

import { createClient } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { dailyReports, users, timeEntries } from "@/lib/db/schema";
import { eq, and, desc, sql, gte, lt } from "drizzle-orm";
import { z } from "zod/v4";

// ─── Helpers ────────────────────────────────────────────────────────────────

async function requireAuth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return user;
}

export type ReportResult = {
  error?: string;
  success?: boolean;
};

// ─── Queries ────────────────────────────────────────────────────────────────

/**
 * Get all reports for a project with user info.
 */
export async function getProjectReports(projectId: string) {
  return db
    .select({
      id: dailyReports.id,
      userId: dailyReports.userId,
      projectId: dailyReports.projectId,
      reportDate: dailyReports.reportDate,
      content: dailyReports.content,
      hoursWorked: dailyReports.hoursWorked,
      createdAt: dailyReports.createdAt,
      updatedAt: dailyReports.updatedAt,
      userName: users.fullName,
      userEmail: users.email,
    })
    .from(dailyReports)
    .leftJoin(users, eq(dailyReports.userId, users.id))
    .where(eq(dailyReports.projectId, projectId))
    .orderBy(desc(dailyReports.reportDate), desc(dailyReports.createdAt));
}

/**
 * Get today's report for the current user on a project (if exists).
 */
export async function getTodayReport(projectId: string) {
  const user = await requireAuth();
  const today = new Date().toISOString().split("T")[0];

  const [report] = await db
    .select()
    .from(dailyReports)
    .where(
      and(
        eq(dailyReports.projectId, projectId),
        eq(dailyReports.userId, user.id),
        eq(dailyReports.reportDate, today),
      ),
    )
    .limit(1);

  return report ?? null;
}

/**
 * Get total hours tracked today for the user on a project.
 */
export async function getTodayTrackedHours(
  projectId: string,
  userId: string,
): Promise<number> {
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfDay = new Date(startOfDay.getTime() + 86400000);

  const [result] = await db
    .select({
      total: sql<number>`coalesce(sum(${timeEntries.durationMin}), 0)`,
    })
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.projectId, projectId),
        eq(timeEntries.userId, userId),
        gte(timeEntries.clockIn, startOfDay),
        lt(timeEntries.clockIn, endOfDay),
      ),
    );

  return Math.round(((result?.total ?? 0) / 60) * 100) / 100;
}

// ─── Actions ────────────────────────────────────────────────────────────────

const reportSchema = z.object({
  content: z.string().min(1, "Report content is required").max(5000),
  hoursWorked: z.string().optional(),
  reportDate: z.string().optional(),
});

/**
 * Submit or update a daily report (upsert).
 * One report per user per project per day.
 */
export async function submitReport(
  projectId: string,
  data: { content: string; hoursWorked?: string; reportDate?: string },
): Promise<ReportResult> {
  const parsed = reportSchema.safeParse(data);
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error);
    const firstError = Object.values(flat.fieldErrors)[0]?.[0];
    return { error: firstError ?? "Invalid input" };
  }

  const user = await requireAuth();
  const reportDate = parsed.data.reportDate || new Date().toISOString().split("T")[0];
  const hoursWorked = parsed.data.hoursWorked || null;

  // Check if report exists for this user/project/date
  const [existing] = await db
    .select()
    .from(dailyReports)
    .where(
      and(
        eq(dailyReports.projectId, projectId),
        eq(dailyReports.userId, user.id),
        eq(dailyReports.reportDate, reportDate),
      ),
    )
    .limit(1);

  if (existing) {
    // Update existing report
    await db
      .update(dailyReports)
      .set({
        content: parsed.data.content,
        hoursWorked,
        updatedAt: new Date(),
      })
      .where(eq(dailyReports.id, existing.id));
  } else {
    // Insert new report
    await db.insert(dailyReports).values({
      userId: user.id,
      projectId,
      reportDate,
      content: parsed.data.content,
      hoursWorked,
    });
  }

  return { success: true };
}

/**
 * Delete a report. Users can delete their own.
 */
export async function deleteReport(reportId: string): Promise<ReportResult> {
  const user = await requireAuth();

  const [report] = await db
    .select()
    .from(dailyReports)
    .where(
      and(
        eq(dailyReports.id, reportId),
        eq(dailyReports.userId, user.id),
      ),
    )
    .limit(1);

  if (!report) return { error: "Report not found" };

  await db.delete(dailyReports).where(eq(dailyReports.id, reportId));

  return { success: true };
}
