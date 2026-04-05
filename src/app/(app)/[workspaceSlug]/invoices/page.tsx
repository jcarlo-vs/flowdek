import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/auth/server";
import {
  getWorkspaceBySlug,
  getWorkspaceMembership,
  canManageInvoices,
} from "@/lib/permissions";
import { getWorkspaceInvoices } from "@/lib/actions/invoice";
import { InvoiceListClient } from "./invoice-list-client";

export default async function InvoicesPage({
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

  const invoicesList = await getWorkspaceInvoices(workspace.id);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Invoices</h1>
          <p className="text-sm text-muted-foreground">
            Manage invoices for your freelancers
          </p>
        </div>
        <Button nativeButton={false} render={<Link href={`/${workspaceSlug}/invoices/new`} />}>
          <Plus className="mr-2 h-4 w-4" />
          New Invoice
        </Button>
      </div>

      {invoicesList.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <Receipt className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
          <h3 className="text-lg font-medium mb-1">No invoices yet</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Create your first invoice from tracked time entries.
          </p>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/${workspaceSlug}/invoices/new`} />}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create Invoice
          </Button>
        </div>
      ) : (
        <InvoiceListClient
          invoices={invoicesList}
          workspaceSlug={workspaceSlug}
        />
      )}
    </div>
  );
}
