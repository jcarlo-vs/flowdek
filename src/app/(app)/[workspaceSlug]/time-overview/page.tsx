import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import {
  getWorkspaceBySlug,
  getWorkspaceMembership,
  canManageWorkspace,
} from "@/lib/permissions";
import { getWorkspaceTimeEntries } from "@/lib/actions/time";
import { TimeOverviewClient } from "./time-overview-client";

export default async function TimeOverviewPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const workspace = await getWorkspaceBySlug(workspaceSlug);
  if (!workspace) redirect("/workspaces");

  const membership = await getWorkspaceMembership(workspace.id, user.id);
  if (!membership) redirect("/workspaces");

  // Only admins/cofounders can view the workspace-wide time overview
  if (!canManageWorkspace(membership.role)) {
    redirect(`/${workspaceSlug}`);
  }

  const entries = await getWorkspaceTimeEntries(workspace.id);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Time Overview</h1>
        <p className="text-sm text-muted-foreground">
          Monitor time tracked across all projects and team members
        </p>
      </div>
      <TimeOverviewClient entries={entries} workspaceId={workspace.id} />
    </div>
  );
}
