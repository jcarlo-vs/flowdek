"use client";

import { useState, useCallback, useMemo } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TaskCard, type TaskData } from "./task-card";
import { CreateTaskModal } from "./create-task-modal";
import { TaskDetailModal } from "./task-detail-modal";
import { moveTask, getBoardData } from "@/lib/actions/task";

// ─── Types ──────────────────────────────────────────────────────────────────

interface Column {
  id: string;
  name: string;
  position: number;
}

interface Member {
  userId: string;
  fullName: string;
  email: string;
}

interface KanbanBoardProps {
  initialColumns: Column[];
  initialTasks: TaskData[];
  projectId: string;
  members: Member[];
}

// ─── Sortable Task Card ─────────────────────────────────────────────────────

function SortableTaskCard({
  task,
  onClickTask,
}: {
  task: TaskData;
  onClickTask: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <TaskCard task={task} onClick={onClickTask} />
    </div>
  );
}

// ─── Droppable Column ───────────────────────────────────────────────────────

function DroppableColumn({
  column,
  tasks,
  onAddTask,
  onClickTask,
  isOver,
}: {
  column: Column;
  tasks: TaskData[];
  onAddTask: () => void;
  onClickTask: (task: TaskData) => void;
  isOver: boolean;
}) {
  const taskIds = useMemo(() => tasks.map((t) => t.id), [tasks]);

  // Make the column itself a drop target so cross-column drops work
  const { setNodeRef } = useDroppable({ id: `column:${column.id}` });

  return (
    <div className="min-w-70 w-70 shrink-0 rounded-lg border bg-muted/40 flex flex-col">
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">{column.name}</h3>
          <span className="text-xs text-muted-foreground">{tasks.length}</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onAddTask}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={`min-h-15 px-2 pb-2 space-y-2 transition-colors duration-200 rounded-b-lg flex-1 ${
            isOver ? "bg-primary/5" : ""
          }`}
        >
          {tasks.map((task) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              onClickTask={() => onClickTask(task)}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

// ─── Main Board ─────────────────────────────────────────────────────────────

export function KanbanBoard({
  initialColumns,
  initialTasks,
  projectId,
  members,
}: KanbanBoardProps) {
  const [columns] = useState<Column[]>(initialColumns);
  const [tasksByColumn, setTasksByColumn] = useState<Record<string, TaskData[]>>(
    () => {
      const map: Record<string, TaskData[]> = {};
      for (const col of initialColumns) {
        map[col.id] = initialTasks
          .filter((t) => t.columnId === col.id)
          .sort((a, b) => a.position - b.position);
      }
      return map;
    },
  );

  const [activeTask, setActiveTask] = useState<TaskData | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);

  const [createModal, setCreateModal] = useState<{
    open: boolean;
    columnId: string;
    columnName: string;
  }>({ open: false, columnId: "", columnName: "" });

  const [detailModal, setDetailModal] = useState<{
    open: boolean;
    task: TaskData | null;
  }>({ open: false, task: null });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );

  const refreshBoard = useCallback(async () => {
    const data = await getBoardData(projectId);
    const map: Record<string, TaskData[]> = {};
    for (const col of columns) {
      map[col.id] = data.tasks
        .filter((t) => t.columnId === col.id)
        .sort((a, b) => a.position - b.position);
    }
    setTasksByColumn(map);
  }, [projectId, columns]);

  function findColumnOfTask(taskId: string): string | null {
    for (const [colId, tasks] of Object.entries(tasksByColumn)) {
      if (tasks.some((t) => t.id === taskId)) return colId;
    }
    return null;
  }

  // Resolve an over.id to a column id
  function resolveColumnId(overId: string): string | null {
    // Check if it's a column droppable (prefixed with "column:")
    if (overId.startsWith("column:")) {
      return overId.replace("column:", "");
    }
    // Otherwise it's a task id — find its column
    return findColumnOfTask(overId);
  }

  function handleDragStart(event: DragStartEvent) {
    const taskId = event.active.id as string;
    const colId = findColumnOfTask(taskId);
    if (!colId) return;
    const task = tasksByColumn[colId]?.find((t) => t.id === taskId);
    if (task) setActiveTask(task);
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) {
      setOverColumnId(null);
      return;
    }

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeColId = findColumnOfTask(activeId);
    const overColId = resolveColumnId(overId);

    setOverColumnId(overColId);

    if (!activeColId || !overColId || activeColId === overColId) return;

    // Move task between columns optimistically
    setTasksByColumn((prev) => {
      const sourceTasks = [...(prev[activeColId] ?? [])];
      const destTasks = [...(prev[overColId] ?? [])];

      const activeIndex = sourceTasks.findIndex((t) => t.id === activeId);
      if (activeIndex === -1) return prev;

      const [movedTask] = sourceTasks.splice(activeIndex, 1);

      // Insert at the position of the task being hovered, or at end
      const overTaskIndex = destTasks.findIndex((t) => t.id === overId);
      const insertIndex = overTaskIndex >= 0 ? overTaskIndex : destTasks.length;

      destTasks.splice(insertIndex, 0, { ...movedTask, columnId: overColId });

      return {
        ...prev,
        [activeColId]: sourceTasks,
        [overColId]: destTasks,
      };
    });
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveTask(null);
    setOverColumnId(null);

    if (!over) {
      // Dropped outside — refresh to reset
      await refreshBoard();
      return;
    }

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeColId = findColumnOfTask(activeId);
    if (!activeColId) return;

    // Same-column reorder
    const overColId = resolveColumnId(overId);
    if (activeColId === overColId && overColId) {
      const colTasks = tasksByColumn[activeColId] ?? [];
      const oldIndex = colTasks.findIndex((t) => t.id === activeId);
      const newIndex = colTasks.findIndex((t) => t.id === overId);

      if (oldIndex !== newIndex && newIndex >= 0) {
        const reordered = arrayMove(colTasks, oldIndex, newIndex);
        setTasksByColumn((prev) => ({
          ...prev,
          [activeColId]: reordered,
        }));
      }
    }

    // Persist final position
    const finalColId = findColumnOfTask(activeId);
    if (!finalColId) return;
    const finalTasks = tasksByColumn[finalColId] ?? [];
    const finalIndex = finalTasks.findIndex((t) => t.id === activeId);

    await moveTask(activeId, finalColId, Math.max(finalIndex, 0));
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {columns.map((column) => (
            <DroppableColumn
              key={column.id}
              column={column}
              tasks={tasksByColumn[column.id] ?? []}
              isOver={overColumnId === column.id}
              onAddTask={() =>
                setCreateModal({
                  open: true,
                  columnId: column.id,
                  columnName: column.name,
                })
              }
              onClickTask={(task) => setDetailModal({ open: true, task })}
            />
          ))}
        </div>

        <DragOverlay
          dropAnimation={{
            duration: 200,
            easing: "cubic-bezier(0.2, 0, 0, 1)",
          }}
        >
          {activeTask ? (
            <div className="w-70 rotate-1">
              <TaskCard task={activeTask} isDragging onClick={() => {}} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <CreateTaskModal
        open={createModal.open}
        onOpenChange={(open) =>
          setCreateModal((prev) => ({ ...prev, open }))
        }
        projectId={projectId}
        columnId={createModal.columnId}
        columnName={createModal.columnName}
        members={members}
        onTaskCreated={refreshBoard}
      />

      {detailModal.task && (
        <TaskDetailModal
          key={detailModal.task.id}
          open={detailModal.open}
          onOpenChange={(open) =>
            setDetailModal((prev) => ({ ...prev, open }))
          }
          task={detailModal.task}
          members={members}
          onUpdated={refreshBoard}
        />
      )}
    </>
  );
}
