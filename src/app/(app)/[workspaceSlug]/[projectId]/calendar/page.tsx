import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import { getWorkspaceBySlug, getWorkspaceMembership } from "@/lib/permissions";
import { getProject } from "@/lib/actions/project";
import { getCalendarEvents } from "@/lib/actions/dashboard";
import { CalendarClient } from "./calendar-client";

export default async function CalendarPage({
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

  const { taskEvents, timeEvents } = await getCalendarEvents(projectId);

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Calendar</h1>
        <p className="text-sm text-muted-foreground">{project.name}</p>
      </div>
      <CalendarClient taskEvents={taskEvents} timeEvents={timeEvents} />
    </div>
  );
}
