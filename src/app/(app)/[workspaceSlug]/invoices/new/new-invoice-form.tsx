"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Plus, Loader2, Zap } from "lucide-react";
import {
  createInvoice,
  getTimeEntriesForInvoice,
} from "@/lib/actions/invoice";

interface Freelancer {
  userId: string;
  fullName: string;
  email: string;
  hourlyRate: string | null;
  currency: string | null;
}

interface Project {
  id: string;
  name: string;
}

interface LineItem {
  description: string;
  hours: number;
  rate: number;
}

interface NewInvoiceFormProps {
  workspaceId: string;
  workspaceSlug: string;
  freelancers: Freelancer[];
  projects: Project[];
}

const selectClasses =
  "flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23888%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-size-[16px] bg-position-[right_8px_center] bg-no-repeat pr-8";

export function NewInvoiceForm({
  workspaceId,
  workspaceSlug,
  freelancers,
  projects,
}: NewInvoiceFormProps) {
  const router = useRouter();
  const [freelancerId, setFreelancerId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [taxRate, setTaxRate] = useState("0");
  const [notes, setNotes] = useState("");
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");

  const selectedFreelancer = freelancers.find((f) => f.userId === freelancerId);
  const defaultRate = parseFloat(selectedFreelancer?.hourlyRate ?? "0");

  const subtotal = lineItems.reduce((sum, item) => sum + item.hours * item.rate, 0);
  const tax = subtotal * (parseFloat(taxRate) / 100);
  const total = subtotal + tax;

  async function handleAutoPopulate() {
    if (!freelancerId || !periodStart || !periodEnd) {
      setError("Select a freelancer and date range first");
      return;
    }

    setFetching(true);
    setError("");

    const entries = await getTimeEntriesForInvoice(
      workspaceId,
      freelancerId,
      periodStart,
      periodEnd,
      projectId || undefined,
    );

    if (entries.length === 0) {
      setError("No completed time entries found for this period");
      setFetching(false);
      return;
    }

    // Group by date
    const byDate = new Map<string, { totalMin: number; notes: string[] }>();
    for (const entry of entries) {
      const clockInDate = new Date(entry.clockIn);
      const dateKey = clockInDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      const existing = byDate.get(dateKey) ?? { totalMin: 0, notes: [] };
      existing.totalMin += entry.durationMin ?? 0;
      if (entry.note) existing.notes.push(entry.note);
      byDate.set(dateKey, existing);
    }

    const rate = defaultRate || 0;
    const items: LineItem[] = Array.from(byDate, ([date, data]) => ({
      description: data.notes.length > 0
        ? `${date} — ${data.notes.join(", ")}`
        : `${date} — Development work`,
      hours: Math.round((data.totalMin / 60) * 100) / 100,
      rate,
    }));

    setLineItems(items);
    setFetching(false);
  }

  function addLineItem() {
    setLineItems([
      ...lineItems,
      { description: "", hours: 0, rate: defaultRate },
    ]);
  }

  function updateLineItem(index: number, field: keyof LineItem, value: string | number) {
    const updated = [...lineItems];
    if (field === "description") {
      updated[index].description = value as string;
    } else {
      updated[index][field] = parseFloat(value as string) || 0;
    }
    setLineItems(updated);
  }

  function removeLineItem(index: number) {
    setLineItems(lineItems.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const result = await createInvoice(workspaceId, {
      freelancerId,
      projectId: projectId || undefined,
      periodStart,
      periodEnd,
      dueDate: dueDate || undefined,
      notes: notes || undefined,
      taxRate: taxRate || undefined,
      lineItems,
    });

    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.push(`/${workspaceSlug}/invoices/${result.invoiceId}`);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
      {error && (
        <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Freelancer & Project */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Freelancer <span className="text-red-500">*</span></Label>
          <select
            value={freelancerId}
            onChange={(e) => setFreelancerId(e.target.value)}
            className={selectClasses}
            required
          >
            <option value="" className="bg-background text-foreground">Select freelancer...</option>
            {freelancers.map((f) => (
              <option key={f.userId} value={f.userId} className="bg-background text-foreground">
                {f.fullName || f.email}
                {f.hourlyRate ? ` (${f.currency ?? "USD"} ${f.hourlyRate}/hr)` : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Project</Label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className={selectClasses}
          >
            <option value="" className="bg-background text-foreground">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-background text-foreground">
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Date range */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label>Period start <span className="text-red-500">*</span></Label>
          <Input
            type="date"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Period end <span className="text-red-500">*</span></Label>
          <Input
            type="date"
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Due date</Label>
          <Input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
      </div>

      {/* Auto-populate button */}
      <Button
        type="button"
        variant="outline"
        onClick={handleAutoPopulate}
        disabled={fetching}
      >
        {fetching ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Zap className="mr-2 h-4 w-4" />
        )}
        {fetching ? "Fetching entries..." : "Auto-populate from time entries"}
      </Button>

      {/* Line items */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <Label>Line items</Label>
          <Button type="button" variant="ghost" size="sm" onClick={addLineItem}>
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add line
          </Button>
        </div>

        {lineItems.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No line items. Click "Auto-populate" or "Add line" to start.
          </div>
        ) : (
          <div className="space-y-2">
            {/* Header */}
            <div className="grid grid-cols-12 gap-2 text-xs text-muted-foreground px-1">
              <div className="col-span-6">Description</div>
              <div className="col-span-2">Hours</div>
              <div className="col-span-2">Rate</div>
              <div className="col-span-1 text-right">Amount</div>
              <div className="col-span-1" />
            </div>

            {lineItems.map((item, index) => (
              <div key={index} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">
                  <Input
                    value={item.description}
                    onChange={(e) =>
                      updateLineItem(index, "description", e.target.value)
                    }
                    placeholder="Description"
                  />
                </div>
                <div className="col-span-2">
                  <Input
                    type="number"
                    step="0.25"
                    value={item.hours || ""}
                    onChange={(e) =>
                      updateLineItem(index, "hours", e.target.value)
                    }
                    placeholder="0"
                  />
                </div>
                <div className="col-span-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={item.rate || ""}
                    onChange={(e) =>
                      updateLineItem(index, "rate", e.target.value)
                    }
                    placeholder="0"
                  />
                </div>
                <div className="col-span-1 text-right text-sm font-mono">
                  {(item.hours * item.rate).toFixed(2)}
                </div>
                <div className="col-span-1 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    onClick={() => removeLineItem(index)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Totals */}
      {lineItems.length > 0 && (
        <div className="rounded-lg border p-4 space-y-2 max-w-xs ml-auto">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-mono">{subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm items-center gap-3">
            <span className="text-muted-foreground">Tax (%)</span>
            <Input
              type="number"
              step="0.01"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              className="w-20 h-7 text-right text-sm"
            />
          </div>
          {tax > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Tax amount</span>
              <span className="font-mono">{tax.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-medium border-t pt-2">
            <span>Total</span>
            <span className="font-mono">USD {total.toFixed(2)}</span>
          </div>
        </div>
      )}

      {/* Notes */}
      <div className="space-y-1.5">
        <Label>Notes</Label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Payment terms, additional notes..."
          className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
        />
      </div>

      {/* Submit */}
      <div className="flex gap-3">
        <Button type="submit" disabled={loading}>
          {loading ? "Creating..." : "Create Invoice"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
