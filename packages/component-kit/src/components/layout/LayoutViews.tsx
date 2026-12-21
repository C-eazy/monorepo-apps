import type { CardProps, FlowProps, GridProps, StackProps, TabsProps } from "@ai-admin/page-schema";
import { Tabs } from "antd";
import { Children, useState, type ReactNode } from "react";

const alignCss = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
} as const;

function Block({
  fill,
  children,
}: {
  fill: boolean;
  children: ReactNode;
}) {
  return (
    <div style={fill ? { width: "100%", minWidth: 0 } : undefined}>{children}</div>
  );
}

export function StackView({
  props,
  children,
}: {
  props: StackProps;
  children?: ReactNode;
}) {
  const vertical = props.direction === "vertical";
  return (
    <div
      style={{
        display: "flex",
        flexDirection: vertical ? "column" : "row",
        flexWrap: vertical ? "nowrap" : "wrap",
        justifyContent: vertical ? "flex-start" : alignCss[props.align],
        alignItems: vertical
          ? props.align === "start"
            ? "stretch"
            : alignCss[props.align]
          : "center",
        gap: props.gap,
        width: "100%",
      }}
    >
      {Children.map(children, (child) => (
        <Block fill={vertical}>{child}</Block>
      ))}
    </div>
  );
}

export function RowView({
  props,
  children,
}: {
  props: FlowProps;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: alignCss[props.align],
        alignItems: "center",
        gap: props.gap,
        width: "100%",
      }}
    >
      {children}
    </div>
  );
}

export function ColumnView({
  props,
  children,
}: {
  props: FlowProps;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: props.align === "start" ? "stretch" : alignCss[props.align],
        gap: props.gap,
        width: "100%",
      }}
    >
      {Children.map(children, (child) => (
        <Block fill={props.align === "start"}>{child}</Block>
      ))}
    </div>
  );
}

export function GridView({
  props,
  children,
}: {
  props: GridProps;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${props.columns}, minmax(0, 1fr))`,
        gap: props.gap,
        width: "100%",
      }}
    >
      {Children.map(children, (child) => (
        <div style={{ minWidth: 0 }}>{child}</div>
      ))}
    </div>
  );
}

export function CardView({
  props,
  children,
}: {
  props: CardProps;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        width: "100%",
        border: "1px solid #f0f0f0",
        borderRadius: 8,
        background: "#fff",
        padding: 16,
      }}
    >
      <div style={{ marginBottom: 12, fontSize: 14, fontWeight: 600 }}>{props.title}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{children}</div>
    </div>
  );
}

export function TabView({ children }: { children?: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%" }}>{children}</div>
  );
}

export function TabsView({
  props,
  panes,
}: {
  props: TabsProps;
  panes: { key: string; title: string; content: ReactNode }[];
}) {
  const [activeKey, setActiveKey] = useState(panes[0]?.key);
  const current = panes.some((pane) => pane.key === activeKey) ? activeKey : panes[0]?.key;
  if (!current) {
    return null;
  }
  return (
    <Tabs
      activeKey={current}
      onChange={setActiveKey}
      type={props.type}
      size={props.size}
      tabPlacement={props.placement}
      centered={props.centered}
      style={{ width: "100%" }}
      items={panes.map((pane) => ({
        key: pane.key,
        label: pane.title,
        children: pane.content,
      }))}
    />
  );
}
