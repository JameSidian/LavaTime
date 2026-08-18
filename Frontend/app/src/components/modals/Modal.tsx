import type { ReactNode, MouseEvent } from "react";

type ModalProps = {
  children: ReactNode;
  onClose: () => void;
  width?: "sm" | "md" | "lg";
  align?: "start" | "center";
};

export function Modal({ children, onClose, width = "lg", align = "start" }: ModalProps) {
  function onBackdrop(e: MouseEvent) {
    if (e.target === e.currentTarget) onClose();
  }
  return (
    <div
      className="backdrop"
      onClick={onBackdrop}
      style={align === "center" ? { alignItems: "center", padding: 20 } : undefined}
    >
      <div className={`dialog dialog-${width}`} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
