import type { FormField } from "@ai-admin/page-schema";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "../button/Button";
import { useFeedback } from "../feedback/feedback";
import { Form, type FormHandle } from "../form/Form";
import { Dialog } from "./Dialog";

function DialogFooter({ onCancel, onSave }: { onCancel: () => void; onSave: () => Promise<void> }) {
  return (
    <>
      <Button variant="default" props={{ title: "取消", description: "", action: "cancel" }} onAction={onCancel} />
      <Button props={{ title: "保存", description: "", action: "save" }} onAction={onSave} />
    </>
  );
}

export function FormDialog({
  title,
  fields,
  initial,
  columns = 2,
  width = 720,
  onSubmit,
  onClose,
}: {
  title: string;
  fields: FormField[];
  initial?: Record<string, unknown>;
  columns?: number;
  width?: number;
  onSubmit: (values: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
}) {
  const form = useRef<FormHandle>(null);
  const [initialData] = useState(initial);
  const feedback = useFeedback();
  const submit = async () => {
    let values: Record<string, unknown>;
    try {
      values = (await form.current?.validate()) ?? {};
    } catch {
      return;
    }
    try {
      await onSubmit(values);
      feedback.success("已保存");
      onClose();
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "保存失败");
    }
  };
  return (
    <Dialog
      id={`form-${title}`}
      open
      props={{ title, width }}
      onClose={onClose}
      footer={<DialogFooter onCancel={onClose} onSave={submit} />}
    >
      <Form ref={form} props={{ title: "", description: "", columns, labelWidth: 96, fields }} initialData={initialData} />
    </Dialog>
  );
}

export function PickerDialog({
  title,
  width = 560,
  children,
  onSubmit,
  onClose,
}: {
  title: string;
  width?: number;
  children: ReactNode;
  onSubmit: () => Promise<unknown>;
  onClose: () => void;
}) {
  const feedback = useFeedback();
  const submit = async () => {
    try {
      await onSubmit();
      feedback.success("已保存");
      onClose();
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "保存失败");
    }
  };
  return (
    <Dialog
      id={`picker-${title}`}
      open
      props={{ title, width }}
      onClose={onClose}
      footer={<DialogFooter onCancel={onClose} onSave={submit} />}
    >
      {children}
    </Dialog>
  );
}
