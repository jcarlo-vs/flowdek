import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import {
  getWorkspaceBySlug,
  getWorkspaceMembership,
  canManageWorkspace,
} from "@/lib/permissions";
import { getProject } from "@/lib/actions/project";
import {
  getProjectReports,
  getTodayReport,
  getTodayTrackedHours,
} from "@/lib/actions/report";
import { ReportsClient } from "./reports-client";

export default async function ReportsPage({
  params,
}: {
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

  const project = await getProject(projectId);
  if (!project) redirect(`/${workspaceSlug}/projects`);

  const reports = await getProjectReports(projectId);
  const todayReport = await getTodayReport(projectId);
  const todayTrackedHours = await getTodayTrackedHours(projectId, user.id);
  const isManager = canManageWorkspace(membership.role);

  return (
    <ReportsClient
      projectId={projectId}
      reports={reports}
      todayReport={
        todayReport
          ? {
              id: todayReport.id,
              content: todayReport.content,
              hoursWorked: todayReport.hoursWorked,
            }
          : null
      }
      todayTrackedHours={todayTrackedHours}
      currentUserId={user.id}
      isManager={isManager}
    />
  );
}
