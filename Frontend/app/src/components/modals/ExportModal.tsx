import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { Icon } from "../ui/Icon";
import { FilePicker } from "../ui/FilePicker";
import { checkHelper, helperStatus, openFile, writeTimesheet } from "../../api/fileHelper";
import { getApi } from "../../store/useLoadpath";
import { useLoadpath } from "../../store/useLoadpath";
import { todayDateIso } from "../../lib/format";
import type { TimesheetRow } from "../../types/loadpath";

export function ExportModal() {
  const closeModal = useLoadpath((s) => s.closeModal);
  const flash = useLoadpath((s) => s.flash);
  const [date, setDate] = useState(todayDateIso());
  const [path, setPath] = useState("C:\\Users\\shine\\OneDrive\\Desktop\\LocalAgentTest\\Timesheet.xlsx");
  const [hasKey, setHasKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<TimesheetRow[]>([]);

  useEffect(() => {
    void getApi()
      .getExportConfig()
      .then((cfg) => {
        if (cfg.timesheetPath) setPath(cfg.timesheetPath);
        setHasKey(cfg.hasOpenaiKey);
      })
      .catch(() => {
        /* mock / backend down — keep default path */
      });
    void checkHelper();
  }, []);

  async function exportNow() {
    setError("");
    setBusy(true);
    try {
      const rows = await getApi().exportTimesheet({ date });
      setPreview(rows);
      if (!rows.length) {
        setError("No tasks assigned to you on that date.");
        return;
      }

      const ok = (await checkHelper()) || helperStatus() === "available";
      if (!ok) {
        throw new Error(
          "File helper is not running. In a terminal: cd Backend && python filehelper.py",
        );
      }

      const written = await writeTimesheet(
        path,
        rows.map((r) => ({
          project: r.project,
          date: r.date,
          time_hrs: r.timeHrs,
          description: r.description,
        })),
      );
      flash(`Wrote ${written} row${written === 1 ? "" : "s"} to the timesheet`);
      try {
        await openFile(path);
      } catch {
        /* file wrote even if open failed */
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={closeModal} width="md">
      <div className="dialog-head">
        <span style={{ lineHeight: 1.25 }}>
          <span style={{ display: "block", font: "500 17px Inter, sans-serif", letterSpacing: "-0.015em" }}>
            Export to timesheet
          </span>
          <span style={{ display: "block", fontSize: 11.5, color: "#8b8f9e" }}>
            One row per task. GPT writes the Description line.
          </span>
        </span>
        <button className="close-x" onClick={closeModal} aria-label="Close">
          <Icon name="ph-x" size={13} />
        </button>
      </div>
      <div className="dialog-body" style={{ gap: 14 }}>
        <label>
          <span className="field-label">Date</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <FilePicker
          label="Timesheet file"
          value={path}
          onChange={setPath}
          placeholder="C:\path\to\Timesheet.xlsx"
          title="Select Timesheet.xlsx"
        />
        <p style={{ margin: 0, fontSize: 12, color: "#8b8f9e" }}>
          {hasKey
            ? "Descriptions will be written by GPT-4o-mini."
            : "No OpenAI key found — descriptions will be built from step titles and reasoning."}
        </p>
        {preview.length > 0 && (
          <div className="export-preview">
            {preview.map((row, i) => (
              <div key={i} className="export-preview-row">
                <span className="export-preview-meta">
                  {row.project} · {row.timeHrs || 0} h
                </span>
                <span>{row.description}</span>
              </div>
            ))}
          </div>
        )}
        {error && <p style={{ margin: 0, fontSize: 12.5, color: "#a33" }}>{error}</p>}
        <div className="dialog-actions">
          <button className="ghost-btn-neutral" style={{ marginLeft: "auto" }} onClick={closeModal}>
            Cancel
          </button>
          <button className="outline-btn" disabled={busy || !date || !path.trim()} onClick={() => void exportNow()}>
            {busy ? "Exporting…" : "Export"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
