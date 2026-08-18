import { useState } from "react";
import { Modal } from "./Modal";
import { Icon } from "../ui/Icon";
import { findTask, useLoadpath } from "../../store/useLoadpath";

export function AddSubtaskModal() {
  const { projects, modal, closeModal, createTask } = useLoadpath();
  const parentId = modal.type === "add-subtask" ? modal.parentTaskId : "";
  const found = parentId ? findTask(projects, parentId) : undefined;
  const parent = found?.task;
  const [title, setTitle] = useState("");

  async function save() {
    if (!parent || !found) return;
    const name = title.trim();
    if (!name) return;
    await createTask({
      projectId: parent.projectId,
      title: name,
      description: "",
      date: parent.date,
      assigneeId: parent.assigneeId,
      parentTaskId: parent.id,
    });
  }

  return (
    <Modal onClose={closeModal} width="sm">
      <div style={{ padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 16 }}>
          <h4 style={{ margin: 0, fontSize: 18, letterSpacing: "-0.015em" }}>Add a subtask</h4>
          <button className="close-x" onClick={closeModal} aria-label="Close">
            <Icon name="ph-x" size={13} />
          </button>
        </div>
        <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "#8b8f9e" }}>
          Inside {parent?.title ?? "this task"}. Steps get logged on the subtask, not the parent.
        </p>
        <label>
          <span className="field-label">Title</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Build the analysis model"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") void save();
            }}
          />
        </label>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 16 }}>
          <button className="ghost-btn-neutral" onClick={closeModal}>
            Cancel
          </button>
          <button className="outline-btn" disabled={!title.trim()} onClick={() => void save()}>
            Add subtask
          </button>
        </div>
      </div>
    </Modal>
  );
}
