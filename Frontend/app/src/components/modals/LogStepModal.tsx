import { useState, type ChangeEvent } from "react";
import { Modal } from "./Modal";
import { Icon } from "../ui/Icon";
import { FilePicker } from "../ui/FilePicker";
import { RefMaterial } from "../ui/RefMaterial";
import { TOOLS } from "../../data/tools";
import type { StepReference, ToolName } from "../../types/loadpath";
import { findTask, useLoadpath } from "../../store/useLoadpath";

export function LogStepModal() {
  const { projects, modal, closeModal, createStep, pendingShot, setPendingShot } = useLoadpath();
  const preset = modal.type === "log-step" ? modal : { type: "log-step" as const };
  const [projectId, setProjectId] = useState(preset.projectId || projects[0]?.id || "");
  const [taskId, setTaskId] = useState(preset.taskId || "");
  const [tool, setTool] = useState<ToolName | "">("");
  const [title, setTitle] = useState("");
  const [reasoning, setReasoning] = useState("");
  const [filePath, setFilePath] = useState("");
  const [hours, setHours] = useState("");
  const [refs, setRefs] = useState<StepReference[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);

  const project = projects.find((p) => p.id === projectId) || projects[0];
  const lockedTask = preset.taskId ? findTask(projects, preset.taskId) : undefined;
  const tasks = (lockedTask ? [lockedTask.task] : project?.tasks) ?? [];
  const effectiveTaskId = lockedTask?.task.id || taskId || tasks[0]?.id || "";
  const targetTask = findTask(projects, effectiveTaskId);

  const titleHint =
    tool === "RISA" ? "RISA re-check, gridline C" : tool === "Email" ? "RFI-014 from architect" : "Short title";

  function pickShot(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setPendingShot({ url: String(r.result), name: f.name });
    r.readAsDataURL(f);
  }

  async function save() {
    if (!tool || !effectiveTaskId) return;
    await createStep(effectiveTaskId, {
      taskId: effectiveTaskId,
      tool,
      title: title.trim() || `${tool} step`,
      filePath: filePath || undefined,
      reasoning: reasoning || undefined,
      timeSpentHrs: hours ? parseFloat(hours) : undefined,
      screenshotName: pendingShot?.name,
      references: refs.filter((r) => r.path.trim()),
    });
  }

  return (
    <Modal onClose={closeModal} width="md">
      <div className="dialog-head">
        <span style={{ lineHeight: 1.25 }}>
          <span style={{ display: "block", font: "500 17px Inter, sans-serif", letterSpacing: "-0.015em" }}>
            Log a step
          </span>
          <span style={{ display: "block", fontSize: 11.5, color: "#8b8f9e" }}>
            {targetTask ? targetTask.task.title : "Choose where this lands as you go"}
          </span>
        </span>
        <button className="close-x" onClick={closeModal} aria-label="Close">
          <Icon name="ph-x" size={13} />
        </button>
      </div>
      <div className="dialog-body" style={{ gap: 15 }}>
        {!lockedTask && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label>
              <span className="field-label">Project</span>
              <select
                className="select"
                value={project?.id}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setTaskId("");
                }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number} — {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="field-label">Task</span>
              <select className="select" value={effectiveTaskId} onChange={(e) => setTaskId(e.target.value)}>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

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

        {tool ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <label>
              <span className="field-label">What did you do?</span>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={titleHint} />
            </label>
            <section className="reason-box" style={{ padding: "14px 16px" }}>
              <h5 style={{ marginBottom: 4 }}>
                <Icon name="ph-lightbulb-filament" fill />
                Critical decision &amp; reasoning
              </h5>
              <p style={{ margin: "0 0 8px", fontSize: 11.5, color: "#6b6f7e" }}>
                Why this call, what the alternative was, what you traded off.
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
              style={{ font: "500 12.5px Inter, sans-serif", color: "var(--color-accent)", alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 6 }}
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
                  {pendingShot ? (
                    <div className="shot-preview">
                      <div
                        style={{
                          width: "100%",
                          height: 200,
                          backgroundImage: `url(${pendingShot.url})`,
                          backgroundSize: "contain",
                          backgroundRepeat: "no-repeat",
                          backgroundPosition: "center",
                        }}
                      />
                      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderTop: "1px solid var(--color-border)" }}>
                        <span style={{ font: "400 11.5px ui-monospace, Menlo, monospace", color: "#6b6f7e" }}>
                          {pendingShot.name}
                        </span>
                        <button className="clear-btn" style={{ marginLeft: "auto" }} onClick={() => setPendingShot(null)}>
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
              <span style={{ fontSize: 11.5, color: "#9aa0b0" }}>
                {reasoning.trim() ? "Reasoning captured." : "Reasoning is the field reviewers read first."}
              </span>
              <button className="ghost-btn-neutral" style={{ marginLeft: "auto" }} onClick={closeModal}>
                Cancel
              </button>
              <button className="outline-btn" onClick={save}>
                Log step
              </button>
            </div>
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: 12.5, color: "#9aa0b0" }}>Pick the tool you were in. Everything else is two fields.</p>
        )}
      </div>
    </Modal>
  );
}
