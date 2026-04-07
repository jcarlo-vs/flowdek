"use server";

import { createClient } from "@/lib/auth/server";
import { db } from "@/lib/db";
import {
  invoices,
  invoiceLineItems,
  timeEntries,
  users,
  workspaces,
  workspaceMembers,
  projects,
} from "@/lib/db/schema";
import { eq, and, desc, gte, lte, sql, isNotNull } from "drizzle-orm";
import { z } from "zod/v4";
import {
  getWorkspaceMembership,
  canManageInvoices,
} from "@/lib/permissions";
import { notifyInvoiceStatusChanged } from "@/lib/actions/notification";

// ─── Helpers ────────────────────────────────────────────────────────────────

async function requireAuth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return user;
}

export type InvoiceResult = {
  error?: string;
  success?: boolean;
  invoiceId?: string;
};

/**
 * Generate a unique invoice number: FD-{SLUG}-{YYYYMM}-{SEQ}
 */
async function generateInvoiceNumber(workspaceId: string): Promise<string> {
  const [workspace] = await db
    .select({ slug: workspaces.slug })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1);

  const prefix = (workspace?.slug ?? "ws").toUpperCase().slice(0, 6);
  const now = new Date();
  const month = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;

  // Count invoices in the same month for this workspace
  const monthPrefix = `FD-${prefix}-${month}-`;
  const [count] = await db
    .select({ count: sql<number>`count(*)` })
    .from(invoices)
    .where(
      and(
        eq(invoices.workspaceId, workspaceId),
        sql`${invoices.invoiceNumber} LIKE ${monthPrefix + '%'}`,
      ),
    );

  const seq = String((count?.count ?? 0) + 1).padStart(3, "0");
  return `${monthPrefix}${seq}`;
}

// ─── Queries ────────────────────────────────────────────────────────────────

export async function getWorkspaceInvoices(workspaceId: string) {
  return db
    .select({
      id: invoices.id,
      invoiceNumber: invoices.invoiceNumber,
      status: invoices.status,
      currency: invoices.currency,
      total: invoices.total,
      periodStart: invoices.periodStart,
      periodEnd: invoices.periodEnd,
      dueDate: invoices.dueDate,
      createdAt: invoices.createdAt,
      freelancerId: invoices.freelancerId,
      freelancerName: users.fullName,
      freelancerEmail: users.email,
      projectId: invoices.projectId,
      projectName: projects.name,
    })
    .from(invoices)
    .leftJoin(users, eq(invoices.freelancerId, users.id))
    .leftJoin(projects, eq(invoices.projectId, projects.id))
    .where(eq(invoices.workspaceId, workspaceId))
    .orderBy(desc(invoices.createdAt));
}

export async function getInvoiceDetail(invoiceId: string) {
  const [invoice] = await db
    .select({
      id: invoices.id,
      workspaceId: invoices.workspaceId,
      projectId: invoices.projectId,
      freelancerId: invoices.freelancerId,
      invoiceNumber: invoices.invoiceNumber,
      status: invoices.status,
      currency: invoices.currency,
      subtotal: invoices.subtotal,
      taxRate: invoices.taxRate,
      taxAmount: invoices.taxAmount,
      total: invoices.total,
      periodStart: invoices.periodStart,
      periodEnd: invoices.periodEnd,
      dueDate: invoices.dueDate,
      notes: invoices.notes,
      paidAt: invoices.paidAt,
      createdAt: invoices.createdAt,
      freelancerName: users.fullName,
      freelancerEmail: users.email,
      projectName: projects.name,
    })
    .from(invoices)
    .leftJoin(users, eq(invoices.freelancerId, users.id))
    .leftJoin(projects, eq(invoices.projectId, projects.id))
    .where(eq(invoices.id, invoiceId))
    .limit(1);

  if (!invoice) return null;

  const lineItemsList = await db
    .select()
    .from(invoiceLineItems)
    .where(eq(invoiceLineItems.invoiceId, invoiceId))
    .orderBy(invoiceLineItems.createdAt);

  return { ...invoice, lineItems: lineItemsList };
}

/**
 * Get time entries for a freelancer in a date range (for auto-populating invoice).
 */
export async function getTimeEntriesForInvoice(
  workspaceId: string,
  freelancerId: string,
  periodStart: string,
  periodEnd: string,
  projectId?: string,
) {
  const conditions = [
    eq(timeEntries.userId, freelancerId),
    isNotNull(timeEntries.clockOut),
    gte(timeEntries.clockIn, new Date(`${periodStart}T00:00:00`)),
    lte(timeEntries.clockIn, new Date(`${periodEnd}T23:59:59`)),
  ];

  // Filter by project if specified, otherwise get all workspace projects
  const entries = await db
    .select({
      id: timeEntries.id,
      clockIn: timeEntries.clockIn,
      clockOut: timeEntries.clockOut,
      durationMin: timeEntries.durationMin,
      note: timeEntries.note,
      projectId: timeEntries.projectId,
      projectName: projects.name,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(
      projectId
        ? and(...conditions, eq(timeEntries.projectId, projectId))
        : and(...conditions, eq(projects.workspaceId, workspaceId)),
    )
    .orderBy(timeEntries.clockIn);

  return entries;
}

/**
 * Get freelancers in a workspace (for invoice creation dropdown).
 */
export async function getWorkspaceFreelancers(workspaceId: string) {
  return db
    .select({
      userId: users.id,
      fullName: users.fullName,
      email: users.email,
      hourlyRate: workspaceMembers.hourlyRate,
      currency: workspaceMembers.currency,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(workspaceMembers.userId, users.id))
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.inviteStatus, "accepted"),
        eq(workspaceMembers.role, "freelancer"),
      ),
    );
}

