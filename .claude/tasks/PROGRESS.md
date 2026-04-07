# FlowDek — Progress Tracker

## Tech Stack
- **Framework:** Next.js 16 (App Router, Server Actions)
- **Deployment:** AWS Amplify
- **Database:** Supabase Postgres
- **ORM:** Drizzle ORM
- **Auth:** Supabase Auth
- **UI:** shadcn/ui + Tailwind CSS
- **AI:** OpenAI gpt-4o-mini / Claude

## Phase Progress

| Phase | Status | Started | Completed |
|---|---|---|---|
| 1. Project Setup & Infrastructure | **Done** | 2026-03-29 | 2026-03-29 |
| 2. Authentication & User Management | **Done** | 2026-03-29 | 2026-03-29 |
| 3. Workspace & Project Management | **Done** (testing remaining) | 2026-03-29 | 2026-04-05 |
| 4. Kanban Task Board + Attachments | **Done** (comments, attachments, realtime remaining) | 2026-04-05 | 2026-04-05 |
| 5. Time Tracking | **Done** (timesheets remaining) | 2026-04-05 | 2026-04-05 |
| 6. Daily Reports & Comments | **Done** | 2026-04-05 | 2026-04-05 |
| 7. Invoicing | **Done** | 2026-04-05 | 2026-04-05 |
| 8. AI-Powered Summaries | Not Started | — | — |
| 9. Dashboard Analytics + Calendar | **Done** | 2026-04-05 | 2026-04-05 |
| 10. Notifications & Polish | **Done** (activity log, polish remaining) | 2026-04-05 | 2026-04-05 |
| 11. Testing & Deployment | Not Started | — | — |

## Changelog

### 2026-04-05
- **Phase 10 — Notifications:**
  - Server actions: `createNotification`, `markAsRead`, `markAllAsRead`, `getUnreadCount`, `getUserNotifications`.
  - Helper functions: `notifyTaskAssigned`, `notifyInvoiceStatusChanged`, `notifyInvite`.
  - NotificationBell component in TopNav with unread count badge (red dot, polls every 30s).
  - Notifications page: full list with type icons, time ago, mark read (blue dot), mark all read button.
  - Clickable notifications with link navigation + auto-mark-read on click.
  - Triggers wired into: task creation (assignee notification), invoice status change (freelancer notification).
- **Phase 9 — Dashboard Analytics + Calendar:**
  - Dashboard queries: `getDashboardStats`, `getWeeklyHours`, `getTasksByStatus`, `getTopContributors`, `getCalendarEvents`.
  - Enhanced workspace dashboard: 6 stat cards (hours, tasks, projects, members, pending invoices, revenue), admin-only financial cards.
  - Weekly Hours bar chart (recharts, last 8 weeks).
  - Tasks by Status pie chart with color legend.
  - Top Contributors progress bars (this month).
  - Calendar view: FullCalendar with tasks (color-coded by priority) + time entries.
  - Dark theme calendar styling, month/week toggle, event legend.
  - TypeScript tooltip formatter fix for recharts.
- **Phase 7 — Invoicing:**
  - Server actions: `createInvoice`, `updateInvoiceStatus`, `deleteInvoice`, `getWorkspaceInvoices`, `getInvoiceDetail`, `getTimeEntriesForInvoice`, `getWorkspaceFreelancers`.
  - Auto-generated invoice numbers: FD-{SLUG}-{YYYYMM}-{SEQ}.
  - Invoice creation wizard: select freelancer, project (optional), date range, then "Auto-populate from time entries" groups entries by date into line items.
  - Editable line items table with description, hours, rate, computed amounts.
  - Tax rate input with auto-calculated subtotal/tax/total.
  - Invoice list with status and freelancer filters, color-coded status badges.
  - Invoice detail page with line items, totals, period info, notes.
  - Status workflow: Draft → Sent → Paid / Overdue / Cancelled (with action buttons).
  - Print button (window.print with print-friendly styles).
  - Delete protection: cannot delete paid invoices.
- **Phase 6 — Daily Reports:**
  - Server actions: `submitReport` (upsert), `deleteReport`, `getProjectReports`, `getTodayReport`, `getTodayTrackedHours`.
  - One report per user per project per day enforced via upsert.
  - Submit modal with textarea + hours worked field (auto-populated from tracked hours).
  - Button changes to "Edit Today's Report" when report already exists.
  - Reports grouped by date, showing user avatar, content, hours worked.
  - Admin sees all reports with member filter; freelancer sees own only.
  - Edit and delete own reports.
