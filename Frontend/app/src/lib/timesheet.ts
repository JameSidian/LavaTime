import { hoursOf } from "./filters";
import type { Task, TimesheetRow } from "../types/loadpath";

export function fallbackTimesheetDescription(task: Task): string {
  const parts: string[] = [];
  if (task.title.trim()) parts.push(task.title.trim());
  for (const step of task.steps) {
    const bits = [step.title, step.reasoning, step.summary, step.thingsChanged].filter(
      (v) => v && v.trim(),
    );
    if (bits.length) parts.push(bits.join(" — "));
  }
  return parts.join(". ").replace(/\s+/g, " ").trim().slice(0, 200) || "Engineering work";
}

export function hoursOfTask(task: Task): number {
  return Math.round(hoursOf(task) * 100) / 100;
}

export function tasksToTimesheetRows(
  items: { projectNumber: string; task: Task }[],
): TimesheetRow[] {
  return items.map(({ projectNumber, task }) => ({
    project: projectNumber,
    date: task.date,
    timeHrs: hoursOfTask(task),
    description: fallbackTimesheetDescription(task),
  }));
}
