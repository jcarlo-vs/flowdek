"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { inviteMember, type ActionResult } from "@/lib/actions/workspace";

export function InviteForm({ workspaceId }: { workspaceId: string }) {
  const boundAction = inviteMember.bind(null, workspaceId);
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(
    boundAction,
    {},
  );

  return (
    <div className="rounded-xl border p-4">
      <h3 className="font-medium mb-3">Invite a member</h3>
      <form action={formAction} className="space-y-3">
        {state.error && (
          <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {state.error}
          </div>
        )}
        {state.success && (
          <div className="rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-500">
            {state.message}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" placeholder="user@example.com" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="role">Role</Label>
            <select
              id="role"
              name="role"
              className="flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23888%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-size-[16px] bg-position-[right_8px_center] bg-no-repeat pr-8"
              defaultValue="freelancer"
            >
              <option value="freelancer" className="bg-background text-foreground">Freelancer</option>
              <option value="cofounder" className="bg-background text-foreground">Co-founder</option>
              <option value="admin" className="bg-background text-foreground">Admin</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hourlyRate">Hourly Rate</Label>
            <Input id="hourlyRate" name="hourlyRate" type="number" placeholder="0.00" step="0.01" />
          </div>
        </div>
        <Button type="submit" disabled={pending} size="sm">
          {pending ? "Sending..." : "Send Invite"}
        </Button>
      </form>
    </div>
  );
}
