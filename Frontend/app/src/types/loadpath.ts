export type ProjectStatus = "active" | "reference" | "archived";
export type TaskStatus = "not-started" | "in-progress" | "complete";
export type ReviewStatus = "none" | "pending" | "changes_requested" | "approved";
export type ReviewEventType = "requested" | "approved" | "changes_requested" | "reset" | "cancelled";
export type ReviewDecision = "approved" | "changes_requested";
export type ToolName =
  | "Email"
  | "Bluebeam"
  | "RISA"
  | "Excel"
  | "Hand Calc"
  | "PDF Markup"
  | "Call"
  | "Site Visit";
export type UserRole = "engineer" | "reviewer" | "admin";
export type DateFilter = "all" | "this-week" | "this-month" | "earlier";
export type CreatedVia = "manual" | "draft_confirmed";

export interface User {
  id: string;
  name: string;
  email: string;
  initials: string;
  color: string;
  role: UserRole;
  title: string;
}

export interface StepReference {
  label: string;
  path: string;
}

export interface Step {
  id: string;
  taskId: string;
  tool: ToolName;
  timestamp: string;
  title: string;
  filePath?: string;
  summary?: string;
  reasoning?: string;
  timeSpentHrs?: number;
  thingsChanged?: string;
  correspondence?: string;
  screenshotName?: string;
  similarProjects: string[];
  createdVia: CreatedVia;
  references?: StepReference[];
  /** ISO datetime when the work was finished. Null means a planned/template stub. */
  completedAt: string | null;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  date: string;
  assigneeId: string;
  status: TaskStatus;
  parentId?: string | null;
  reviewerId?: string | null;
  reviewStatus: ReviewStatus;
  reviewRequestedAt?: string | null;
  reviewDecidedAt?: string | null;
  steps: Step[];
  subtasks?: Task[];
}

export interface Project {
  id: string;
  number: string;
  name: string;
  client: string;
  status: ProjectStatus;
  tasks: Task[];
}

export interface ReviewEvent {
  id: string;
  taskId: string;
  actorId: string;
  eventType: ReviewEventType;
  note?: string | null;
  createdAt: string;
}

export interface CreateTaskInput {
  projectId: string;
  title: string;
  description: string;
  date: string;
  assigneeId: string;
  templateId?: string;
  parentTaskId?: string;
}

export interface TemplateStep {
  tool: ToolName;
  title: string;
}

export interface TaskTemplate {
  id: string;
  name: string;
  taskTitle: string;
  taskDescription: string;
  steps: TemplateStep[];
  builtIn: boolean;
}

export interface CreateTemplateInput {
  name: string;
  taskTitle: string;
  taskDescription: string;
  steps: TemplateStep[];
}

export interface UpdateStepInput {
  tool?: ToolName;
  title?: string;
  filePath?: string | null;
  summary?: string | null;
  reasoning?: string | null;
  timeSpentHrs?: number | null;
  thingsChanged?: string | null;
  correspondence?: string | null;
  screenshotName?: string | null;
  similarProjects?: string[];
  references?: StepReference[];
  completedAt?: string | null;
}

export interface UpdateTaskInput {
  status?: TaskStatus;
  assigneeId?: string;
}

export interface CreateStepInput {
  taskId: string;
  tool: ToolName;
  title: string;
  timestamp?: string;
  filePath?: string;
  summary?: string;
  reasoning?: string;
  timeSpentHrs?: number;
  thingsChanged?: string;
  correspondence?: string;
  screenshotName?: string;
  similarProjects?: string[];
  references?: StepReference[];
}

export interface TaskFilters {
  q?: string;
  project?: string;
  tool?: ToolName | "";
  date?: DateFilter;
  person?: string;
}

export interface TimesheetRow {
  project: string;
  date: string;
  timeHrs: number;
  description: string;
}

export interface ExportTimesheetInput {
  date?: string;
}

export interface ExportConfig {
  timesheetPath: string;
  hasOpenaiKey: boolean;
}
