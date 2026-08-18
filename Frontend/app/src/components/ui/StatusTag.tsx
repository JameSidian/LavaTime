import type { TaskStatus } from "../../types/loadpath";

const LABELS: Record<TaskStatus, string> = {
  complete: "Complete",
  "in-progress": "In progress",
  "not-started": "Not started",
};

const CLASSES: Record<TaskStatus, string> = {
  complete: "tag tag-complete",
  "in-progress": "tag tag-progress",
  "not-started": "tag tag-todo",
};

export function StatusTag({ status }: { status: TaskStatus }) {
  return <span className={CLASSES[status]}>{LABELS[status]}</span>;
}
