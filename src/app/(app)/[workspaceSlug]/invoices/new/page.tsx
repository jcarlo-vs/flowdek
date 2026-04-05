import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import {
  getWorkspaceBySlug,
  getWorkspaceMembership,
  canManageInvoices,
} from "@/lib/permissions";
import { getWorkspaceFreelancers } from "@/lib/actions/invoice";
import { getWorkspaceProjects } from "@/lib/actions/workspace";
import { NewInvoiceForm } from "./new-invoice-form";

export default async function NewInvoicePage({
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

  if (!canManageInvoices(membership.role)) {
    redirect(`/${workspaceSlug}`);
  }

  const freelancers = await getWorkspaceFreelancers(workspace.id);
  const projectsList = await getWorkspaceProjects(workspace.id);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Create Invoice</h1>
        <p className="text-sm text-muted-foreground">
          Generate an invoice from tracked time entries
        </p>
      </div>
      <NewInvoiceForm
        workspaceId={workspace.id}
        workspaceSlug={workspaceSlug}
        freelancers={freelancers}
        projects={projectsList}
      />
    </div>
  );
}
