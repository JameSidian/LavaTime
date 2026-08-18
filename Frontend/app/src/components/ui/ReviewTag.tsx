import type { ReviewStatus } from "../../types/loadpath";

const LABELS: Partial<Record<ReviewStatus, string>> = {
  pending: "In review",
  changes_requested: "Changes requested",
  approved: "Approved",
};

const CLASSES: Partial<Record<ReviewStatus, string>> = {
  pending: "tag tag-review-pending",
  changes_requested: "tag tag-review-changes",
  approved: "tag tag-review-approved",
};

export function ReviewTag({ status }: { status: ReviewStatus }) {
  if (status === "none") return null;
  return <span className={CLASSES[status]}>{LABELS[status]}</span>;
}
