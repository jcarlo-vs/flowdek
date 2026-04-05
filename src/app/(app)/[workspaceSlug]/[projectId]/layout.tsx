import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import {
  getWorkspaceBySlug,
  getWorkspaceMembership,
  canAccessProject,
} from "@/lib/permissions";
import { ProjectTabs } from "./project-tabs";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceSlug: string; projectId: string }>;
}) {
  const { workspaceSlug, projectId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const workspace = await getWorkspaceBySlug(workspaceSlug);
  if (!workspace) redirect("/workspaces");

  const membership = await getWorkspaceMembership(workspace.id, user.id);
  if (!membership) redirect("/workspaces");

  const hasAccess = await canAccessProject(membership.role, projectId, user.id);
  if (!hasAccess) redirect(`/${workspaceSlug}/projects`);

  const basePath = `/${workspaceSlug}/${projectId}`;

  return (
    <div>
      <ProjectTabs basePath={basePath} />
      {children}
    </div>
  );
}
