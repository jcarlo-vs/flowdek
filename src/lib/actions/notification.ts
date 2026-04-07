"use server";

import { createClient } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

// ─── Helpers ────────────────────────────────────────────────────────────────

async function requireAuth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return user;
}

// ─── Queries ────────────────────────────────────────────────────────────────

/**
 * Get unread notification count for the current user.
 */
export async function getUnreadCount(userId: string): Promise<number> {
  const [result] = await db
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.read, false),
      ),
    );
  return result?.count ?? 0;
}

/**
 * Get notifications for the current user (recent first).
 */
export async function getUserNotifications(userId: string) {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
}

// ─── Actions ────────────────────────────────────────────────────────────────

/**
 * Create a notification for a user.
 */
export async function createNotification(data: {
  userId: string;
  workspaceId: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
}) {
  await db.insert(notifications).values({
    userId: data.userId,
    workspaceId: data.workspaceId,
    type: data.type,
    title: data.title,
    body: data.body ?? null,
    link: data.link ?? null,
  });
}

/**
 * Mark a single notification as read.
 */
export async function markAsRead(notificationId: string) {
  const user = await requireAuth();
  await db
    .update(notifications)
    .set({ read: true })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.userId, user.id),
      ),
    );
}

/**
 * Mark all notifications as read for the current user.
 */
export async function markAllAsRead() {
  const user = await requireAuth();
  await db
    .update(notifications)
    .set({ read: true })
    .where(
      and(
        eq(notifications.userId, user.id),
        eq(notifications.read, false),
      ),
    );
}

// ─── Notification Helpers (called from other actions) ───────────────────────

/**
 * Notify a user that they've been assigned to a task.
 */
export async function notifyTaskAssigned(
  assigneeId: string,
  workspaceId: string,
  taskTitle: string,
  boardLink: string,
) {
  await createNotification({
    userId: assigneeId,
    workspaceId,
    type: "task_assigned",
    title: "New task assigned to you",
    body: taskTitle,
    link: boardLink,
  });
}

/**
 * Notify workspace admins that an invoice status changed.
 */
export async function notifyInvoiceStatusChanged(
  userId: string,
  workspaceId: string,
  invoiceNumber: string,
  status: string,
  link: string,
) {
  await createNotification({
    userId,
    workspaceId,
    type: "invoice_status",
    title: `Invoice ${invoiceNumber} marked as ${status}`,
    link,
  });
}

/**
 * Notify a user they've been invited to a workspace.
 */
export async function notifyInvite(
  userId: string,
  workspaceId: string,
  workspaceName: string,
) {
  await createNotification({
    userId,
    workspaceId,
    type: "invite",
    title: `You've been invited to ${workspaceName}`,
    body: "Click to view the workspace",
  });
}
