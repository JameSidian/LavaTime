import { Modal } from "./Modal";
import { Avatar } from "../ui/Avatar";
import { findTask, useLoadpath } from "../../store/useLoadpath";

export function RequestReviewPopover() {
  const { users, projects, modal, closeModal, requestReview, flash } = useLoadpath();
  if (modal.type !== "request-review") return null;
  const found = findTask(projects, modal.taskId);
  if (!found) return null;

  return (
    <Modal onClose={closeModal} width="sm" align="center">
      <div className="reassign-card">
        <div style={{ font: "500 12px Inter, sans-serif", color: "#6b6f7e", marginBottom: 9 }}>
          Send “{found.task.title}” for review
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {users.map((u) => (
            <button
              key={u.id}
              className="reassign-item"
              onClick={async () => {
                try {
                  await requestReview(found.task.id, u.id);
                } catch (err) {
                  flash(err instanceof Error ? err.message : "Could not send for review");
                }
              }}
            >
              <Avatar initials={u.initials} color={u.color} size="sm" />
              {u.name}
              {found.task.reviewerId === u.id && (
                <i className="ph ph-check" style={{ marginLeft: "auto", fontSize: 13, color: "var(--color-accent)" }} />
              )}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
