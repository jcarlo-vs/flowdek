import { db } from "@/lib/db";
import { workspaceMembers, workspaces, projectMembers } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

export type WorkspaceRole = "admin" | "freelancer" | "cofounder";

export async function getWorkspaceMembership(workspaceId: string, userId: string) {
  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId),
      ),
    )
    .limit(1);
  return member ?? null;
}

export async function getWorkspaceBySlug(slug: string) {
  const [workspace] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.slug, slug))
    .limit(1);
  return workspace ?? null;
}

export function canManageWorkspace(role: WorkspaceRole): boolean {
  return role === "admin" || role === "cofounder";
}

export function canManageMembers(role: WorkspaceRole): boolean {
  return role === "admin" || role === "cofounder";
}

export function canCreateProject(role: WorkspaceRole): boolean {
  return role === "admin" || role === "cofounder";
}

export function canManageInvoices(role: WorkspaceRole): boolean {
  return role === "admin" || role === "cofounder";
}

/**
 * Check if a user can access a specific project.
 * Admin/cofounder: always allowed (they see all workspace projects).
 * Freelancer: only if they're in the projectMembers table.
 */
export async function canAccessProject(
  workspaceRole: WorkspaceRole,
  projectId: string,
  userId: string,
): Promise<boolean> {
  if (workspaceRole === "admin" || workspaceRole === "cofounder") {
    return true;
  }

  const [membership] = await db
    .select()
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, userId),
      ),
    )
    .limit(1);

  return !!membership;
}

/**
 * Get project IDs a freelancer has been assigned to in a workspace.
 */
export async function getAssignedProjectIds(userId: string): Promise<string[]> {
  const memberships = await db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, userId));

  return memberships.map((m) => m.projectId);
}
