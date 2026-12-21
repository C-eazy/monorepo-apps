import type { ButtonProps } from "@ai-admin/page-schema";
import { Button as AntButton } from "antd";
import { useRef, useState } from "react";

export function Button({
  props,
  onAction,
  disabled = false,
  loading = false,
  variant = "primary",
  size = "middle",
}: {
  props: ButtonProps;
  onAction?: (action: string) => void | Promise<unknown>;
  disabled?: boolean;
  loading?: boolean;
  variant?: "primary" | "default" | "link";
  size?: "small" | "middle" | "large";
}) {
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const click = () => {
    if (lock.current || disabled || loading || pending) {
      return;
    }
    const result = onAction?.(props.action);
    if (result && typeof (result as Promise<unknown>).then === "function") {
      lock.current = true;
      setPending(true);
      void Promise.resolve(result).finally(() => {
        lock.current = false;
        setPending(false);
      });
    }
  };
  return (
    <AntButton
      htmlType="button"
      type={variant}
      size={size}
      title={props.description || undefined}
      disabled={disabled}
      loading={loading || pending}
      onClick={click}
    >
      {props.title}
    </AntButton>
  );
}
