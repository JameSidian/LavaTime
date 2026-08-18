import type { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { Toast } from "../ui/Toast";
import { useLoadpath } from "../../store/useLoadpath";
import { StepDetailModal } from "../modals/StepDetailModal";
import { AddTaskModal } from "../modals/AddTaskModal";
import { LogStepModal } from "../modals/LogStepModal";
import { ReassignPopover } from "../modals/ReassignPopover";
import { RequestReviewPopover } from "../modals/RequestReviewPopover";
import { ReviewDecisionPopover } from "../modals/ReviewDecisionPopover";
import { ExportModal } from "../modals/ExportModal";
import { AddSubtaskModal } from "../modals/AddSubtaskModal";

export function AppShell({ children }: { children: ReactNode }) {
  const toast = useLoadpath((s) => s.toast);
  const modal = useLoadpath((s) => s.modal);

  return (
    <div className="lp-shell">
      <Sidebar />
      <main className="lp-main dots">{children}</main>
      <StepDetailModal />
      {modal.type === "add-task" && <AddTaskModal />}
      {modal.type === "log-step" && <LogStepModal />}
      {modal.type === "reassign" && <ReassignPopover />}
      {modal.type === "request-review" && <RequestReviewPopover />}
      {modal.type === "decide-review" && <ReviewDecisionPopover />}
      {modal.type === "export-timesheet" && <ExportModal />}
      {modal.type === "add-subtask" && <AddSubtaskModal />}
      <Toast message={toast} />
    </div>
  );
}
