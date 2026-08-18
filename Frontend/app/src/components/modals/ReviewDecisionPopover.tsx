import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { Icon } from "../ui/Icon";
import { findTask, getApi, useLoadpath, userById } from "../../store/useLoadpath";
import type { ReviewEvent } from "../../types/loadpath";
import { formatDateTime } from "../../lib/format";

const EVENT_LABEL: Record<ReviewEvent["eventType"], string> = {
  requested: "Requested review",
  approved: "Approved",
  changes_requested: "Requested changes",
  reset: "Reset after edits",
  cancelled: "Cancelled",
};

export function ReviewDecisionPopover() {
  const { users, projects, modal, closeModal, decideReview, cancelReview, flash } = useLoadpath();
  const [note, setNote] = useState("");
  const [events, setEvents] = useState<ReviewEvent[]>([]);
  const [saving, setSaving] = useState(false);

  const taskId = modal.type === "decide-review" ? modal.taskId : null;
  const found = taskId ? findTask(projects, taskId) : undefined;

  useEffect(() => {
    if (!taskId) return;
    void getApi()
      .listReviewEvents(taskId)
      .then(setEvents)
      .catch(() => setEvents([]));
  }, [taskId]);

  if (modal.type !== "decide-review" || !found) return null;
  const task = found.task;

  async function act(decision: "approved" | "changes_requested") {
    if (decision === "changes_requested" && !note.trim()) {
      flash("A note is required when requesting changes");
      return;
    }
    setSaving(true);
    try {
      await decideReview(task.id, decision, note.trim() || undefined);
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not save decision");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal onClose={closeModal} width="md" align="center">
      <div className="dialog-head">
        <h4 style={{ margin: 0, fontSize: 18, letterSpacing: "-0.015em" }}>Review “{task.title}”</h4>
        <button className="close-x" onClick={closeModal} aria-label="Close">
          <Icon name="ph-x" size={13} />
        </button>
      </div>
      <div className="dialog-body" style={{ gap: 14 }}>
        {events.length > 0 && (
          <ol className="review-events">
            {events.map((event) => {
              const actor = userById(users, event.actorId);
              return (
                <li key={event.id}>
                  <span className="review-event-type">{EVENT_LABEL[event.eventType]}</span>
                  <span className="review-event-meta">
                    {actor?.name ?? event.actorId} · {formatDateTime(event.createdAt)}
                  </span>
                  {event.note && <span className="review-event-note">{event.note}</span>}
                </li>
              );
            })}
          </ol>
        )}
        <label>
          <span className="field-label">Note</span>
          <textarea
            className="input textarea"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Required if requesting changes"
          />
        </label>
        <div className="dialog-actions">
          <button
            className="ghost-btn-neutral"
            disabled={saving}
            onClick={() => {
              void cancelReview(task.id).catch((err: unknown) => {
                flash(err instanceof Error ? err.message : "Could not cancel");
              });
            }}
          >
            Cancel request
          </button>
          <button className="ghost-btn-neutral" style={{ marginLeft: "auto" }} disabled={saving} onClick={() => void act("changes_requested")}>
            Request changes
          </button>
          <button className="outline-btn" disabled={saving} onClick={() => void act("approved")}>
            Approve
          </button>
        </div>
      </div>
    </Modal>
  );
}
