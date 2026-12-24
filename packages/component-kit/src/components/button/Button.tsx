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
  design = false,
}: {
  props: ButtonProps;
  onAction?: (action: string) => void | Promise<unknown>;
  disabled?: boolean;
  loading?: boolean;
  variant?: "primary" | "default" | "link";
  size?: "small" | "middle" | "large";
  design?: boolean;
}) {
  const resolvedVariant = props.variant ?? defaultButtonVariant(props.action, variant);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const click = () => {
    if (design || lock.current || disabled || loading || pending) {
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
      type={resolvedVariant}
      size={size}
      title={design ? undefined : props.description || undefined}
      disabled={disabled}
      loading={loading || pending}
      onClick={click}
    >
      {props.title}
    </AntButton>
  );
}

function defaultButtonVariant(action: string, fallback: "primary" | "default" | "link") {
  if (action === "add") {
    return "primary";
  }
  if (action === "remove" || action === "import" || action === "export" || action === "save") {
    return "default";
  }
  return fallback;
}
