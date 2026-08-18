import { useState, type DragEvent } from "react";
import type { Task } from "../../types/loadpath";
import { hoursOf, isContainer, moveIdBefore } from "../../lib/filters";
import { formatDate, formatHours } from "../../lib/format";
import { StatusTag } from "../ui/StatusTag";
import { ReviewTag } from "../ui/ReviewTag";
import { Icon } from "../ui/Icon";
import { StepChain } from "../chain/StepChain";
import { useLoadpath } from "../../store/useLoadpath";

type TaskCardProps = {
  task: Task;
  onOpenStep: (id: string) => void;
  nested?: boolean;
};

export function TaskCard({ task, onOpenStep, nested = false }: TaskCardProps) {
  const openModal = useLoadpath((s) => s.openModal);
  const deleteStep = useLoadpath((s) => s.deleteStep);
  const deleteTask = useLoadpath((s) => s.deleteTask);
  const reorderSteps = useLoadpath((s) => s.reorderSteps);
  const [deleting, setDeleting] = useState(false);
  const container = isContainer(task);
  const [collapsed, setCollapsed] = useState(task.status === "complete");
  const empty = !container && task.steps.length === 0;

  async function handleDeleteTask() {
    const extra = container ? " and all its subtasks" : " and all its steps";
    if (!window.confirm(`Delete "${task.title}"${extra}? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await deleteTask(task.id);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <article className={`task-card${collapsed ? " collapsed" : ""}${nested ? " nested" : ""}`}>
      <div className="task-head">
        {nested && (
          <span className="task-drag-handle" title="Drag to reorder" aria-hidden>
            <Icon name="ph-dots-six-vertical" size={14} />
          </span>
        )}
        <button
          className="task-toggle"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          title={collapsed ? "Show details" : "Hide details"}
        >
          <Icon name={collapsed ? "ph-caret-right" : "ph-caret-down"} size={12} />
          <span className="task-title">{task.title}</span>
        </button>
        <StatusTag status={task.status} />
        <ReviewTag status={task.reviewStatus ?? "none"} />
        <span className="task-meta">
          <span>{formatDate(task.date)}</span>
          <span>{formatHours(hoursOf(task))}</span>
        </span>
        {task.status === "complete" &&
          (task.reviewStatus === "none" || task.reviewStatus === "changes_requested" || !task.reviewStatus) && (
            <button
              className="task-review-btn"
              onClick={() => openModal({ type: "request-review", taskId: task.id })}
              title="Send for review"
            >
              <Icon name="ph-user-check" size={13} />
              Send for review
            </button>
          )}
        {task.reviewStatus === "pending" && (
          <button
            className="task-review-btn"
            onClick={() => openModal({ type: "decide-review", taskId: task.id })}
            title="Review this task"
          >
            <Icon name="ph-eye" size={13} />
            Review
          </button>
        )}
        <button
          className="task-delete-btn"
          onClick={() => void handleDeleteTask()}
          disabled={deleting}
          title={nested ? "Delete subtask" : "Delete task"}
          aria-label={nested ? "Delete subtask" : "Delete task"}
        >
          <Icon name="ph-trash" size={13} />
        </button>
      </div>
      {!collapsed && container && <SubtaskList parent={task} onOpenStep={onOpenStep} />}
      {!collapsed && !container && (
        <>
          <StepChain
            steps={task.steps}
            onOpen={onOpenStep}
            onLog={() => openModal({ type: "log-step", taskId: task.id, projectId: task.projectId })}
            onDelete={(id) => {
              if (window.confirm("Delete this step?")) void deleteStep(id);
            }}
            onReorder={(ids) => void reorderSteps(task.id, ids)}
            emptyLabel={empty ? "No steps yet — log work, or turn this into a container." : undefined}
          />
          {empty && !nested && (
            <button
              className="log-next"
              style={{ marginTop: 4 }}
              onClick={() => openModal({ type: "add-subtask", parentTaskId: task.id })}
            >
              <span className="log-next-plus">
                <Icon name="ph-plus" />
              </span>
              <span>Add a subtask instead</span>
            </button>
          )}
        </>
      )}
    </article>
  );
}

function SubtaskList({ parent, onOpenStep }: { parent: Task; onOpenStep: (id: string) => void }) {
  const openModal = useLoadpath((s) => s.openModal);
  const reorderSubtasks = useLoadpath((s) => s.reorderSubtasks);
  const children = parent.subtasks ?? [];
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  function applyDrop(event: DragEvent, beforeId: string | null) {
    event.preventDefault();
    const dragged = event.dataTransfer.getData("text/plain") || dragId;
    setDragId(null);
    setOverId(null);
    if (!dragged) return;
    const ids = children.map((c) => c.id);
    const next = moveIdBefore(ids, dragged, beforeId);
    if (next.join() === ids.join()) return;
    void reorderSubtasks(parent.id, next);
  }

  return (
    <div className="subtask-list">
      {children.map((child) => (
        <div
          key={child.id}
          className={`subtask-drag${overId === child.id && dragId !== child.id ? " drop-before" : ""}${
            dragId === child.id ? " dragging" : ""
          }`}
          draggable
          onDragStart={(e) => {
            if ((e.target as HTMLElement).closest(".chain")) return;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", child.id);
            setDragId(child.id);
          }}
          onDragEnd={() => {
            setDragId(null);
            setOverId(null);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (dragId !== child.id) setOverId(child.id);
          }}
          onDrop={(e) => applyDrop(e, child.id)}
        >
          <TaskCard task={child} onOpenStep={onOpenStep} nested />
        </div>
      ))}
      <div
        className={`subtask-drop-end${overId === "__end" ? " drop-before" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          setOverId("__end");
        }}
        onDrop={(e) => applyDrop(e, null)}
      />
      <button
        className="log-next"
        onClick={() => openModal({ type: "add-subtask", parentTaskId: parent.id })}
      >
        <span className="log-next-plus">
          <Icon name="ph-plus" />
        </span>
        <span>Add a subtask</span>
      </button>
    </div>
  );
}
