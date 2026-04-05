import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import { getWorkspaceBySlug, getWorkspaceMembership } from "@/lib/permissions";
import { getBoardData, getProjectMembers } from "@/lib/actions/task";
import { getProject } from "@/lib/actions/project";
import { KanbanBoard } from "./kanban-board";

export default async function BoardPage({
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

  const { columns, tasks } = await getBoardData(projectId);
  const members = await getProjectMembers(projectId);

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">{project.name}</h1>
        <p className="text-sm text-muted-foreground">Board</p>
      </div>
      <KanbanBoard
        initialColumns={columns}
        initialTasks={tasks}
        projectId={projectId}
        members={members}
      />
    </div>
  );
}
