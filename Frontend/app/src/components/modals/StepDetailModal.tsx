import { useState, type ChangeEvent } from "react";
import { Modal } from "./Modal";
import { Icon } from "../ui/Icon";
import { FilePicker } from "../ui/FilePicker";
import { RefMaterial } from "../ui/RefMaterial";
import { TOOLS, TOOL_ICON } from "../../data/tools";
import { fileName, formatDateTime, formatHours, nowIso } from "../../lib/format";
import { findStep, useLoadpath } from "../../store/useLoadpath";
import { useStepParam } from "../../hooks/useUrlFilters";
import type { Project, Step, StepReference, Task, ToolName, UpdateStepInput } from "../../types/loadpath";

export function StepDetailModal() {
  const { stepId, closeStep, setStep } = useStepParam();
  const projects = useLoadpath((s) => s.projects);
  if (!stepId) return null;
  const found = findStep(projects, stepId);
  if (!found) return null;
  return (
    <StepEditor
      key={found.step.id}
      project={found.project}
      task={found.task}
      step={found.step}
      index={found.index}
      closeStep={closeStep}
      setStep={setStep}
    />
  );
}

type StepEditorProps = {
  project: Project;
  task: Task;
  step: Step;
  index: number;
  closeStep: () => void;
  setStep: (id: string) => void;
};

