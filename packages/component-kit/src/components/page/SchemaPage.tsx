import type { ButtonProps, GanttProps, SearchBarProps, Spec, TableProps } from "@ai-admin/page-schema";
import { isLayoutElement } from "@ai-admin/page-schema";
import { Alert, Spin } from "antd";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "../button/Button";
import { DialogView } from "../dialog/DialogView";
import { HeadingView } from "../heading/HeadingView";
import {
  CardView,
  ColumnView,
  GridView,
  RowView,
  StackView,
  TabView,
  TabsView,
} from "../layout/LayoutViews";
import { SearchBarView } from "../search-bar/SearchBarView";
import { GanttView } from "../gantt/GanttView";
import { TableView } from "../table/TableView";
import { PageForm } from "./form-state";
import { PageDataProvider, reloadScopedTables, usePageDataContext, useSourceRegistry } from "./page-data";
import { PageRuntime, useEventRunner } from "./page-runtime";

export function SchemaPage({ spec }: { spec: Spec }) {
  return (
    <PageRuntime spec={spec}>
      <PageDataProvider id="page" source={spec.source}>
        <PageLoadGate rootId={spec.root}>
          <SpecNode spec={spec} id={spec.root} />
        </PageLoadGate>
      </PageDataProvider>
    </PageRuntime>
  );
}

function PageLoadGate({ rootId, children }: { rootId: string; children: ReactNode }) {
  const runner = useEventRunner();
  const data = usePageDataContext();
  const needsLoad = runner.has(rootId, "load");
  const [ready, setReady] = useState(!needsLoad);
  const started = useRef(false);

  useEffect(() => {
    if (!needsLoad || started.current) {
      return;
    }
    started.current = true;
    void runner.run(rootId, "load", {}, data.sourceId).finally(() => setReady(true));
  }, [data.sourceId, needsLoad, rootId, runner]);

  if (!ready) {
    return (
      <Spin tip="正在准备页面数据">
        <div style={{ minHeight: 160 }} />
      </Spin>
    );
  }
  return (
    <>
      {needsLoad && data.error ? (
        <Alert type="error" message={`页面加载失败：${data.error}`} style={{ marginBottom: 12 }} />
      ) : null}
      {children}
    </>
  );
}

function SpecNode({ spec, id }: { spec: Spec; id: string }) {
  const element = spec.elements[id];
  if (!element) {
    return <Alert type="error" message={`缺少节点：${id}`} />;
  }

  const children = isLayoutElement(element)
    ? element.children.map((childId) => (
        <SpecNode key={childId} spec={spec} id={childId} />
      ))
    : null;

  if (element.type === "Stack") {
    return <StackView props={element.props}>{children}</StackView>;
  }
  if (element.type === "Row") {
    return <RowView props={element.props}>{children}</RowView>;
  }
  if (element.type === "Column") {
    return <ColumnView props={element.props}>{children}</ColumnView>;
  }
  if (element.type === "Grid") {
    return <GridView props={element.props}>{children}</GridView>;
  }
  if (element.type === "Card") {
    return <CardView props={element.props}>{children}</CardView>;
  }
  if (element.type === "Dialog") {
    return (
      <DialogView id={element.id} props={element.props}>
        {children}
      </DialogView>
    );
  }
  if (element.type === "Tabs") {
    return (
      <TabsView
        props={element.props}
        panes={element.children.map((childId) => {
          const child = spec.elements[childId];
          return {
            key: childId,
            title: child?.type === "Tab" ? child.props.title : "页签",
            content: <SpecNode spec={spec} id={childId} />,
          };
        })}
      />
    );
  }
  if (element.type === "Tab") {
    return <TabView>{children}</TabView>;
  }
  if (element.type === "Service") {
    return (
      <PageDataProvider id={element.id} source={element.props}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{children}</div>
      </PageDataProvider>
    );
  }
  if (element.type === "Heading") {
    return <HeadingView props={element.props} />;
  }
  if (element.type === "Button") {
    return <ButtonNode id={id} props={element.props} />;
  }
  if (element.type === "SearchBar") {
    return <SearchBarNode id={id} props={element.props} />;
  }
  if (element.type === "Form") {
    return <PageForm id={id} props={element.props} />;
  }
  if (element.type === "Table") {
    return <TableNode id={id} props={element.props} />;
  }
  if (element.type === "Gantt") {
    return <GanttNode props={element.props} />;
  }

  const unexpected: never = element;
  return <Alert type="error" message={`不支持的组件类型：${unexpected}`} />;
}

function ButtonNode({ id, props }: { id: string; props: ButtonProps }) {
  const data = usePageDataContext();
  const runner = useEventRunner();
  return (
    <Button
      props={props}
      onAction={() => {
        if (runner.has(id, "click")) {
          return runner.run(id, "click", { action: props.action }, data.sourceId);
        }
      }}
    />
  );
}

function SearchBarNode({ id, props }: { id: string; props: SearchBarProps }) {
  const data = usePageDataContext();
  const registry = useSourceRegistry();
  const runner = useEventRunner();
  const queryTables = (values: Record<string, unknown>) => reloadScopedTables(registry, data.sourceId, values);
  const onSearch = (values: Record<string, unknown>) => {
    if (runner.has(id, "search")) {
      return runner.run(id, "search", values, data.sourceId);
    }
    return queryTables(values);
  };
  const onReset = () => {
    if (runner.has(id, "reset")) {
      return runner.run(id, "reset", {}, data.sourceId);
    }
    return queryTables({});
  };
  return (
    <div>
      {data.error ? <Alert type="error" message={data.error} style={{ marginBottom: 8 }} /> : null}
      <SearchBarView props={props} onSearch={onSearch} onReset={onReset} />
    </div>
  );
}

function GanttNode({ props }: { props: GanttProps }) {
  const data = usePageDataContext();
  return <GanttView props={props} records={data.active ? data.records : undefined} />;
}

function TableNode({ id, props }: { id: string; props: TableProps }) {
  return (
    <PageDataProvider id={id} source={props.source} role="table">
      <TableBody id={id} props={props} />
    </PageDataProvider>
  );
}

function TableBody({ id, props }: { id: string; props: TableProps }) {
  const data = usePageDataContext();
  const runner = useEventRunner();
  return (
    <div>
      {data.error ? <Alert type="error" message={data.error} style={{ marginBottom: 8 }} /> : null}
      <TableView
        props={props}
        records={data.active || data.filled ? data.records : undefined}
        total={data.active || data.filled ? data.total : undefined}
        loading={data.loading}
        onPageChange={data.active ? data.changePage : undefined}
        onRefresh={data.active ? () => void data.reload() : undefined}
        onCellClick={(cell) => {
          if (runner.has(id, "cellClick")) {
            void runner.run(id, "cellClick", cell, data.sourceId, cell.record);
          }
        }}
      />
    </div>
  );
}
