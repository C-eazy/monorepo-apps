import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

const dialogStack: Array<() => void> = [];

export function Dialog({
  title,
  width = 720,
  onClose,
  children,
  footer,
}: {
  title: string;
  width?: number;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  useEffect(() => {
    dialogStack.push(onClose);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dialogStack[dialogStack.length - 1] === onClose) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      const index = dialogStack.lastIndexOf(onClose);
      if (index >= 0) {
        dialogStack.splice(index, 1);
      }
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6"
      onMouseDown={onClose}
    >
      <div
        className="flex max-h-[86vh] flex-col rounded-md bg-white shadow-[0_8px_28px_rgba(0,0,0,0.18)]"
        style={{ width }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#f0f0f0] px-4">
          <div className="text-sm font-medium">{title}</div>
          <button type="button" className="text-lg leading-none text-[#8c8c8c]" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-6 py-4">{children}</div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-[#f0f0f0] px-4 py-3">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

export function DialogButton({
  primary = false,
  disabled = false,
  onClick,
  children,
}: {
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={`h-8 rounded px-4 text-sm ${
        primary ? "bg-[#1677ff] text-white disabled:bg-[#91caff]" : "border border-[#d9d9d9] bg-white text-[#262626]"
      }`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