function StepEditor({ project, task, step, index, closeStep, setStep }: StepEditorProps) {
  const updateStep = useLoadpath((s) => s.updateStep);
  const deleteStep = useLoadpath((s) => s.deleteStep);

  const [tool, setTool] = useState<ToolName>(step.tool);
  const [title, setTitle] = useState(step.title);
  const [reasoning, setReasoning] = useState(step.reasoning ?? "");
  const [filePath, setFilePath] = useState(step.filePath ?? "");
  const [hours, setHours] = useState(step.timeSpentHrs != null ? String(step.timeSpentHrs) : "");
  const [shotName, setShotName] = useState(step.screenshotName ?? "");
  const [shotUrl, setShotUrl] = useState<string | null>(null);
  const [refs, setRefs] = useState<StepReference[]>(step.references ?? []);
  const [moreOpen, setMoreOpen] = useState(Boolean(step.screenshotName || (step.references ?? []).length));
  const [saving, setSaving] = useState(false);

  const hasPrev = index > 0;
  const hasNext = index < task.steps.length - 1;
  const parsedHours = hours.trim() ? Number(hours) : null;

  const dirty =
    tool !== step.tool ||
    title !== step.title ||
    reasoning !== (step.reasoning ?? "") ||
    filePath !== (step.filePath ?? "") ||
    hours !== (step.timeSpentHrs != null ? String(step.timeSpentHrs) : "") ||
    shotName !== (step.screenshotName ?? "") ||
    JSON.stringify(refs) !== JSON.stringify(step.references ?? []);

  function collect(extra?: UpdateStepInput): UpdateStepInput {
    return {
      tool,
      title: title.trim() || step.title,
      filePath: filePath.trim() || null,
      reasoning: reasoning.trim() || null,
      timeSpentHrs: parsedHours != null && !Number.isNaN(parsedHours) ? parsedHours : null,
      screenshotName: shotName || null,
      references: refs.filter((r) => r.path.trim()),
      ...extra,
    };
  }

  function pickShot(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      setShotUrl(String(r.result));
      setShotName(f.name);
    };
    r.readAsDataURL(f);
  }

  function confirmLeave(): boolean {
    if (!dirty) return true;
    return window.confirm("Discard unsaved changes to this step?");
  }

  async function save(extra?: UpdateStepInput) {
    setSaving(true);
    try {
      await updateStep(step.id, collect(extra));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this step?")) return;
    closeStep();
    await deleteStep(step.id);
  }

  return (
    <Modal
      onClose={() => {
        if (confirmLeave()) closeStep();
      }}
      width="lg"
    >
      <div className="dialog-head">
        <span className={`chain-node${step.completedAt ? "" : " pending"}`} style={{ width: 36, height: 36 }}>
          <Icon name={TOOL_ICON[tool]} size={17} />
        </span>
        <span style={{ lineHeight: 1.25, minWidth: 0 }}>
          <span style={{ display: "block", font: "500 16px Inter, sans-serif", letterSpacing: "-0.01em" }}>
            {title.trim() || step.title}
          </span>
          <span style={{ display: "block", fontSize: 11.5, color: "#8b8f9e" }}>
            {project.number} · {task.title} · {tool}
          </span>
        </span>
        <button
          className="close-x"
          onClick={() => {
            if (confirmLeave()) closeStep();
          }}
          aria-label="Close"
        >
          <Icon name="ph-x" size={13} />
        </button>
      </div>
      <div className="dialog-body">
        <div className="chip-row">
          <span className="chip" style={{ fontFamily: "Inter, sans-serif", fontWeight: 500 }}>
            <Icon name="ph-clock" size={12} />
            {parsedHours != null && !Number.isNaN(parsedHours) ? formatHours(parsedHours) : "not logged"}
          </span>
          <span className="chip" style={{ fontFamily: "Inter, sans-serif", fontWeight: 500 }}>
            <Icon name={step.completedAt ? "ph-check-circle" : "ph-circle-dashed"} size={12} />
            {step.completedAt ? `Completed ${formatDateTime(step.completedAt)}` : "Not completed yet"}
          </span>
          {dirty && (
            <span className="chip" style={{ fontFamily: "Inter, sans-serif", color: "var(--color-accent)" }}>
              Unsaved
            </span>
          )}
        </div>

        <div>
          <div className="kicker" style={{ marginBottom: 8 }}>
            Tool
          </div>
          <div className="tool-grid">
            {TOOLS.map((tg) => (
              <button
                key={tg.name}
                className={`tool-pick${tool === tg.name ? " on" : ""}`}
                onClick={() => setTool(tg.name)}
                type="button"
              >
                <Icon name={tg.icon} fill={tool === tg.name} />
                <span>{tg.name}</span>
              </button>
            ))}
          </div>
        </div>

        <label>
          <span className="field-label">What did you do?</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>

        <section className="reason-box" style={{ padding: "14px 16px" }}>
          <h5 style={{ marginBottom: 4 }}>
            <Icon name="ph-lightbulb-filament" fill />
            Critical decision &amp; reasoning
          </h5>
          <p style={{ margin: "0 0 8px", fontSize: 11.5, color: "#6b6f7e" }}>
            Why this call, what the alternative was, what you traded off. Come back and add this anytime.
          </p>
          <textarea
            rows={4}
            className="textarea"
            value={reasoning}
            onChange={(e) => setReasoning(e.target.value)}
            placeholder="Upsized the beam because…"
            style={{
              font: "400 14.5px/1.6 Inter, sans-serif",
              color: "#2b2d38",
              background: "#fbfbfd",
              border: "1px solid #cfc9ec",
              borderRadius: 8,
              padding: "10px 11px",
            }}
          />
        </section>

        <FilePicker
          label="Main file"
          value={filePath}
          onChange={setFilePath}
          placeholder="C:\projects\220869\220869.rsm"
          title="Select main project file"
        />
        <label>
          <span className="field-label">Time spent (h)</span>
          <input className="input" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="1.25" style={{ maxWidth: 120 }} />
        </label>

        <button
          className="linkish"
          style={{
            font: "500 12.5px Inter, sans-serif",
            color: "var(--color-accent)",
            alignSelf: "flex-start",
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
          onClick={() => setMoreOpen((v) => !v)}
          type="button"
        >
          <Icon name={moreOpen ? "ph-caret-up" : "ph-caret-down"} size={12} />
          {moreOpen ? "Hide screenshot and references" : "Add screenshot and references"}
        </button>

        {moreOpen && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, borderTop: "1px solid var(--color-border)", paddingTop: 14 }}>
            <div>
              <span className="field-label">Screenshot</span>
              {shotName ? (
                <div className="shot-preview">
                  {shotUrl ? (
                    <div
                      style={{
                        width: "100%",
                        height: 160,
                        backgroundImage: `url(${shotUrl})`,
                        backgroundSize: "contain",
                        backgroundRepeat: "no-repeat",
                        backgroundPosition: "center",
                      }}
                    />
                  ) : (
                    <div className="shot-ph dots">
                      <Icon name="ph-image" size={22} />
                      <span style={{ font: "400 11.5px ui-monospace, Menlo, monospace", color: "#9aa0b0" }}>
                        {fileName(shotName)}
                      </span>
                    </div>
                  )}
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderTop: "1px solid var(--color-border)" }}>
                    <span style={{ font: "400 11.5px ui-monospace, Menlo, monospace", color: "#6b6f7e" }}>{fileName(shotName)}</span>
                    <button
                      className="clear-btn"
                      style={{ marginLeft: "auto" }}
                      onClick={() => {
                        setShotName("");
                        setShotUrl(null);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <label className="shot-drop dots">
                  <Icon name="ph-upload-simple" size={19} />
                  <span style={{ fontSize: 12, color: "#6b6f7e" }}>Drop or choose a screenshot</span>
                  <input type="file" accept="image/*" onChange={pickShot} style={{ display: "none" }} />
                </label>
              )}
            </div>
            <RefMaterial refs={refs} onChange={setRefs} />
          </div>
        )}

        <div className="dialog-actions">
          {hasPrev && (
            <button
              className="ghost-btn-neutral"
              onClick={() => {
                if (confirmLeave()) setStep(task.steps[index - 1].id);
              }}
            >
              <Icon name="ph-arrow-left" size={12} /> {task.steps[index - 1].tool}
            </button>
          )}
          {hasNext && (
            <button
              className="ghost-btn-neutral"
              onClick={() => {
                if (confirmLeave()) setStep(task.steps[index + 1].id);
              }}
            >
              {task.steps[index + 1].tool} <Icon name="ph-arrow-right" size={12} />
            </button>
          )}
          <span style={{ marginLeft: "auto", fontSize: 11.5, color: "#9aa0b0" }}>
            Step {index + 1} of {task.steps.length}
          </span>
          <button className="ghost-btn-neutral" onClick={() => void remove()}>
            Delete
          </button>
          {!step.completedAt && (
            <button className="ghost-btn-neutral" disabled={saving} onClick={() => void save({ completedAt: nowIso() })}>
              Mark complete
            </button>
          )}
          <button className="outline-btn" disabled={saving || !dirty} onClick={() => void save()}>
            Save
          </button>
        </div>
      </div>
    </Modal>
  );
}
