import type { ToolName } from "../types/loadpath";

export interface ToolDef {
  name: ToolName;
  icon: string;
}

export const TOOLS: ToolDef[] = [
  { name: "Email", icon: "ph-envelope-simple" },
  { name: "Bluebeam", icon: "ph-pen-nib" },
  { name: "RISA", icon: "ph-chart-line-up" },
  { name: "Excel", icon: "ph-table" },
  { name: "Hand Calc", icon: "ph-calculator" },
  { name: "PDF Markup", icon: "ph-file-pdf" },
  { name: "Call", icon: "ph-phone" },
  { name: "Site Visit", icon: "ph-hard-hat" },
];

export const TOOL_ICON: Record<ToolName, string> = Object.fromEntries(
  TOOLS.map((t) => [t.name, t.icon]),
) as Record<ToolName, string>;
