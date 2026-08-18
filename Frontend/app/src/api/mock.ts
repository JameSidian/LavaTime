import type { LoadpathApi } from "./client";
import type {
  CreateStepInput,
  CreateTaskInput,
  CreateTemplateInput,
  Project,
  ReviewDecision,
  ReviewEvent,
  Step,
  Task,
  TaskFilters,
  TaskTemplate,
  UpdateStepInput,
  UpdateTaskInput,
} from "../types/loadpath";
import { SEED_PROJECTS } from "../data/seed";
import { BUILT_IN_TEMPLATES } from "../data/templates";
import { CURRENT_USER_ID, USERS } from "../data/users";
import { groupMyReviews, groupMyWork, leafTasks, taskStatusFromTask } from "../lib/filters";
import { nowIso, todayDateIso } from "../lib/format";
import { newId } from "../lib/ids";
import { tasksToTimesheetRows } from "../lib/timesheet";

const STORAGE_KEY = "loadpath.projects.v1";
const TEMPLATE_KEY = "loadpath.templates.v1";

function clone<T>(value: T): T {
  return structuredClone(value);
}

function normalizeStep(s: Step): Step {
  return {
    ...s,
    similarProjects: s.similarProjects ?? [],
    completedAt: s.completedAt === undefined ? s.timestamp : s.completedAt,
  };
}

function normalizeTask(t: Task): Task {
  const subtasks = (t.subtasks ?? []).map(normalizeTask);
  const steps = (t.steps ?? []).map(normalizeStep);
  const next: Task = {
    ...t,
    parentId: t.parentId ?? null,
    reviewerId: t.reviewerId ?? null,
    reviewStatus: t.reviewStatus ?? "none",
    reviewRequestedAt: t.reviewRequestedAt ?? null,
    reviewDecidedAt: t.reviewDecidedAt ?? null,
    steps,
    subtasks,
  };
  next.status = taskStatusFromTask(next);
  return next;
}

function normalizeProjects(projects: Project[]): Project[] {
  return projects.map((p) => ({
    ...p,
    tasks: p.tasks.filter((t) => !t.parentId).map(normalizeTask),
  }));
}

function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const projects = normalizeProjects(JSON.parse(raw) as Project[]);
      saveProjects(projects);
      return projects;
    }
  } catch {
    /* ignore corrupt storage */
  }
  const seed = normalizeProjects(clone(SEED_PROJECTS));
  saveProjects(seed);
  return seed;
}

function saveProjects(projects: Project[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    /* quota — skip persist */
  }
}

function loadUserTemplates(): TaskTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATE_KEY);
    if (raw) return JSON.parse(raw) as TaskTemplate[];
  } catch {
    /* ignore */
  }
  return [];
}

function saveUserTemplates(templates: TaskTemplate[]): void {
  try {
    localStorage.setItem(TEMPLATE_KEY, JSON.stringify(templates.filter((t) => !t.builtIn)));
  } catch {
    /* quota */
  }
}

function findTask(projects: Project[], taskId: string): { project: Project; task: Task; parent?: Task } {
  for (const project of projects) {
    const roots = project.tasks;
    const top = roots.find((t) => t.id === taskId);
    if (top) return { project, task: top };
    for (const root of roots) {
      const child = (root.subtasks ?? []).find((t) => t.id === taskId);
      if (child) return { project, task: child, parent: root };
    }
  }
  throw new Error(`Task not found: ${taskId}`);
}

function findStep(projects: Project[], stepId: string): { task: Task; step: Step; index: number; parent?: Task } {
  for (const project of projects) {
    let found: { task: Task; step: Step; index: number; parent?: Task } | undefined;
    walkWithParent(project.tasks, undefined, (task, parent) => {
      if (found) return;
      const index = task.steps.findIndex((s) => s.id === stepId);
      if (index >= 0) found = { task, step: task.steps[index], index, parent };
    });
    if (found) return found;
  }
  throw new Error(`Step not found: ${stepId}`);
}

function walkWithParent(tasks: Task[], parent: Task | undefined, visit: (task: Task, parent?: Task) => void): void {
  for (const task of tasks) {
    visit(task, parent);
    if (task.subtasks?.length) walkWithParent(task.subtasks, task, visit);
  }
}

