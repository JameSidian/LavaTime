import { create } from "zustand";
import type { LoadpathApi } from "../api/client";
import { mockApi } from "../api/mock";
import type {
  CreateStepInput,
  CreateTaskInput,
  CreateTemplateInput,
  Project,
  ReviewDecision,
  Step,
  Task,
  TaskTemplate,
  UpdateStepInput,
  UpdateTaskInput,
  User,
} from "../types/loadpath";
import { findTaskInTree } from "../lib/filters";
import { nowIso } from "../lib/format";

let api: LoadpathApi = mockApi;

export function setApi(next: LoadpathApi): void {
  api = next;
}

export function getApi(): LoadpathApi {
  return api;
}

export type ModalState =
  | { type: "closed" }
  | { type: "add-task" }
  | { type: "log-step"; taskId?: string; projectId?: string }
  | { type: "reassign"; taskId: string }
  | { type: "request-review"; taskId: string }
  | { type: "decide-review"; taskId: string }
  | { type: "export-timesheet" }
  | { type: "add-subtask"; parentTaskId: string };

interface LoadpathState {
  projects: Project[];
  templates: TaskTemplate[];
  users: User[];
  currentUserId: string;
  loading: boolean;
  toast: string;
  modal: ModalState;
  pendingShot: { url: string; name: string } | null;
  expandedTaskId: string | null;
  load: () => Promise<void>;
  createTask: (input: CreateTaskInput) => Promise<void>;
  updateTask: (id: string, patch: UpdateTaskInput) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  reorderSubtasks: (parentId: string, orderedIds: string[]) => Promise<void>;
  reorderSteps: (taskId: string, orderedIds: string[]) => Promise<void>;
  requestReview: (taskId: string, reviewerId: string) => Promise<void>;
  decideReview: (taskId: string, decision: ReviewDecision, note?: string) => Promise<void>;
  cancelReview: (taskId: string) => Promise<void>;
  createStep: (taskId: string, input: CreateStepInput) => Promise<Step>;
  updateStep: (id: string, patch: UpdateStepInput) => Promise<void>;
  completeStep: (id: string) => Promise<void>;
  deleteStep: (id: string) => Promise<void>;
  createTemplate: (input: CreateTemplateInput) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  flash: (msg: string) => void;
  openModal: (modal: ModalState) => void;
  closeModal: () => void;
  setPendingShot: (shot: { url: string; name: string } | null) => void;
  setExpandedTaskId: (id: string | null) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useLoadpath = create<LoadpathState>((set, get) => ({
  projects: [],
  templates: [],
  users: [],
  currentUserId: "",
  loading: false,
  toast: "",
  modal: { type: "closed" },
  pendingShot: null,
  expandedTaskId: null,

  async load() {
    set({ loading: true });
    const [projects, users, templates] = await Promise.all([
      api.listProjects(),
      api.listUsers(),
      api.listTemplates(),
    ]);
    set({ projects, users, templates, currentUserId: api.currentUserId(), loading: false });
  },

  async createTask(input: CreateTaskInput) {
    await api.createTask(input);
    const projects = await api.listProjects();
    set({ projects, modal: { type: "closed" } });
    get().flash(input.parentTaskId ? "Subtask added" : input.templateId ? "Task added from template" : "Task added");
  },

  async updateTask(id: string, patch: UpdateTaskInput) {
    await api.updateTask(id, patch);
    const projects = await api.listProjects();
    set({ projects, modal: { type: "closed" } });
  },

  async deleteTask(id: string) {
    await api.deleteTask(id);
    const projects = await api.listProjects();
    set({ projects });
    get().flash("Task deleted");
  },

  async reorderSubtasks(parentId: string, orderedIds: string[]) {
    await api.reorderSubtasks(parentId, orderedIds);
    const projects = await api.listProjects();
    set({ projects });
  },

  async reorderSteps(taskId: string, orderedIds: string[]) {
    await api.reorderSteps(taskId, orderedIds);
    const projects = await api.listProjects();
    set({ projects });
  },

  async requestReview(taskId: string, reviewerId: string) {
    await api.requestReview(taskId, reviewerId);
    const projects = await api.listProjects();
    set({ projects, modal: { type: "closed" } });
    get().flash("Sent for review");
  },

  async decideReview(taskId: string, decision: ReviewDecision, note?: string) {
    await api.decideReview(taskId, decision, note);
    const projects = await api.listProjects();
    set({ projects, modal: { type: "closed" } });
    get().flash(decision === "approved" ? "Approved" : "Changes requested");
  },

  async cancelReview(taskId: string) {
    await api.cancelReview(taskId);
    const projects = await api.listProjects();
    set({ projects, modal: { type: "closed" } });
    get().flash("Review cancelled");
  },

  async createStep(taskId: string, input: CreateStepInput) {
    const step = await api.createStep(taskId, input);
    const projects = await api.listProjects();
    set({ projects, modal: { type: "closed" }, pendingShot: null });
    get().flash("Step logged");
    return step;
  },

  async updateStep(id: string, patch: UpdateStepInput) {
    await api.updateStep(id, patch);
    const projects = await api.listProjects();
    set({ projects });
    get().flash(patch.completedAt ? "Step marked complete" : "Step saved");
  },

  async completeStep(id: string) {
    await get().updateStep(id, { completedAt: nowIso() });
  },

  async deleteStep(id: string) {
    await api.deleteStep(id);
    const projects = await api.listProjects();
    set({ projects });
    get().flash("Step deleted");
  },

  async createTemplate(input: CreateTemplateInput) {
    await api.createTemplate(input);
    const templates = await api.listTemplates();
    set({ templates });
    get().flash("Template saved");
  },

  async deleteTemplate(id: string) {
    await api.deleteTemplate(id);
    const templates = await api.listTemplates();
    set({ templates });
    get().flash("Template deleted");
  },

  flash(msg: string) {
    set({ toast: msg });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: "" }), 2400);
  },

  openModal(modal) {
    set({ modal });
  },

  closeModal() {
    set({ modal: { type: "closed" }, pendingShot: null });
  },

  setPendingShot(shot) {
    set({ pendingShot: shot });
  },

  setExpandedTaskId(id) {
    set({ expandedTaskId: id });
  },
}));

export function findTask(
  projects: Project[],
  taskId: string,
): { project: Project; task: Task } | undefined {
  for (const project of projects) {
    const task = findTaskInTree(project.tasks, taskId);
    if (task) return { project, task };
  }
  return undefined;
}

export function findStep(
  projects: Project[],
  stepId: string,
): { project: Project; task: Task; step: Step; index: number } | undefined {
  for (const project of projects) {
    const stack = [...project.tasks];
    while (stack.length) {
      const task = stack.pop()!;
      const index = task.steps.findIndex((s) => s.id === stepId);
      if (index >= 0) return { project, task, step: task.steps[index], index };
      if (task.subtasks?.length) stack.push(...task.subtasks);
    }
  }
  return undefined;
}

export function userById(users: User[], id: string): User | undefined {
  return users.find((u) => u.id === id);
}
