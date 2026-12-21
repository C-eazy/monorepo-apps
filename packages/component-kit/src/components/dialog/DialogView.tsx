import type { DialogProps } from "@ai-admin/page-schema";
import { Modal } from "antd";
import type { ReactNode } from "react";
import { useDialogs } from "../page/dialog-state";

export function DialogView({
  id,
  props,
  design = false,
  open,
  onClose,
  footer,
  children,
}: {
  id: string;
  props: DialogProps;
  design?: boolean;
  open?: boolean;
  onClose?: () => void;
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const dialogs = useDialogs();
  const title = props.title || "弹窗";
  const close = () => {
    dialogs.close(id);
    onClose?.();
  };
  if (design) {
    return (
      <div style={{ overflow: "hidden", borderRadius: 8, background: "#fff" }}>
        <div style={{ borderBottom: "1px solid #f0f0f0", padding: "10px 16px", fontWeight: 600 }}>{title}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 16 }}>{children}</div>
      </div>
    );
  }
  return (
    <Modal
      title={title}
      open={open ?? dialogs.isOpen(id)}
      width={props.width ?? 720}
      footer={
        footer === undefined ? null : (
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>{footer}</div>
        )
      }
      destroyOnHidden
      onCancel={close}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{children}</div>
    </Modal>
  );
}
