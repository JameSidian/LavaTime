import { useState } from "react";
import { Icon } from "../components/ui/Icon";
import { TOOLS, TOOL_ICON } from "../data/tools";
import type { TemplateStep, ToolName } from "../types/loadpath";
import { useLoadpath } from "../store/useLoadpath";

const emptyStep = (): TemplateStep => ({ tool: "Bluebeam", title: "" });

export function Templates() {
  const { templates, createTemplate, deleteTemplate } = useLoadpath();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [steps, setSteps] = useState<TemplateStep[]>([emptyStep()]);

  function resetForm() {
    setName("");
    setTaskTitle("");
    setTaskDescription("");
    setSteps([emptyStep()]);
    setOpen(false);
  }

  async function save() {
    if (!name.trim() || steps.every((s) => !s.title.trim())) return;
    await createTemplate({
      name,
      taskTitle: taskTitle || name,
      taskDescription,
      steps: steps.filter((s) => s.title.trim()),
    });
    resetForm();
  }

  return (
    <>
      <header style={{ marginBottom: 18, display: "flex", alignItems: "flex-end", gap: 12 }}>
        <div>
          <h2 className="lp-h2">Templates</h2>
          <p className="lp-sub">Prefill a container task and its subtasks. Edit titles when you apply one.</p>
        </div>
        <button className="outline-btn" style={{ marginLeft: "auto" }} onClick={() => setOpen((v) => !v)}>
          <Icon name="ph-plus" size={13} /> New template
        </button>
      </header>

      {open && (
        <section className="task-card" style={{ marginBottom: 20, maxWidth: 640 }}>
          <div className="task-title" style={{ marginBottom: 12 }}>
            New template
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <label>
              <span className="field-label">Template name</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Gravity design" />
            </label>
            <label>
              <span className="field-label">Task title</span>
              <input
                className="input"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Defaults to the template name"
              />
            </label>
            <label>
              <span className="field-label">Task description</span>
              <textarea
                className="input textarea"
                rows={2}
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
              />
            </label>
            <div>
              <div className="kicker" style={{ marginBottom: 8 }}>
                Subtasks
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {steps.map((s, i) => (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "140px 1fr 28px", gap: 8, alignItems: "center" }}>
                    <select
                      className="select"
                      value={s.tool}
                      onChange={(e) => {
                        const next = [...steps];
                        next[i] = { ...next[i], tool: e.target.value as ToolName };
                        setSteps(next);
                      }}
                    >
                      {TOOLS.map((t) => (
                        <option key={t.name} value={t.name}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <input
                      className="input"
                      value={s.title}
                      onChange={(e) => {
                        const next = [...steps];
                        next[i] = { ...next[i], title: e.target.value };
                        setSteps(next);
                      }}
                      placeholder="Subtask title"
                    />
                    <button
                      className="caret-btn"
                      onClick={() => setSteps(steps.filter((_, idx) => idx !== i))}
                      disabled={steps.length === 1}
                      title="Remove step"
                    >
                      <Icon name="ph-trash" size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="ghost-btn"
                style={{ marginTop: 10, fontSize: 12.5 }}
                type="button"
                onClick={() => setSteps([...steps, emptyStep()])}
              >
                <Icon name="ph-plus" size={12} /> Add step
              </button>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button className="ghost-btn-neutral" onClick={resetForm}>
                Cancel
              </button>
              <button className="outline-btn" onClick={() => void save()}>
                Save template
              </button>
            </div>
          </div>
        </section>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 720 }}>
        {templates.map((t) => (
          <article key={t.id} className="task-card">
            <div className="task-head" style={{ marginBottom: 10 }}>
              <span className="task-title">{t.name}</span>
              {t.builtIn && <span className="tag tag-complete">Built-in</span>}
              <span className="task-meta">{t.steps.length} steps</span>
              {!t.builtIn && (
                <button
                  className="clear-btn"
                  onClick={() => {
                    if (window.confirm(`Delete template “${t.name}”?`)) void deleteTemplate(t.id);
                  }}
                >
                  Delete
                </button>
              )}
            </div>
            <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#6b6f7e" }}>{t.taskDescription || t.taskTitle}</p>
            <div className="template-preview">
              {t.steps.map((s, i) => (
                <span key={`${t.id}-${i}`} className="template-preview-step">
                  <Icon name={TOOL_ICON[s.tool]} size={12} />
                  {s.title}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
