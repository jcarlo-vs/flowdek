"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Send,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Printer,
  Trash2,
} from "lucide-react";
import { updateInvoiceStatus, deleteInvoice } from "@/lib/actions/invoice";

interface LineItem {
  id: string;
  description: string;
  hours: string | null;
  rate: string | null;
  amount: string;
}

interface InvoiceDetail {
  id: string;
  workspaceId: string;
  invoiceNumber: string;
  status: string;
  currency: string | null;
  subtotal: string | null;
  taxRate: string | null;
  taxAmount: string | null;
  total: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  dueDate: string | null;
  notes: string | null;
  paidAt: Date | null;
  createdAt: Date;
  freelancerName: string | null;
  freelancerEmail: string | null;
  projectName: string | null;
  lineItems: LineItem[];
}

const statusColors: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  sent: "bg-blue-500/15 text-blue-400",
  paid: "bg-green-500/15 text-green-400",
  overdue: "bg-red-500/15 text-red-400",
  cancelled: "bg-muted text-muted-foreground",
};

const statusActions: Record<
  string,
  { label: string; next: string; icon: typeof Send; variant?: "default" | "destructive" | "outline" }[]
> = {
  draft: [
    { label: "Mark as Sent", next: "sent", icon: Send },
    { label: "Cancel", next: "cancelled", icon: XCircle, variant: "outline" },
  ],
  sent: [
    { label: "Mark as Paid", next: "paid", icon: CheckCircle2 },
    { label: "Mark as Overdue", next: "overdue", icon: AlertCircle, variant: "outline" },
    { label: "Cancel", next: "cancelled", icon: XCircle, variant: "outline" },
  ],
  overdue: [
    { label: "Mark as Paid", next: "paid", icon: CheckCircle2 },
    { label: "Cancel", next: "cancelled", icon: XCircle, variant: "outline" },
  ],
  paid: [],
  cancelled: [
    { label: "Reopen as Draft", next: "draft", icon: Send, variant: "outline" },
  ],
};

export function InvoiceDetailClient({
  invoice,
  workspaceSlug,
}: {
  invoice: InvoiceDetail;
  workspaceSlug: string;
}) {
  const router = useRouter();
  const [updating, setUpdating] = useState(false);

  async function handleStatusChange(status: string) {
    setUpdating(true);
    await updateInvoiceStatus(
      invoice.id,
      status as "draft" | "sent" | "paid" | "overdue" | "cancelled",
    );
    setUpdating(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!confirm("Delete this invoice? This cannot be undone.")) return;
    setUpdating(true);
    const result = await deleteInvoice(invoice.id);
    if (result.error) {
      alert(result.error);
      setUpdating(false);
      return;
    }
    router.push(`/${workspaceSlug}/invoices`);
  }

  const actions = statusActions[invoice.status] ?? [];

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Button
          variant="ghost"
          size="icon"
          nativeButton={false}
          render={<Link href={`/${workspaceSlug}/invoices`} />}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{invoice.invoiceNumber}</h1>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusColors[invoice.status] ?? ""}`}
            >
              {invoice.status}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {invoice.freelancerName ?? invoice.freelancerEmail}
            {invoice.projectName && ` · ${invoice.projectName}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="mr-1 h-3.5 w-3.5" />
            Print
          </Button>
          {invoice.status !== "paid" && (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={handleDelete}
              disabled={updating}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Status actions */}
      {actions.length > 0 && (
        <div className="flex gap-2 mb-6">
          {actions.map((action) => (
            <Button
              key={action.next}
              variant={action.variant ?? "default"}
              size="sm"
              onClick={() => handleStatusChange(action.next)}
              disabled={updating}
            >
              <action.icon className="mr-1 h-3.5 w-3.5" />
              {action.label}
            </Button>
          ))}
        </div>
      )}

      {/* Invoice details */}
      <div className="rounded-lg border p-6 space-y-6 print:border-none print:p-0">
        {/* Meta info */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          {invoice.periodStart && (
            <div>
              <p className="text-xs text-muted-foreground">Period</p>
              <p className="font-medium">
                {invoice.periodStart} — {invoice.periodEnd}
              </p>
            </div>
          )}
          {invoice.dueDate && (
            <div>
              <p className="text-xs text-muted-foreground">Due date</p>
              <p className="font-medium">{invoice.dueDate}</p>
            </div>
          )}
          {invoice.paidAt && (
            <div>
              <p className="text-xs text-muted-foreground">Paid on</p>
              <p className="font-medium text-green-400">
                {invoice.paidAt.toLocaleDateString()}
              </p>
            </div>
          )}
          <div>
            <p className="text-xs text-muted-foreground">Created</p>
            <p className="font-medium">
              {invoice.createdAt.toLocaleDateString()}
            </p>
          </div>
        </div>

        {/* Line items */}
        <div>
          <div className="grid grid-cols-12 gap-2 text-xs text-muted-foreground border-b pb-2 mb-2">
            <div className="col-span-6">Description</div>
            <div className="col-span-2 text-right">Hours</div>
            <div className="col-span-2 text-right">Rate</div>
            <div className="col-span-2 text-right">Amount</div>
          </div>
          {invoice.lineItems.map((item) => (
            <div
              key={item.id}
              className="grid grid-cols-12 gap-2 text-sm py-2 border-b border-dashed last:border-none"
            >
              <div className="col-span-6">{item.description}</div>
              <div className="col-span-2 text-right font-mono">
                {item.hours ?? "—"}
              </div>
              <div className="col-span-2 text-right font-mono">
                {item.rate ?? "—"}
              </div>
              <div className="col-span-2 text-right font-mono font-medium">
                {item.amount}
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="space-y-1 max-w-xs ml-auto text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-mono">{invoice.subtotal ?? "0.00"}</span>
          </div>
          {parseFloat(invoice.taxRate ?? "0") > 0 && (
            <>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Tax ({invoice.taxRate}%)
                </span>
                <span className="font-mono">{invoice.taxAmount}</span>
              </div>
            </>
          )}
          <div className="flex justify-between font-medium border-t pt-2 text-base">
            <span>Total</span>
            <span className="font-mono">
              {invoice.currency ?? "USD"} {invoice.total ?? "0.00"}
            </span>
          </div>
        </div>

        {/* Notes */}
        {invoice.notes && (
          <div className="border-t pt-4">
            <p className="text-xs text-muted-foreground mb-1">Notes</p>
            <p className="text-sm whitespace-pre-wrap">{invoice.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}
