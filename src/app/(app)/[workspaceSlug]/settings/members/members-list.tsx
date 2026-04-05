"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { removeMember, updateMemberRole } from "@/lib/actions/workspace";
import { updateProjectAssignments } from "@/lib/actions/project";
import { useRouter } from "next/navigation";
import { Trash2, ChevronDown, ChevronRight, FolderKanban } from "lucide-react";

interface Member {
  id: string;
  role: "admin" | "freelancer" | "cofounder";
  inviteStatus: string | null;
  invitedEmail: string | null;
  inviteToken: string | null;
  hourlyRate: string | null;
  currency: string | null;
  joinedAt: Date | null;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
}

interface Project {
  id: string;
  name: string;
  status: string;
}

interface MembersListProps {
  members: Member[];
  workspaceId: string;
  currentUserId: string;
  isManager: boolean;
  projects: Project[];
  projectAssignments: Record<string, string[]>;
}

export function MembersList({
  members,
  workspaceId,
  currentUserId,
  isManager,
  projects,
  projectAssignments,
}: MembersListProps) {
  const router = useRouter();
  const [expandedMember, setExpandedMember] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [localAssignments, setLocalAssignments] =
    useState<Record<string, string[]>>(projectAssignments);

  const accepted = members.filter((m) => m.inviteStatus === "accepted");
  const pending = members.filter((m) => m.inviteStatus === "pending");

  async function handleRemove(memberId: string) {
    await removeMember(workspaceId, memberId);
    router.refresh();
  }

  async function handleRoleChange(
    memberId: string,
    role: "admin" | "freelancer" | "cofounder",
  ) {
    await updateMemberRole(workspaceId, memberId, role);
    router.refresh();
  }

  async function handleToggleProject(userId: string, projectId: string) {
    const current = localAssignments[userId] ?? [];
    const updated = current.includes(projectId)
      ? current.filter((id) => id !== projectId)
      : [...current, projectId];

    setLocalAssignments((prev) => ({ ...prev, [userId]: updated }));
    setSaving(userId);

    await updateProjectAssignments(workspaceId, userId, updated);
    setSaving(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-medium text-muted-foreground mb-3">
          Active members ({accepted.length})
        </h3>
        <div className="space-y-2">
          {accepted.map((member) => {
            const isFreelancer = member.role === "freelancer";
            const isExpanded = expandedMember === member.id;
            const memberAssignments = member.userId
              ? (localAssignments[member.userId] ?? [])
              : [];
            const assignedCount = memberAssignments.length;

            return (
              <div key={member.id} className="rounded-lg border">
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2">
                    {isManager && isFreelancer && projects.length > 0 && (
                      <button
                        onClick={() =>
                          setExpandedMember(isExpanded ? null : member.id)
                        }
                        className="text-muted-foreground hover:text-foreground"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                    )}
                    <div>
                      <p className="font-medium text-sm">
                        {member.userName ?? member.userEmail}
                        {member.userId === currentUserId && (
                          <span className="text-xs text-muted-foreground ml-2">
                            (you)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {member.userEmail}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isFreelancer && projects.length > 0 && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <FolderKanban className="h-3 w-3" />
                        {assignedCount}/{projects.length}
                      </span>
                    )}
                    {member.hourlyRate && (
                      <span className="text-xs text-muted-foreground">
                        {member.currency ?? "USD"} {member.hourlyRate}/hr
                      </span>
                    )}
                    {isManager && member.userId !== currentUserId ? (
                      <select
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(
                            member.id,
                            e.target.value as
                              | "admin"
                              | "freelancer"
                              | "cofounder",
                          )
                        }
                        className="h-8 appearance-none rounded-md border bg-transparent px-2 pr-7 text-xs bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2214%22%20height%3D%2214%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23888%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-size-[14px] bg-position-[right_4px_center] bg-no-repeat"
                      >
                        <option value="freelancer" className="bg-background text-foreground">Freelancer</option>
                        <option value="cofounder" className="bg-background text-foreground">Co-founder</option>
                        <option value="admin" className="bg-background text-foreground">Admin</option>
                      </select>
                    ) : (
                      <span className="text-xs capitalize bg-muted px-2 py-1 rounded">
                        {member.role}
                      </span>
                    )}
                    {isManager && member.userId !== currentUserId && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => handleRemove(member.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {isManager &&
                  isFreelancer &&
                  isExpanded &&
                  projects.length > 0 && (
                    <div className="border-t px-4 py-3 bg-muted/30">
                      <p className="text-xs font-medium text-muted-foreground mb-2">
                        Project access
                      </p>
                      <div className="space-y-1.5">
                        {projects.map((project) => {
                          const isAssigned = memberAssignments.includes(
                            project.id,
                          );
                          return (
                            <label
                              key={project.id}
                              className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted/50 rounded px-2 py-1"
                            >
                              <input
                                type="checkbox"
                                checked={isAssigned}
                                disabled={saving === member.userId}
                                onChange={() =>
                                  member.userId &&
                                  handleToggleProject(member.userId, project.id)
                                }
                                className="rounded border-muted-foreground/50"
                              />
                              <span>{project.name}</span>
                              <span className="text-xs text-muted-foreground capitalize">
                                ({project.status})
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      {saving === member.userId && (
                        <p className="text-xs text-muted-foreground mt-2">
                          Saving...
                        </p>
                      )}
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      </div>

      {pending.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-muted-foreground mb-3">
            Pending invitations ({pending.length})
          </h3>
          <div className="space-y-2">
            {pending.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between rounded-lg border border-dashed px-4 py-3"
              >
                <div>
                  <p className="font-medium text-sm">{member.invitedEmail}</p>
                  <p className="text-xs text-muted-foreground capitalize">
                    Invited as {member.role}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs bg-yellow-500/10 text-yellow-500 px-2 py-1 rounded">
                    Pending
                  </span>
                  {isManager && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => handleRemove(member.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
