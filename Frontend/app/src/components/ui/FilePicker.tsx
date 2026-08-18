import { useEffect, useRef, useState } from "react";
import { checkHelper, helperStatus, openFile, pickFile } from "../../api/fileHelper";
import { Icon } from "./Icon";

type FilePickerProps = {
  value: string;
  onChange: (path: string) => void;
  placeholder?: string;
  label?: string;
  title?: string;
};

export function FilePicker({ value, onChange, placeholder, label, title = "Select file" }: FilePickerProps) {
  const [status, setStatus] = useState(helperStatus());
  const [picking, setPicking] = useState(false);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState("");
  const checkedRef = useRef(false);

  useEffect(() => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    void checkHelper().then(() => setStatus(helperStatus()));
  }, []);

  async function browse() {
    if (status === "unavailable") {
      window.alert(
        "Loadpath File Helper is not running.\n\n" +
          "In a terminal, run:\n  cd Backend\n  python filehelper.py\n\n" +
          "Keep that window open while Loadpath is open.",
      );
      return;
    }
    if (status === "unknown") {
      const ok = await checkHelper();
      setStatus(helperStatus());
      if (!ok) {
        window.alert(
          "Loadpath File Helper is not running.\n\n" +
            "In a terminal, run:\n  cd Backend\n  python filehelper.py",
        );
        return;
      }
    }
    setPicking(true);
    try {
      const path = await pickFile(title);
      if (path) onChange(path);
    } finally {
      setPicking(false);
    }
  }

  async function open() {
    if (!value.trim()) return;
    setOpenError("");
    setOpening(true);
    try {
      await openFile(value.trim());
    } catch (e) {
      setOpenError(e instanceof Error ? e.message : "Could not open file");
    } finally {
      setOpening(false);
    }
  }

  const dot =
    status === "available" ? (
      <span className="helper-dot available" title="File helper running" />
    ) : status === "unavailable" ? (
      <span className="helper-dot unavailable" title="File helper not running" />
    ) : null;

  return (
    <div className="file-picker-wrap">
      {label && (
        <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 4 }}>
          <span className="field-label" style={{ margin: 0 }}>
            {label}
          </span>
          {dot}
        </div>
      )}
      {!label && dot && <span style={{ position: "absolute", right: 0, top: 0 }}>{dot}</span>}
      <div className="file-picker-row">
        <input
          className="input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? "C:\\path\\to\\file.rsm"}
          style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12, flex: 1, minWidth: 0 }}
        />
        <button
          type="button"
          className="file-picker-btn"
          onClick={() => void browse()}
          disabled={picking}
          title={status === "unavailable" ? "Start filehelper.py to enable Browse" : "Browse for file"}
        >
          <Icon name="ph-folder-open" size={13} />
          {picking ? "…" : "Browse"}
        </button>
        {value.trim() && (
          <button
            type="button"
            className="file-picker-btn"
            onClick={() => void open()}
            disabled={opening || status !== "available"}
            title={status !== "available" ? "Start filehelper.py to enable Open" : `Open ${value}`}
          >
            <Icon name="ph-arrow-square-out" size={13} />
            {opening ? "…" : "Open"}
          </button>
        )}
      </div>
      {openError && (
        <p style={{ margin: "4px 0 0", fontSize: 11.5, color: "#a33" }}>{openError}</p>
      )}
    </div>
  );
}
