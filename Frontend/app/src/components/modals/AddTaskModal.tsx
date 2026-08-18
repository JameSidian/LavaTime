import { useState } from "react";
import { Modal } from "./Modal";
import { Icon } from "../ui/Icon";
import { TOOL_ICON } from "../../data/tools";
import { useLoadpath } from "../../store/useLoadpath";

export function AddTaskModal() {
  const { projects, users, templates, currentUserId, closeModal, createTask } = useLoadpath();
  const [templateId, setTemplateId] = useState("");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [assigneeId, setAssigneeId] = useState(currentUserId);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const selected = templates.find((t) => t.id === templateId);

  function applyTemplate(id: string) {
    setTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    if (!tpl) {
      setTitle("");
      setDesc("");
      return;
    }
    setTitle(tpl.taskTitle);
    setDesc(tpl.taskDescription);
  }

  async function save() {
    if (!projectId) return;
    await createTask({
      projectId,
      title,
      description: desc,
      date,
      assigneeId,
      templateId: templateId || undefined,
    });
  }

  return (
    <Modal onClose={closeModal} width="sm">
      <div style={{ padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 16 }}>
          <h4 style={{ margin: 0, fontSize: 18, letterSpacing: "-0.015em" }}>Add task</h4>
          <button className="close-x" onClick={closeModal} aria-label="Close">
            <Icon name="ph-x" size={13} />
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label>
            <span className="field-label">Template</span>
            <select className="select" value={templateId} onChange={(e) => applyTemplate(e.target.value)}>
              <option value="">Blank task</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.builtIn ? " (built-in)" : ""}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <div className="template-preview">
              <span className="field-label" style={{ marginBottom: 6, display: "block" }}>
                Becomes a container with these subtasks
              </span>
              {selected.steps.map((s, i) => (
                <span key={`${s.tool}-${i}`} className="template-preview-step">
                  <Icon name={TOOL_ICON[s.tool]} size={12} />
                  {s.title}
                </span>
              ))}
            </div>
          )}
          <label>
            <span className="field-label">Title</span>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Resize gridline beam per architect RFI"
            />
          </label>
          <label>
            <span className="field-label">Description</span>
            <textarea
              className="input textarea"
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="What needs to happen and why"
            />
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label>
              <span className="field-label">Project</span>
              <select className="select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number} — {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="field-label">Assignee</span>
              <select className="select" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label style={{ maxWidth: 200 }}>
            <span className="field-label">Due date</span>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
            <button className="ghost-btn-neutral" onClick={closeModal}>
              Cancel
            </button>
            <button className="outline-btn" onClick={save}>
              Create task
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