// ─── Actions ────────────────────────────────────────────────────────────────

const createInvoiceSchema = z.object({
  freelancerId: z.string().uuid("Select a freelancer"),
  projectId: z.string().uuid().optional(),
  periodStart: z.string().min(1, "Start date is required"),
  periodEnd: z.string().min(1, "End date is required"),
  dueDate: z.string().optional(),
  notes: z.string().max(1000).optional(),
  taxRate: z.string().optional(),
});

export async function createInvoice(
  workspaceId: string,
  data: {
    freelancerId: string;
    projectId?: string;
    periodStart: string;
    periodEnd: string;
    dueDate?: string;
    notes?: string;
    taxRate?: string;
    lineItems: { description: string; hours: number; rate: number }[];
  },
): Promise<InvoiceResult> {
  const parsed = createInvoiceSchema.safeParse(data);
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error);
    const firstError = Object.values(flat.fieldErrors)[0]?.[0];
    return { error: firstError ?? "Invalid input" };
  }

  const user = await requireAuth();
  const membership = await getWorkspaceMembership(workspaceId, user.id);
  if (!membership || !canManageInvoices(membership.role)) {
    return { error: "You don't have permission to create invoices" };
  }

  if (!data.lineItems || data.lineItems.length === 0) {
    return { error: "At least one line item is required" };
  }

  const invoiceNumber = await generateInvoiceNumber(workspaceId);

  const subtotal = data.lineItems.reduce(
    (sum, item) => sum + item.hours * item.rate,
    0,
  );
  const taxRate = parseFloat(data.taxRate ?? "0") || 0;
  const taxAmount = subtotal * (taxRate / 100);
  const total = subtotal + taxAmount;

  const [invoice] = await db
    .insert(invoices)
    .values({
      workspaceId,
      projectId: data.projectId ?? null,
      freelancerId: data.freelancerId,
      invoiceNumber,
      status: "draft",
      currency: "USD",
      subtotal: subtotal.toFixed(2),
      taxRate: taxRate.toFixed(2),
      taxAmount: taxAmount.toFixed(2),
      total: total.toFixed(2),
      periodStart: data.periodStart,
      periodEnd: data.periodEnd,
      dueDate: data.dueDate || null,
      notes: data.notes ?? null,
    })
    .returning();

  // Insert line items
  await db.insert(invoiceLineItems).values(
    data.lineItems.map((item) => ({
      invoiceId: invoice.id,
      description: item.description,
      hours: item.hours.toFixed(2),
      rate: item.rate.toFixed(2),
      amount: (item.hours * item.rate).toFixed(2),
    })),
  );

  return { success: true, invoiceId: invoice.id };
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: "draft" | "sent" | "paid" | "overdue" | "cancelled",
): Promise<InvoiceResult> {
  const user = await requireAuth();

  const [invoice] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);

  if (!invoice) return { error: "Invoice not found" };

  const membership = await getWorkspaceMembership(invoice.workspaceId, user.id);
  if (!membership || !canManageInvoices(membership.role)) {
    return { error: "You don't have permission to update invoices" };
  }

  const updateData: Record<string, unknown> = {
    status,
    updatedAt: new Date(),
  };

  if (status === "paid") {
    updateData.paidAt = new Date();
  }

  await db.update(invoices).set(updateData).where(eq(invoices.id, invoiceId));

  // Notify the freelancer about status change
  if (invoice.freelancerId) {
    notifyInvoiceStatusChanged(
      invoice.freelancerId,
      invoice.workspaceId,
      invoice.invoiceNumber,
      status,
      "",
    ).catch(() => {});
  }

  return { success: true };
}

export async function deleteInvoice(invoiceId: string): Promise<InvoiceResult> {
  const user = await requireAuth();

  const [invoice] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);

  if (!invoice) return { error: "Invoice not found" };

  const membership = await getWorkspaceMembership(invoice.workspaceId, user.id);
  if (!membership || !canManageInvoices(membership.role)) {
    return { error: "You don't have permission to delete invoices" };
  }

  if (invoice.status === "paid") {
    return { error: "Cannot delete a paid invoice" };
  }

  await db.delete(invoices).where(eq(invoices.id, invoiceId));
  return { success: true };
}