function syncAlong(task: Task, parent?: Task): void {
  task.status = taskStatusFromTask(task);
  if (parent) parent.status = taskStatusFromTask(parent);
}

export function createMockApi(initial?: Project[]): LoadpathApi {
  let projects = initial
    ? normalizeProjects(clone(initial))
    : typeof localStorage === "undefined"
      ? normalizeProjects(clone(SEED_PROJECTS))
      : loadProjects();
  let userTemplates: TaskTemplate[] =
    typeof localStorage === "undefined" ? [] : loadUserTemplates();
  const reviewEvents: ReviewEvent[] = [];

  const persist = () => {
    if (typeof localStorage !== "undefined") saveProjects(projects);
  };
  const persistTemplates = () => {
    if (typeof localStorage !== "undefined") saveUserTemplates(userTemplates);
  };
  const allTemplates = () => [...BUILT_IN_TEMPLATES, ...userTemplates];

  function logReview(taskId: string, eventType: ReviewEvent["eventType"], note?: string | null) {
    reviewEvents.push({
      id: newId("re"),
      taskId,
      actorId: CURRENT_USER_ID,
      eventType,
      note: note ?? null,
      createdAt: nowIso(),
    });
  }

  function resetIfApproved(task: Task | undefined) {
    if (!task || task.reviewStatus !== "approved") return;
    task.reviewStatus = "none";
    task.reviewRequestedAt = null;
    task.reviewDecidedAt = null;
    logReview(task.id, "reset");
  }

  function cascadeApprove(task: Task, decidedAt: string) {
    for (const child of task.subtasks ?? []) {
      child.reviewStatus = "approved";
      child.reviewDecidedAt = decidedAt;
      cascadeApprove(child, decidedAt);
    }
  }

  return {
    currentUserId() {
      return CURRENT_USER_ID;
    },

    async listProjects() {
      return clone(projects);
    },

    async getProject(id: string) {
      const project = projects.find((p) => p.id === id || p.number === id);
      if (!project) throw new Error(`Project not found: ${id}`);
      return clone(project);
    },

    async createTask(input: CreateTaskInput) {
      const project = projects.find((p) => p.id === input.projectId || p.number === input.projectId);
      if (!project) throw new Error(`Project not found: ${input.projectId}`);
      const tpl = input.templateId ? allTemplates().find((t) => t.id === input.templateId) : undefined;
      let parent: Task | undefined;
      if (input.parentTaskId) {
        const found = findTask(projects, input.parentTaskId);
        parent = found.task;
        if (parent.parentId) throw new Error("Subtasks cannot contain other subtasks");
        if (parent.steps.length) throw new Error("This task already has steps. Log more steps, or start a new task.");
        if (input.templateId) throw new Error("Templates can only be applied to top-level tasks");
      }
      const taskId = newId("t");
      const subtasks: Task[] = (parent ? [] : (tpl?.steps ?? [])).map((s) => ({
        id: newId("t"),
        projectId: project.id,
        title: s.title,
        description: "",
        date: input.date,
        assigneeId: input.assigneeId,
        status: "not-started" as const,
        parentId: taskId,
        reviewStatus: "none" as const,
        steps: [],
        subtasks: [],
      }));
      const task: Task = {
        id: taskId,
        projectId: project.id,
        title: input.title.trim() || tpl?.taskTitle || "Untitled task",
        description: input.description || tpl?.taskDescription || "",
        date: input.date,
        assigneeId: input.assigneeId,
        status: "not-started",
        parentId: parent?.id ?? null,
        reviewStatus: "none",
        steps: [],
        subtasks,
      };
      if (parent) {
        parent.subtasks = [...(parent.subtasks ?? []), task];
        parent.status = taskStatusFromTask(parent);
      } else {
        project.tasks = [task, ...project.tasks];
      }
      persist();
      return clone(task);
    },

    async updateTask(id: string, patch: UpdateTaskInput) {
      const found = findTask(projects, id);
      if (patch.status) found.task.status = patch.status;
      if (patch.assigneeId) found.task.assigneeId = patch.assigneeId;
      if (patch.status && found.task.status !== "complete") resetIfApproved(found.task);
      persist();
      return clone(found.task);
    },

    async deleteTask(id: string) {
      const found = findTask(projects, id);
      if (found.parent) {
        found.parent.subtasks = (found.parent.subtasks ?? []).filter((t) => t.id !== id);
        found.parent.status = taskStatusFromTask(found.parent);
        resetIfApproved(found.parent);
      } else {
        found.project.tasks = found.project.tasks.filter((t) => t.id !== id);
      }
      persist();
    },

    async reorderSubtasks(parentId: string, orderedIds: string[]) {
      const found = findTask(projects, parentId);
      const children = found.task.subtasks ?? [];
      const current = children.map((t) => t.id);
      if (
        current.length === 0 ||
        orderedIds.length !== current.length ||
        new Set(orderedIds).size !== current.length ||
        orderedIds.some((id) => !current.includes(id))
      ) {
        throw new Error("orderedIds must match the current subtasks");
      }
      const byId = new Map(children.map((t) => [t.id, t]));
      found.task.subtasks = orderedIds.map((id) => byId.get(id)!);
      persist();
      return clone(found.task);
    },

    async reorderSteps(taskId: string, orderedIds: string[]) {
      const found = findTask(projects, taskId);
      const current = found.task.steps.map((s) => s.id);
      if (
        current.length === 0 ||
        orderedIds.length !== current.length ||
        new Set(orderedIds).size !== current.length ||
        orderedIds.some((id) => !current.includes(id))
      ) {
        throw new Error("orderedIds must match the current steps");
      }
      const byId = new Map(found.task.steps.map((s) => [s.id, s]));
      found.task.steps = orderedIds.map((id) => byId.get(id)!);
      persist();
      return clone(found.task);
    },

    async createStep(taskId: string, input: CreateStepInput) {
      const found = findTask(projects, taskId);
      if (found.task.subtasks?.length) throw new Error("This is a container task. Log steps on a subtask.");
      const stamp = input.timestamp || nowIso();
      const created: Step = {
        id: newId("s"),
        taskId: found.task.id,
        tool: input.tool,
        timestamp: stamp,
        title: input.title.trim() || `${input.tool} step`,
        filePath: input.filePath || undefined,
        summary: input.summary || undefined,
        reasoning: input.reasoning || undefined,
        timeSpentHrs: input.timeSpentHrs,
        thingsChanged: input.thingsChanged || undefined,
        correspondence: input.correspondence || undefined,
        screenshotName: input.screenshotName || undefined,
        similarProjects: input.similarProjects ?? [],
        references: input.references ?? [],
        createdVia: "manual",
        completedAt: stamp,
      };
      found.task.steps = [...found.task.steps, created];
      syncAlong(found.task, found.parent);
      resetIfApproved(found.task);
      resetIfApproved(found.parent);
      persist();
      return clone(created);
    },

    async updateStep(id: string, patch: UpdateStepInput) {
      const found = findStep(projects, id);
      if (patch.tool !== undefined) found.step.tool = patch.tool;
      if (patch.title !== undefined) found.step.title = patch.title.trim() || found.step.title;
      if (patch.filePath !== undefined) found.step.filePath = patch.filePath || undefined;
      if (patch.summary !== undefined) found.step.summary = patch.summary || undefined;
      if (patch.reasoning !== undefined) found.step.reasoning = patch.reasoning || undefined;
      if (patch.timeSpentHrs !== undefined) found.step.timeSpentHrs = patch.timeSpentHrs ?? undefined;
      if (patch.thingsChanged !== undefined) found.step.thingsChanged = patch.thingsChanged || undefined;
      if (patch.correspondence !== undefined) found.step.correspondence = patch.correspondence || undefined;
      if (patch.screenshotName !== undefined) found.step.screenshotName = patch.screenshotName || undefined;
      if (patch.similarProjects !== undefined) found.step.similarProjects = patch.similarProjects;
      if (patch.references !== undefined) found.step.references = patch.references;
      if (patch.completedAt !== undefined) found.step.completedAt = patch.completedAt;
      syncAlong(found.task, found.parent);
      resetIfApproved(found.task);
      resetIfApproved(found.parent);
      persist();
      return clone(found.step);
    },

    async deleteStep(id: string) {
      const found = findStep(projects, id);
      found.task.steps = found.task.steps.filter((s) => s.id !== id);
      syncAlong(found.task, found.parent);
      resetIfApproved(found.task);
      resetIfApproved(found.parent);
      persist();
    },

    async listTemplates() {
      return clone(allTemplates());
    },

    async createTemplate(input: CreateTemplateInput) {
      const created: TaskTemplate = {
        id: newId("tpl"),
        name: input.name.trim() || "Untitled template",
        taskTitle: input.taskTitle.trim() || input.name.trim() || "Untitled task",
        taskDescription: input.taskDescription,
        steps: input.steps.filter((s) => s.title.trim()),
        builtIn: false,
      };
      userTemplates = [...userTemplates, created];
      persistTemplates();
      return clone(created);
    },

    async deleteTemplate(id: string) {
      const builtIn = BUILT_IN_TEMPLATES.some((t) => t.id === id);
      if (builtIn) throw new Error("Cannot delete a built-in template");
      userTemplates = userTemplates.filter((t) => t.id !== id);
      persistTemplates();
    },

    async listUsers() {
      return clone(USERS);
    },

    async listMyTasks(filters?: TaskFilters) {
      return clone(groupMyWork(projects, CURRENT_USER_ID, filters ?? {}));
    },

    async requestReview(taskId: string, reviewerId: string) {
      const found = findTask(projects, taskId);
      if (found.task.status !== "complete") {
        throw new Error("Task must be complete before requesting review");
      }
      if (found.task.reviewStatus !== "none" && found.task.reviewStatus !== "changes_requested") {
        throw new Error("Review can only be requested from none or changes_requested");
      }
      if (!USERS.some((u) => u.id === reviewerId)) throw new Error("Unknown reviewer");
      const stamp = nowIso();
      found.task.reviewerId = reviewerId;
      found.task.reviewStatus = "pending";
      found.task.reviewRequestedAt = stamp;
      found.task.reviewDecidedAt = null;
      logReview(found.task.id, "requested");
      persist();
      return clone(found.task);
    },

    async decideReview(taskId: string, decision: ReviewDecision, note?: string) {
      const found = findTask(projects, taskId);
      if (found.task.reviewStatus !== "pending") throw new Error("Review is not pending");
      const trimmed = note?.trim() || undefined;
      if (decision === "changes_requested" && !trimmed) {
        throw new Error("A note is required when requesting changes");
      }
      const stamp = nowIso();
      found.task.reviewStatus = decision;
      found.task.reviewDecidedAt = stamp;
      if (decision === "approved") cascadeApprove(found.task, stamp);
      logReview(found.task.id, decision, trimmed ?? null);
      persist();
      return clone(found.task);
    },

    async cancelReview(taskId: string) {
      const found = findTask(projects, taskId);
      if (found.task.reviewStatus !== "pending") throw new Error("Review is not pending");
      found.task.reviewStatus = "none";
      found.task.reviewRequestedAt = null;
      found.task.reviewDecidedAt = null;
      logReview(found.task.id, "cancelled");
      persist();
      return clone(found.task);
    },

    async listReviewEvents(taskId: string) {
      findTask(projects, taskId);
      return clone(reviewEvents.filter((e) => e.taskId === taskId));
    },

    async listMyReviews() {
      return clone(groupMyReviews(projects, CURRENT_USER_ID));
    },

    async exportTimesheet(input) {
      const day = input?.date || todayDateIso();
      const items: { projectNumber: string; task: Task }[] = [];
      for (const project of projects) {
        for (const root of project.tasks) {
          if (root.assigneeId !== CURRENT_USER_ID) continue;
          for (const leaf of leafTasks(root)) {
            if (leaf.assigneeId !== CURRENT_USER_ID) continue;
            if (day && leaf.date !== day) continue;
            items.push({ projectNumber: project.number, task: leaf });
          }
        }
      }
      items.sort((a, b) => a.projectNumber.localeCompare(b.projectNumber) || a.task.title.localeCompare(b.task.title));
      return tasksToTimesheetRows(items);
    },

    async getExportConfig() {
      return {
        timesheetPath: "C:\\Users\\shine\\OneDrive\\Desktop\\LocalAgentTest\\Timesheet.xlsx",
        hasOpenaiKey: false,
      };
    },
  };
}

export const mockApi: LoadpathApi = createMockApi();
