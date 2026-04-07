import { getWorkspaceBySlug, getWorkspaceMembership, canManageWorkspace } from "@/lib/permissions";
import { getWorkspaceMembers, getWorkspaceProjects } from "@/lib/actions/workspace";
import { getDashboardStats, getWeeklyHours, getTasksByStatus, getTopContributors } from "@/lib/actions/dashboard";
import { createClient } from "@/lib/auth/server";
import { redirect } from "next/navigation";
import { Users, FolderKanban, Clock, Receipt, CheckCircle2, ListTodo } from "lucide-react";
import { WeeklyHoursChart, TaskStatusChart, TopContributorsChart } from "./dashboard-charts";

export default async function WorkspaceDashboardPage({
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

  const isManager = canManageWorkspace(membership.role);

  const [members, projectsList, stats, weeklyHours, tasksByStatus, topContributors] =
    await Promise.all([
      getWorkspaceMembers(workspace.id),
      getWorkspaceProjects(workspace.id),
      getDashboardStats(workspace.id),
      getWeeklyHours(workspace.id),
      getTasksByStatus(workspace.id),
      getTopContributors(workspace.id),
    ]);

  const activeMembers = members.filter((m) => m.inviteStatus === "accepted");

  const statCards = [
    {
      label: "Hours This Month",
      value: `${stats.totalHoursThisMonth}h`,
      icon: Clock,
    },
    {
      label: "Tasks Completed",
      value: `${stats.tasksCompleted}/${stats.totalTasks}`,
      icon: CheckCircle2,
    },
    {
      label: "Projects",
      value: projectsList.length,
      icon: FolderKanban,
    },
    {
      label: "Team Members",
      value: activeMembers.length,
      icon: Users,
    },
    ...(isManager
      ? [
          {
            label: "Pending Invoices",
            value: stats.pendingInvoices,
            icon: Receipt,
            sub: stats.pendingInvoiceAmount > 0
              ? `USD ${stats.pendingInvoiceAmount.toFixed(2)}`
              : undefined,
          },
          {
            label: "Revenue (Paid)",
            value: `$${stats.paidInvoiceAmount.toFixed(0)}`,
            icon: Receipt,
          },
        ]
      : []),
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{workspace.name}</h1>
        <p className="text-sm text-muted-foreground">Workspace dashboard</p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 mb-8">
        {statCards.map((stat) => (
          <div key={stat.label} className="rounded-xl border bg-card p-5">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <stat.icon className="h-4 w-4" />
              <p className="text-xs">{stat.label}</p>
            </div>
            <p className="text-2xl font-bold">{stat.value}</p>
            {"sub" in stat && stat.sub && (
              <p className="text-xs text-muted-foreground mt-0.5">{stat.sub}</p>
            )}
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2 mb-8">
        <div className="rounded-xl border bg-card p-5">
          <h3 className="text-sm font-medium mb-4">Weekly Hours (Last 8 weeks)</h3>
          <WeeklyHoursChart data={weeklyHours} />
        </div>

        <div className="rounded-xl border bg-card p-5">
          <h3 className="text-sm font-medium mb-4">Tasks by Status</h3>
          <TaskStatusChart data={tasksByStatus} />
        </div>
      </div>

      {/* Top contributors */}
      <div className="rounded-xl border bg-card p-5 max-w-lg">
        <h3 className="text-sm font-medium mb-4">Top Contributors (This Month)</h3>
        <TopContributorsChart data={topContributors} />
      </div>
    </div>
  );
}
