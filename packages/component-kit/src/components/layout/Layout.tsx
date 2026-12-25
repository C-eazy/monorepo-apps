import type { CardProps, FlowProps, GridProps, SplitProps, StackProps, TabsProps } from "@ai-admin/page-schema";
import { Tabs as AntTabs } from "antd";
import {
  Children,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

const alignCss = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
} as const;

const SplitPaneContext = createContext(false);
const PageFillContext = createContext(false);
const SplitDesignContext = createContext(false);

export function useSplitPaneFill() {
  return useContext(SplitPaneContext);
}

export function usePageFill() {
  return useContext(PageFillContext);
}

export function PageFillProvider({
  fill,
  children,
}: {
  fill: boolean;
  children: ReactNode;
}) {
  return <PageFillContext.Provider value={fill}>{children}</PageFillContext.Provider>;
}

export function SplitDesignProvider({
  design,
  children,
}: {
  design: boolean;
  children: ReactNode;
}) {
  return <SplitDesignContext.Provider value={design}>{children}</SplitDesignContext.Provider>;
}

function fillColumnStyle(fill: boolean): CSSProperties {
  return fill
    ? {
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 0,
        height: "100%",
        overflow: "hidden",
      }
    : {};
}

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

export function Stack({
  props,
  children,
}: {
  props: StackProps;
  children?: ReactNode;
}) {
  const vertical = props.direction === "vertical";
  const paneFill = useSplitPaneFill();
  const pageFill = usePageFill();
  const stretch = paneFill || pageFill;
  return (
    <div
      className={stretch ? "layout-fill" : undefined}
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
        ...(stretch && vertical ? fillColumnStyle(true) : {}),
      }}
    >
      {Children.map(children, (child) => (
        <Block fill={vertical}>{child}</Block>
      ))}
    </div>
  );
}

export function Row({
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

export function Column({
  props,
  children,
}: {
  props: FlowProps;
  children?: ReactNode;
}) {
  const paneFill = useSplitPaneFill();
  const pageFill = usePageFill();
  const stretch = paneFill || pageFill;
  return (
    <div
      className={stretch ? "layout-fill" : undefined}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: props.align === "start" ? "stretch" : alignCss[props.align],
        gap: props.gap,
        width: "100%",
        ...fillColumnStyle(stretch),
      }}
    >
      {Children.map(children, (child) => (
        <Block fill={props.align === "start"}>{child}</Block>
      ))}
    </div>
  );
}

export function Grid({
  props,
  children,
}: {
  props: GridProps;
  children?: ReactNode;
}) {
  const items = Children.toArray(children);
  const stretchSingle = items.length === 1 && props.columns > 1;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${props.columns}, minmax(0, 1fr))`,
        gap: props.gap,
        width: "100%",
      }}
    >
      {items.map((child, index) => (
        <div
          key={index}
          style={{
            minWidth: 0,
            gridColumn: stretchSingle ? "1 / -1" : undefined,
          }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}

export function Card({
  props,
  children,
}: {
  props: CardProps;
  children?: ReactNode;
}) {
  const stretch = useSplitPaneFill() || usePageFill();
  return (
    <div
      className={stretch ? "layout-fill" : undefined}
      style={{
        width: "100%",
        border: "1px solid #f0f0f0",
        borderRadius: 8,
        background: "#fff",
        padding: 16,
        ...fillColumnStyle(stretch),
      }}
    >
      <div style={{ marginBottom: 12, fontSize: 14, fontWeight: 600 }}>{props.title}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, ...fillColumnStyle(stretch) }}>{children}</div>
    </div>
  );
}

export function Tab({ children }: { children?: ReactNode }) {
  const stretch = useSplitPaneFill();
  return (
    <div
      className={stretch ? "layout-fill" : undefined}
      style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", ...fillColumnStyle(stretch) }}
    >
      {children}
    </div>
  );
}

function SplitPane({
  grow,
  children,
}: {
  grow: number;
  children?: ReactNode;
}) {
  return (
    <SplitPaneContext.Provider value={true}>
      <div
        className="split-pane"
        style={{
          flex: `${grow} 1 0`,
          minWidth: 0,
          minHeight: 0,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </div>
    </SplitPaneContext.Provider>
  );
}

export function Split({
  props,
  children,
}: {
  props: SplitProps;
  children?: ReactNode;
}) {
  const items = Children.toArray(children);
  const vertical = props.direction !== "horizontal";
  const design = useContext(SplitDesignContext);
  const pageFill = usePageFill();
  const paneFill = useSplitPaneFill();
  const boxRef = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(props.ratio);

  useEffect(() => {
    setRatio(props.ratio);
  }, [props.ratio]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const box = boxRef.current;
    const handle = event.currentTarget;
    if (!box) {
      return;
    }
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      // 部分环境无法捕获指针，仍用窗口事件跟踪拖动。
    }
    const move = (nextEvent: PointerEvent) => {
      const rect = box.getBoundingClientRect();
      const span = vertical ? rect.height : rect.width;
      if (span <= 0) {
        return;
      }
      const offset = vertical ? nextEvent.clientY - rect.top : nextEvent.clientX - rect.left;
      setRatio(Math.min(80, Math.max(20, Math.round((offset / span) * 100))));
    };
    const stop = (nextEvent: PointerEvent) => {
      try {
        if (handle.hasPointerCapture(nextEvent.pointerId)) {
          handle.releasePointerCapture(nextEvent.pointerId);
        }
      } catch {
        // 释放失败时仍结束拖动。
      }
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  const fillParent = pageFill || paneFill;
  return (
    <div
      ref={boxRef}
      className="split-host"
      style={{
        display: "flex",
        flexDirection: vertical ? "column" : "row",
        width: "100%",
        minWidth: 0,
        minHeight: design ? 560 : fillParent ? 0 : 560,
        height: design ? 560 : fillParent ? "100%" : 560,
        flex: fillParent && !design ? 1 : undefined,
        overflow: "hidden",
      }}
    >
      <SplitPane grow={ratio}>{items[0]}</SplitPane>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation={vertical ? "horizontal" : "vertical"}
        aria-valuenow={ratio}
        aria-valuemin={20}
        aria-valuemax={80}
        aria-label="调整分栏比例"
        onPointerDown={onPointerDown}
        style={{
          flex: "0 0 6px",
          cursor: vertical ? "row-resize" : "col-resize",
          background: "#f0f0f0",
          touchAction: "none",
          zIndex: 2,
        }}
      />
      <SplitPane grow={100 - ratio}>{items[1]}</SplitPane>
    </div>
  );
}

export function Tabs({
  props,
  panes,
}: {
  props: TabsProps;
  panes: { key: string; title: string; content: ReactNode }[];
}) {
  const [activeKey, setActiveKey] = useState(panes[0]?.key);
  const paneFill = useSplitPaneFill();
  const current = panes.some((pane) => pane.key === activeKey) ? activeKey : panes[0]?.key;
  if (!current) {
    return null;
  }
  return (
    <AntTabs
      activeKey={current}
      onChange={setActiveKey}
      type={props.type}
      size={props.size}
      tabPlacement={props.placement}
      centered={props.centered}
      className={paneFill ? "layout-fill" : undefined}
      style={{ width: "100%", ...(paneFill ? { height: "100%", minHeight: 0 } : {}) }}
      items={panes.map((pane) => ({
        key: pane.key,
        label: pane.title,
        children: pane.content,
      }))}
    />
  );
}
