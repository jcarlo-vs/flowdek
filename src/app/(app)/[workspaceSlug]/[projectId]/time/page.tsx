import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import { getWorkspaceBySlug, getWorkspaceMembership } from "@/lib/permissions";
import { getProject } from "@/lib/actions/project";
import { getActiveTimer, getProjectTimeEntries } from "@/lib/actions/time";
import { TimeTracker } from "./time-tracker";

export default async function TimePage({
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

  const entries = await getProjectTimeEntries(projectId);
  const activeTimer = await getActiveTimer(user.id);

  // Only pass active timer if it belongs to this project
  const projectActiveTimer =
    activeTimer && activeTimer.projectId === projectId
      ? { id: activeTimer.id, clockIn: activeTimer.clockIn }
      : null;

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Time Tracking</h1>
        <p className="text-sm text-muted-foreground">{project.name}</p>
      </div>
      <TimeTracker
        projectId={projectId}
        entries={entries}
        activeTimer={projectActiveTimer}
      />
    </div>
  );
}
