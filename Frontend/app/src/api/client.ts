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

export interface LoadpathApi {
  listProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project>;
  createTask(input: CreateTaskInput): Promise<Task>;
  updateTask(id: string, patch: UpdateTaskInput): Promise<Task>;
  deleteTask(id: string): Promise<void>;
  reorderSubtasks(parentId: string, orderedIds: string[]): Promise<Task>;
  reorderSteps(taskId: string, orderedIds: string[]): Promise<Task>;
  createStep(taskId: string, input: CreateStepInput): Promise<Step>;
  updateStep(id: string, patch: UpdateStepInput): Promise<Step>;
  deleteStep(id: string): Promise<void>;
  listTemplates(): Promise<TaskTemplate[]>;
  createTemplate(input: CreateTemplateInput): Promise<TaskTemplate>;
  deleteTemplate(id: string): Promise<void>;
  listUsers(): Promise<User[]>;
  listMyTasks(filters?: TaskFilters): Promise<{ project: Project; tasks: Task[] }[]>;
  requestReview(taskId: string, reviewerId: string): Promise<Task>;
  decideReview(taskId: string, decision: ReviewDecision, note?: string): Promise<Task>;
  cancelReview(taskId: string): Promise<Task>;
  listReviewEvents(taskId: string): Promise<ReviewEvent[]>;
  listMyReviews(): Promise<{ project: Project; tasks: Task[] }[]>;
  exportTimesheet(input?: ExportTimesheetInput): Promise<TimesheetRow[]>;
  getExportConfig(): Promise<ExportConfig>;
  currentUserId(): string;
}
