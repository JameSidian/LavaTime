import { Modal } from "./Modal";
import { Avatar } from "../ui/Avatar";
import { findTask, useLoadpath } from "../../store/useLoadpath";

export function ReassignPopover() {
  const { users, projects, modal, closeModal, updateTask, flash } = useLoadpath();
  if (modal.type !== "reassign") return null;
  const found = findTask(projects, modal.taskId);
  if (!found) return null;

  return (
    <Modal onClose={closeModal} width="sm" align="center">
      <div className="reassign-card">
        <div style={{ font: "500 12px Inter, sans-serif", color: "#6b6f7e", marginBottom: 9 }}>
          Reassign “{found.task.title}”
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {users.map((u) => (
            <button
              key={u.id}
              className="reassign-item"
              onClick={async () => {
                await updateTask(found.task.id, { assigneeId: u.id });
                flash(`Reassigned to ${u.name}`);
              }}
            >
              <Avatar initials={u.initials} color={u.color} size="sm" />
              {u.name}
              {found.task.assigneeId === u.id && (
                <i className="ph ph-check" style={{ marginLeft: "auto", fontSize: 13, color: "var(--color-accent)" }} />
              )}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
