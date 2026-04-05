"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Label } from "@/components/ui/label";
import { ArrowRight } from "lucide-react";

interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string | null;
  total: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  dueDate: string | null;
  createdAt: Date;
  freelancerId: string;
  freelancerName: string | null;
  freelancerEmail: string | null;
  projectId: string | null;
  projectName: string | null;
}

const statusColors: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  sent: "bg-blue-500/15 text-blue-400",
  paid: "bg-green-500/15 text-green-400",
  overdue: "bg-red-500/15 text-red-400",
  cancelled: "bg-muted text-muted-foreground line-through",
};

const selectClasses =
  "flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23888%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-size-[16px] bg-position-[right_8px_center] bg-no-repeat pr-8";

export function InvoiceListClient({
  invoices,
  workspaceSlug,
}: {
  invoices: Invoice[];
  workspaceSlug: string;
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [freelancerFilter, setFreelancerFilter] = useState("all");

  const freelancers = useMemo(() => {
    const map = new Map<string, string>();
    for (const inv of invoices) {
      if (!map.has(inv.freelancerId)) {
        map.set(
          inv.freelancerId,
          inv.freelancerName ?? inv.freelancerEmail ?? "Unknown",
        );
      }
    }
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [invoices]);

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      if (freelancerFilter !== "all" && inv.freelancerId !== freelancerFilter)
        return false;
      return true;
    });
  }, [invoices, statusFilter, freelancerFilter]);

  return (
    <div>
      <div className="flex gap-3 mb-6">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Status</Label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={selectClasses}
          >
            <option value="all" className="bg-background text-foreground">All</option>
            <option value="draft" className="bg-background text-foreground">Draft</option>
            <option value="sent" className="bg-background text-foreground">Sent</option>
            <option value="paid" className="bg-background text-foreground">Paid</option>
            <option value="overdue" className="bg-background text-foreground">Overdue</option>
            <option value="cancelled" className="bg-background text-foreground">Cancelled</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Freelancer</Label>
          <select
            value={freelancerFilter}
            onChange={(e) => setFreelancerFilter(e.target.value)}
            className={selectClasses}
          >
            <option value="all" className="bg-background text-foreground">All</option>
            {freelancers.map((f) => (
              <option key={f.id} value={f.id} className="bg-background text-foreground">
                {f.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {filtered.map((inv) => (
          <Link
            key={inv.id}
            href={`/${workspaceSlug}/invoices/${inv.id}`}
            className="flex items-center justify-between rounded-lg border px-4 py-3 hover:border-primary/30 transition-colors group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div>
                <p className="text-sm font-medium">{inv.invoiceNumber}</p>
                <p className="text-xs text-muted-foreground">
                  {inv.freelancerName ?? inv.freelancerEmail}
                  {inv.projectName && ` · ${inv.projectName}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {inv.periodStart && inv.periodEnd && (
                <span className="text-xs text-muted-foreground hidden sm:block">
                  {inv.periodStart} — {inv.periodEnd}
                </span>
              )}
              <span className="text-sm font-mono font-medium">
                {inv.currency ?? "USD"} {inv.total ?? "0.00"}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${statusColors[inv.status] ?? ""}`}
              >
                {inv.status}
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
