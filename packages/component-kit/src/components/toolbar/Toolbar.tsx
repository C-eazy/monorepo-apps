import type { ToolbarProps } from "@ai-admin/page-schema";
import type { ReactNode } from "react";

const alignCss = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
} as const;

export function Toolbar({
  props,
  children,
}: {
  props: ToolbarProps;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: alignCss[props.align],
        gap: props.gap,
        minWidth: 0,
      }}
    >
      {children}
    </div>
  );
}
