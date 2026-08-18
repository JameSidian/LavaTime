import { useState, type DragEvent } from "react";
import type { Step } from "../../types/loadpath";
import { moveIdBefore } from "../../lib/filters";
import { TOOL_ICON } from "../../data/tools";
import { fileName, formatDateTime, formatHours } from "../../lib/format";
import { Icon } from "../ui/Icon";

type StepChainProps = {
  steps: Step[];
  onOpen: (id: string) => void;
  onLog?: () => void;
  onDelete?: (id: string) => void;
  onReorder?: (orderedIds: string[]) => void;
  emptyLabel?: string;
};

export function StepChain({ steps, onOpen, onLog, onDelete, onReorder, emptyLabel }: StepChainProps) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const canDrag = Boolean(onReorder) && steps.length > 1;

  function applyDrop(event: DragEvent, beforeId: string | null) {
    event.preventDefault();
    event.stopPropagation();
    const dragged = event.dataTransfer.getData("text/plain") || dragId;
    setDragId(null);
    setOverId(null);
    if (!dragged || !onReorder) return;
    const ids = steps.map((s) => s.id);
    const next = moveIdBefore(ids, dragged, beforeId);
    if (next.join() === ids.join()) return;
    onReorder(next);
  }

  return (
    <div className="chain">
      {steps.map((s, i) => {
        const bits: string[] = [];
        if (s.filePath) bits.push(fileName(s.filePath));
        if (s.timeSpentHrs) bits.push(formatHours(s.timeSpentHrs).replace("—", "").trim());
        bits.push(s.completedAt ? `Completed ${formatDateTime(s.completedAt)}` : "Not completed");
        return (
          <div
            className={`chain-row${overId === s.id && dragId !== s.id ? " drop-before" : ""}${
              dragId === s.id ? " dragging" : ""
            }`}
            key={s.id}
            draggable={canDrag}
            onDragStart={(e) => {
              if (!canDrag) return;
              e.stopPropagation();
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", s.id);
              setDragId(s.id);
            }}
            onDragEnd={() => {
              setDragId(null);
              setOverId(null);
            }}
            onDragOver={(e) => {
              if (!canDrag) return;
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = "move";
              if (dragId !== s.id) setOverId(s.id);
            }}
            onDrop={(e) => applyDrop(e, s.id)}
          >
            <span className="chain-rail">
              <span className={`chain-node${s.completedAt ? "" : " pending"}`}>
                <Icon name={TOOL_ICON[s.tool]} />
              </span>
              {i < steps.length - 1 && <span className="chain-line" />}
            </span>
            <div className="chain-body-wrap">
              <button className="chain-body" onClick={() => onOpen(s.id)}>
                <span className="chain-title">{s.title}</span>
                <span className="chain-meta">
                  {s.tool} · {bits.join("  ·  ")}
                </span>
                {s.reasoning && <span className="reasoning-callout">{s.reasoning}</span>}
              </button>
              {onDelete && (
                <button
                  className="chain-delete"
                  title="Delete step"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(s.id);
                  }}
                >
                  <Icon name="ph-trash" size={13} />
                </button>
              )}
              {canDrag && (
                <span className="step-drag-handle" title="Drag to reorder" aria-hidden>
                  <Icon name="ph-dots-six-vertical" size={14} />
                </span>
              )}
            </div>
          </div>
        );
      })}
      {steps.length === 0 && emptyLabel && (
        <span style={{ fontSize: 12, color: "#a3a8b6", fontStyle: "italic" }}>{emptyLabel}</span>
      )}
      {canDrag && (
        <div
          className={`chain-drop-end${overId === "__end" ? " drop-before" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = "move";
            setOverId("__end");
          }}
          onDrop={(e) => applyDrop(e, null)}
        />
      )}
      {onLog && (
        <button className="log-next" onClick={onLog}>
          <span className="log-next-plus">
            <Icon name="ph-plus" />
          </span>
          <span>Log the next step</span>
        </button>
      )}
    </div>
  );
}
