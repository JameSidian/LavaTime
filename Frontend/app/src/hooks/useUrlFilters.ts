import { useSearchParams } from "react-router-dom";
import type { DateFilter, ToolName } from "../types/loadpath";
import { isToolName } from "../lib/filters";

export interface UrlFilters {
  q: string;
  project: string;
  tool: ToolName | "";
  date: DateFilter;
  person: string;
}

const DEFAULTS: UrlFilters = {
  q: "",
  project: "all",
  tool: "",
  date: "all",
  person: "all",
};

function parseDate(value: string | null): DateFilter {
  if (value === "this-week" || value === "this-month" || value === "earlier") return value;
  return "all";
}

export function useUrlFilters() {
  const [params, setParams] = useSearchParams();

  const filters: UrlFilters = {
    q: params.get("q") ?? "",
    project: params.get("project") ?? "all",
    tool: (() => {
      const t = params.get("tool");
      return t && isToolName(t) ? t : "";
    })(),
    date: parseDate(params.get("date")),
    person: params.get("person") ?? "all",
  };

  function patch(next: Partial<UrlFilters>) {
    const merged = { ...filters, ...next };
    const nextParams = new URLSearchParams(params);
    (["q", "project", "tool", "date", "person"] as const).forEach((key) => {
      const value = merged[key];
      if (!value || value === DEFAULTS[key]) nextParams.delete(key);
      else nextParams.set(key, value);
    });
    setParams(nextParams, { replace: true });
  }

  function clear() {
    const nextParams = new URLSearchParams(params);
    ["q", "project", "tool", "date", "person"].forEach((key) => nextParams.delete(key));
    setParams(nextParams, { replace: true });
  }

  const active =
    Boolean(filters.q) ||
    filters.project !== "all" ||
    Boolean(filters.tool) ||
    filters.date !== "all" ||
    filters.person !== "all";

  return { filters, patch, clear, active, params, setParams };
}

export function useStepParam() {
  const [params, setParams] = useSearchParams();
  const stepId = params.get("step");
  function openStep(id: string) {
    const next = new URLSearchParams(params);
    next.set("step", id);
    setParams(next);
  }
  function closeStep() {
    const next = new URLSearchParams(params);
    next.delete("step");
    setParams(next);
  }
  function setStep(id: string) {
    const next = new URLSearchParams(params);
    next.set("step", id);
    setParams(next, { replace: true });
  }
  return { stepId, openStep, closeStep, setStep };
}