- **Phase 5 — Time Tracking:**
  - Server actions: `clockIn`, `clockOut`, `addManualEntry`, `deleteTimeEntry`, `updateTimeEntryNote`, `getActiveTimer`, `getProjectTimeEntries`.
  - One active timer per user enforced across all projects.
  - Duration computed server-side on clock out (minutes).
  - ActiveTimer component in TopNav — live ticking green badge with stop button, refreshes every 30s.
  - Time tracking page: clock in/out buttons, entries grouped by date with daily totals, manual entry dialog.
  - Delete time entries with confirmation.
  - Workspace-level Time Overview page (`/[workspaceSlug]/time-overview`) — admin/cofounder only.
  - Date range presets: Today, This Week, This Month, This Year, Custom Range (date pickers).
  - Filter by member and project, summary cards (total tracked, entries, team members, currently active).
  - Hours per member breakdown with entry count, sorted by most hours.
  - Hours per project breakdown with entry count.
  - Entries grouped by date with daily totals, shows project name per entry.
  - Admin can delete any team member's time entries.
  - Sidebar: Time Overview, Invoices, Members links hidden for freelancers (role-aware sidebar).
- **Phase 4 — Kanban Task Board:**
  - Task CRUD server actions (create, update, delete, move with position normalization).
  - `getBoardData()` query fetches columns + tasks with assignee info.
  - `getProjectMembers()` returns project members + workspace admins/cofounders for assignee dropdown.
  - `moveTask()` uses position normalization (overwrite all positions) to stay in sync with optimistic UI.
  - KanbanBoard component with `@dnd-kit` drag-and-drop (replaced `@hello-pangea/dnd` — React 19 compatible).
  - `DragOverlay` renders floating card outside scroll container for proper alignment.
  - `useDroppable` on columns enables cross-column drag-and-drop.
  - `PointerSensor` with 5px distance threshold separates clicks from drags.
  - TaskCard component showing priority badge, assignee avatar, due date.
  - CreateTaskModal with title, description, priority, assignee, due date, estimated hours. Resets on close.
  - TaskDetailModal for editing all task fields + delete with confirmation. Uses `key` prop for fresh state per task.
  - Board page now fetches real data from database.
- **Phase 4 code review fixes:**
  - Swapped `@hello-pangea/dnd` → `@dnd-kit` (proper React 19 + StrictMode support).
  - Fixed create modal not resetting error state on close.
  - Fixed detail modal showing stale values when clicking different tasks (added `key` prop).
  - Simplified `moveTask()` server action — now normalizes all positions instead of gap-closing arithmetic.
  - Removed unused imports (`getWorkspaceMembership`, `gt`, `gte`, `lt` from task.ts).
  - Uninstalled `@hello-pangea/dnd` package.
- **Project renamed to FlowDek** — Updated all branding: homepage, auth layout, login page, invite page, workspace switcher, metadata title, package.json.
- **Per-project permissions for freelancers:**
  - Added `canAccessProject()` and `getAssignedProjectIds()` to permissions module.
  - Project layout now guards access — freelancers redirected if not assigned.
  - Project list page filters to only show assigned projects for freelancers.
  - Added `updateProjectAssignments()` and `getMemberProjectAssignments()` server actions.
  - Members page now shows expandable project assignment checkboxes per freelancer.
  - Admins/cofounders always have access to all projects automatically.
- **Code review fixes (Phase 2 & 3):**
  - Fixed sidebar: Members and Settings no longer both highlight at the same time (Settings uses exact match).
  - Fixed Role dropdown arrow styling in invite form and members list (proper custom chevron with `appearance-none`).
  - Fixed TopNav sign-out to use server action instead of client-side Supabase (prevents stale cookies).

### 2026-03-29
- **Phase 1 complete:** Scaffolded Next.js 16 + TypeScript + Tailwind, installed shadcn/ui v4 (base-ui), Drizzle ORM, Supabase clients. Complete DB schema (16 tables). App layout with sidebar + topnav. 24 route pages created. AWS Amplify config. Build passes.
- **Phase 2 complete:** Full auth flow (login, register, forgot/reset password, email verification callback, sign out). Profile page with editable full name.
- **Phase 3 complete:** Workspace CRUD, invitation system (token-based), role-based permissions (admin/cofounder/freelancer), project CRUD with default board columns, member management UI, workspace/project-scoped layouts.
- **Note:** shadcn/ui v4 uses `render` prop instead of `asChild` (base-ui, not radix-ui). `buttonVariants()` requires `"use client"` in pages that call it.
