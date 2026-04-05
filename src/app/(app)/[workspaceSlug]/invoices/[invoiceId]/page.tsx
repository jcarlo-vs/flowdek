import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import {
  getWorkspaceBySlug,
  getWorkspaceMembership,
  canManageInvoices,
} from "@/lib/permissions";
import { getInvoiceDetail } from "@/lib/actions/invoice";
import { InvoiceDetailClient } from "./invoice-detail-client";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; invoiceId: string }>;
}) {
  const { workspaceSlug, invoiceId } = await params;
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

  const invoice = await getInvoiceDetail(invoiceId);
  if (!invoice) redirect(`/${workspaceSlug}/invoices`);

  return (
    <InvoiceDetailClient
      invoice={invoice}
      workspaceSlug={workspaceSlug}
    />
  );
}
