import type { TaskTemplate } from "../types/loadpath";

export const GRAVITY_TEMPLATE_ID = "tpl-gravity-design";

export const GRAVITY_TEMPLATE: TaskTemplate = {
  id: GRAVITY_TEMPLATE_ID,
  name: "Gravity design",
  taskTitle: "Gravity design",
  taskDescription:
    "Determine governing beams, build the analysis model, run spreadsheet checks, and mark up the drawings.",
  builtIn: true,
  steps: [
    { tool: "Bluebeam", title: "Determine worst case beams" },
    { tool: "RISA", title: "Build the analysis model" },
    { tool: "Excel", title: "Run Excel checks" },
    { tool: "Bluebeam", title: "Markup Bluebeam file" },
  ],
};

export const BUILT_IN_TEMPLATES: TaskTemplate[] = [GRAVITY_TEMPLATE];
