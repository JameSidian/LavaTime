import type { StepReference } from "../../types/loadpath";
import { Icon } from "./Icon";
import { FilePicker } from "./FilePicker";

type RefMaterialProps = {
  refs: StepReference[];
  onChange: (refs: StepReference[]) => void;
};

const empty = (): StepReference => ({ label: "", path: "" });

export function RefMaterial({ refs, onChange }: RefMaterialProps) {
  function setAt(i: number, patch: Partial<StepReference>) {
    const next = refs.map((r, idx) => (idx === i ? { ...r, ...patch } : r));
    onChange(next);
  }

  function remove(i: number) {
    onChange(refs.filter((_, idx) => idx !== i));
  }

  function add() {
    onChange([...refs, empty()]);
  }

  return (
    <div className="ref-material">
      <div className="kicker" style={{ marginBottom: 8 }}>
        Reference material
      </div>
      {refs.length === 0 && (
        <p style={{ margin: "0 0 8px", fontSize: 12, color: "#a3a8b6", fontStyle: "italic" }}>
          Link drawings, reports, or any supporting files.
        </p>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {refs.map((r, i) => (
          <div key={i} className="ref-row">
            <input
              className="input"
              value={r.label}
              onChange={(e) => setAt(i, { label: e.target.value })}
              placeholder="Label (e.g. Arch drawings)"
              style={{ flex: "0 0 160px", minWidth: 0 }}
            />
            <FilePicker
              value={r.path}
              onChange={(path) => setAt(i, { path })}
              placeholder="C:\path\to\file"
              title={r.label ? `Select file for "${r.label}"` : "Select reference file"}
            />
            <button
              type="button"
              className="chain-delete"
              style={{ flexShrink: 0 }}
              title="Remove"
              onClick={() => remove(i)}
            >
              <Icon name="ph-trash" size={13} />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="ghost-btn"
        style={{ marginTop: refs.length ? 8 : 4, fontSize: 12.5 }}
        onClick={add}
      >
        <Icon name="ph-plus" size={12} /> Add reference
      </button>
    </div>
  );
}
