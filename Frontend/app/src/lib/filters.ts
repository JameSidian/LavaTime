import type { DateFilter, Project, Step, Task, TaskFilters, TaskStatus, ToolName } from "../types/loadpath";

export function taskStatusFromSteps(steps: Step[]): TaskStatus {
  if (!steps.length || steps.every((s) => !s.completedAt)) return "not-started";
  if (steps.every((s) => s.completedAt)) return "complete";
  return "in-progress";
}

export function isContainer(task: Task): boolean {
  return (task.subtasks?.length ?? 0) > 0;
}

export function taskStatusFromTask(task: Task): TaskStatus {
  if (isContainer(task)) {
    const statuses = (task.subtasks ?? []).map(taskStatusFromTask);
    if (statuses.every((s) => s === "not-started")) return "not-started";
    if (statuses.every((s) => s === "complete")) return "complete";
    return "in-progress";
  }
  return taskStatusFromSteps(task.steps ?? []);
}

export function hoursOf(task: Task): number {
  const own = (task.steps || []).reduce((sum, s) => sum + (s.timeSpentHrs || 0), 0);
  const nested = (task.subtasks || []).reduce((sum, child) => sum + hoursOf(child), 0);
  return own + nested;
}

export function walkTasks(tasks: Task[], visit: (task: Task) => void): void {
  for (const task of tasks) {
    visit(task);
    if (task.subtasks?.length) walkTasks(task.subtasks, visit);
  }
}

export function findTaskInTree(tasks: Task[], id: string): Task | undefined {
  for (const task of tasks) {
    if (task.id === id) return task;
    const nested = findTaskInTree(task.subtasks ?? [], id);
    if (nested) return nested;
  }
  return undefined;
}

export function leafTasks(task: Task): Task[] {
  if (isContainer(task)) return (task.subtasks ?? []).flatMap(leafTasks);
  return [task];
}

export function startOfWeek(d: Date): Date {
  const copy = new Date(d);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function matchesDate(isoDate: string, filter: DateFilter, now = new Date()): boolean {
  if (filter === "all") return true;
  const [y, m, day] = isoDate.split("-").map(Number);
  const date = new Date(y, m - 1, day);
  if (filter === "this-week") {
    const start = startOfWeek(now);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return date >= start && date < end;
  }
  if (filter === "this-month") {
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }
  return date.getFullYear() < now.getFullYear() ||
    (date.getFullYear() === now.getFullYear() && date.getMonth() < now.getMonth());
}

export function taskUsesTool(task: Task, tool: ToolName): boolean {
  if ((task.steps || []).some((s) => s.tool === tool)) return true;
  return (task.subtasks || []).some((child) => taskUsesTool(child, tool));
}

export function matchesTask(task: Task, project: Project, filters: TaskFilters, now = new Date()): boolean {
  const q = (filters.q ?? "").trim().toLowerCase();
  if (q) {
    const hay = `${task.title} ${task.description} ${project.name} ${project.number}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (filters.project && filters.project !== "all") {
    if (project.number !== filters.project && project.id !== filters.project) return false;
  }
  if (filters.tool) {
    if (!taskUsesTool(task, filters.tool)) return false;
  }
  if (filters.date && filters.date !== "all") {
    if (!matchesDate(task.date, filters.date, now)) return false;
  }
  if (filters.person && filters.person !== "all") {
    if (task.assigneeId !== filters.person) return false;
  }
  return true;
}

export function groupMyWork(
  projects: Project[],
  userId: string,
  filters: TaskFilters,
  now = new Date(),
): { project: Project; tasks: Task[] }[] {
  const groups: { project: Project; tasks: Task[] }[] = [];
  for (const project of projects) {
    const mine = project.tasks.filter((t) => t.assigneeId === userId && !t.parentId);
    const shown = mine.filter((t) => matchesTask(t, project, { ...filters, person: undefined }, now));
    if (!shown.length) continue;
    groups.push({ project, tasks: shown });
  }
  return groups;
}

export function groupMyReviews(
  projects: Project[],
  userId: string,
): { project: Project; tasks: Task[] }[] {
  const groups: { project: Project; tasks: Task[] }[] = [];
  for (const project of projects) {
    const tasks: Task[] = [];
    walkTasks(project.tasks, (t) => {
      if (t.reviewerId === userId && t.reviewStatus === "pending") tasks.push(t);
    });
    if (tasks.length) groups.push({ project, tasks });
  }
  return groups;
}

export function isToolName(value: string): value is ToolName {
  return (
    value === "Email" ||
    value === "Bluebeam" ||
    value === "RISA" ||
    value === "Excel" ||
    value === "Hand Calc" ||
    value === "PDF Markup" ||
    value === "Call" ||
    value === "Site Visit"
  );
}

/** Move `draggedId` to sit before `beforeId`, or to the end if `beforeId` is null. */
export function moveIdBefore(ids: string[], draggedId: string, beforeId: string | null): string[] {
  if (draggedId === beforeId) return ids;
  if (!ids.includes(draggedId)) return ids;
  const next = ids.filter((id) => id !== draggedId);
  if (beforeId === null) return [...next, draggedId];
  const idx = next.indexOf(beforeId);
  if (idx < 0) return ids;
  next.splice(idx, 0, draggedId);
  return next;
}
