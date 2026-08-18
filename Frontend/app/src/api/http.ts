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
  TimesheetRow,
  ExportConfig,
  ExportTimesheetInput,
  UpdateStepInput,
  UpdateTaskInput,
  User,
} from "../types/loadpath";
import { CURRENT_USER_ID } from "../data/users";
import { groupMyWork } from "../lib/filters";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const httpApi: LoadpathApi = {
  currentUserId() {
    return CURRENT_USER_ID;
  },

  listProjects() {
    return request<Project[]>("/api/projects");
  },

  getProject(id: string) {
    return request<Project>(`/api/projects/${id}`);
  },

  createTask(input: CreateTaskInput) {
    return request<Task>(`/api/projects/${input.projectId}/tasks`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateTask(id: string, patch: UpdateTaskInput) {
    return request<Task>(`/api/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },

  deleteTask(id: string) {
    return request<void>(`/api/tasks/${id}`, { method: "DELETE" });
  },

  reorderSubtasks(parentId: string, orderedIds: string[]) {
    return request<Task>(`/api/tasks/${parentId}/subtasks/reorder`, {
      method: "POST",
      body: JSON.stringify({ orderedIds }),
    });
  },

  reorderSteps(taskId: string, orderedIds: string[]) {
    return request<Task>(`/api/tasks/${taskId}/steps/reorder`, {
      method: "POST",
      body: JSON.stringify({ orderedIds }),
    });
  },

  createStep(taskId: string, input: CreateStepInput) {
    return request<Step>(`/api/tasks/${taskId}/steps`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateStep(id: string, patch: UpdateStepInput) {
    return request<Step>(`/api/steps/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },

  deleteStep(id: string) {
    return request<void>(`/api/steps/${id}`, { method: "DELETE" });
  },

  listTemplates() {
    return request<TaskTemplate[]>("/api/templates");
  },

  createTemplate(input: CreateTemplateInput) {
    return request<TaskTemplate>("/api/templates", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  deleteTemplate(id: string) {
    return request<void>(`/api/templates/${id}`, { method: "DELETE" });
  },

  listUsers() {
    return request<User[]>("/api/users");
  },

  async listMyTasks(filters?: TaskFilters) {
    const params = new URLSearchParams();
    if (filters?.q) params.set("q", filters.q);
    if (filters?.project && filters.project !== "all") params.set("project", filters.project);
    if (filters?.tool) params.set("tool", filters.tool);
    if (filters?.date && filters.date !== "all") params.set("date_range", filters.date);
    const qs = params.toString();
    try {
      return await request<{ project: Project; tasks: Task[] }[]>(
        `/api/me/tasks${qs ? `?${qs}` : ""}`,
      );
    } catch {
      const projects = await request<Project[]>("/api/projects");
      return groupMyWork(projects, CURRENT_USER_ID, filters ?? {});
    }
  },

  requestReview(taskId: string, reviewerId: string) {
    return request<Task>(`/api/tasks/${taskId}/review/request`, {
      method: "POST",
      body: JSON.stringify({ reviewerId }),
    });
  },

  decideReview(taskId: string, decision: ReviewDecision, note?: string) {
    return request<Task>(`/api/tasks/${taskId}/review/decision`, {
      method: "POST",
      body: JSON.stringify({ decision, note }),
    });
  },

  cancelReview(taskId: string) {
    return request<Task>(`/api/tasks/${taskId}/review/cancel`, { method: "POST" });
  },

  listReviewEvents(taskId: string) {
    return request<ReviewEvent[]>(`/api/tasks/${taskId}/review/events`);
  },

  listMyReviews() {
    return request<{ project: Project; tasks: Task[] }[]>("/api/me/reviews");
  },

  exportTimesheet(input?: ExportTimesheetInput) {
    return request<TimesheetRow[]>("/api/export/timesheet", {
      method: "POST",
      body: JSON.stringify(input ?? {}),
    });
  },

  getExportConfig() {
    return request<ExportConfig>("/api/export/config");
  },
};
