import { defineRegistry, Renderer } from "@json-render/react";
import type {
  ButtonProps,
  CardProps,
  DialogProps,
  FlowProps,
  FormProps,
  GanttProps,
  GridProps,
  HeadingProps,
  PageSource,
  SearchBarProps,
  SplitProps,
  StackProps,
  TableProps,
  TabsProps,
  ToolbarProps,
  TreeTableProps,
} from "@ai-admin/page-schema";
import { Alert } from "antd";
import type { ReactNode } from "react";
import { Button } from "../components/button/Button";
import { Dialog } from "../components/dialog/Dialog";
import { Heading } from "../components/heading/Heading";
import { Card, Column, Grid, Row, Split, Stack, Tab, Tabs, useSplitPaneFill } from "../components/layout/Layout";
import { PageForm } from "../components/page/form-state";
import {
  PageDataProvider,
  reloadScopedTables,
  usePageDataContext,
  useSourceRegistry,
} from "../components/page/page-data";
import { runButtonClick } from "../components/page/button-action";
import { useEventRunner } from "../components/page/page-runtime";
import { useTables } from "../components/page/table-state";
import { useFeedback } from "../components/feedback/feedback";
import { SearchBar } from "../components/search-bar/SearchBar";
import { Gantt } from "../components/gantt/Gantt";
import { Table } from "../components/table/Table";
import { Toolbar } from "../components/toolbar/Toolbar";
import { nestTreeRecords, sampleTreeRecords } from "../components/table/tree-records";
import { catalog } from "./catalog";
import { useJsonRenderPage } from "./context";

function withoutId<T extends { id: string }>(props: T): Omit<T, "id"> {
  const { id: _id, ...rest } = props;
  return rest;
}

function ButtonNode({ id, props }: { id: string; props: ButtonProps }) {
  const data = usePageDataContext();
  const runner = useEventRunner();
  const tables = useTables();
  const feedback = useFeedback();
  const { spec } = useJsonRenderPage();
  return (
    <Button
      props={props}
      onAction={() => {
        try {
          const result = runButtonClick({
            spec,
            buttonId: id,
            action: props.action,
            sourceId: data.sourceId,
            runner,
            tables,
            feedback,
          });
          if (result instanceof Promise) {
            return result.catch((error: unknown) => {
              feedback.error(error instanceof Error ? error.message : "操作失败");
            });
          }
          return undefined;
        } catch (error) {
          feedback.error(error instanceof Error ? error.message : "操作失败");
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
      <SearchBar props={props} onSearch={onSearch} onReset={onReset} />
    </div>
  );
}

function TableNode({ id, props, children }: { id: string; props: TableProps; children?: ReactNode }) {
  return (
    <PageDataProvider id={id} source={props.source} role="table">
      <TableBody id={id} props={props} toolbar={children} />
    </PageDataProvider>
  );
}

function fillTableWrap(fill: boolean) {
  return fill
    ? { display: "flex", flexDirection: "column" as const, flex: 1, minHeight: 0, height: "100%" }
    : undefined;
}

function TableBody({ id, props, toolbar }: { id: string; props: TableProps; toolbar?: ReactNode }) {
  const data = usePageDataContext();
  const runner = useEventRunner();
  const paneFill = useSplitPaneFill();
  return (
    <div className={paneFill ? "split-fill-table" : undefined} style={fillTableWrap(paneFill)}>
      {data.error ? <Alert type="error" message={data.error} style={{ marginBottom: 8 }} /> : null}
      <Table
        id={id}
        props={props}
        records={data.active || data.filled ? data.records : undefined}
        total={data.active || data.filled ? data.total : undefined}
        loading={data.loading}
        filled={data.filled}
        toolbar={toolbar}
        onPageChange={data.active ? data.changePage : undefined}
        onRefresh={data.active ? () => void data.reload() : undefined}
        onCellClick={(cell) => {
          if (runner.has(id, "cellClick")) {
            void runner.run(id, "cellClick", cell, data.sourceId, cell.record);
          }
        }}
        onCellChange={(cell) => {
          if (runner.has(id, "change")) {
            void runner.run(id, "change", cell, data.sourceId, cell.record);
          }
        }}
      />
    </div>
  );
}

function TreeTableNode({ id, props, children }: { id: string; props: TreeTableProps; children?: ReactNode }) {
  return (
    <PageDataProvider id={id} source={props.source} role="table" listMode="all">
      <TreeTableBody id={id} props={props} toolbar={children} />
    </PageDataProvider>
  );
}

function TreeTableBody({ id, props, toolbar }: { id: string; props: TreeTableProps; toolbar?: ReactNode }) {
  const data = usePageDataContext();
  const runner = useEventRunner();
  const sourceRecords = data.active || data.filled ? data.records : sampleTreeRecords;
  const records = nestTreeRecords(sourceRecords, props);
  const paneFill = useSplitPaneFill();
  return (
    <div className={paneFill ? "split-fill-table" : undefined} style={fillTableWrap(paneFill)}>
      {data.error ? <Alert type="error" message={data.error} style={{ marginBottom: 8 }} /> : null}
      <Table
        id={id}
        props={props}
        treeField={props.treeField}
        rowKey={props.rowKey ?? props.nodeKey}
        parentField={props.parentField}
        childrenKey={props.childrenKey}
        records={records}
        total={records.length}
        loading={data.loading}
        filled={data.filled}
        toolbar={toolbar}
        onRefresh={data.active ? () => void data.reload() : undefined}
        onCellClick={(cell) => {
          if (runner.has(id, "cellClick")) {
            void runner.run(id, "cellClick", cell, data.sourceId, cell.record);
          }
        }}
        onCellChange={(cell) => {
          if (runner.has(id, "change")) {
            void runner.run(id, "change", cell, data.sourceId, cell.record);
          }
        }}
      />
    </div>
  );
}

function GanttNode({ props }: { props: GanttProps }) {
  const data = usePageDataContext();
  const records =
    data.records.length > 0
      ? data.records
      : Array.isArray(data.data)
        ? data.data.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item))
        : undefined;
  return <Gantt props={props} records={data.active ? records : undefined} />;
}

function ServiceBody({ children }: { children?: ReactNode }) {
  const paneFill = useSplitPaneFill();
  return (
    <div
      className={paneFill ? "layout-fill" : undefined}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        ...(paneFill ? { flex: 1, minHeight: 0, height: "100%", overflow: "hidden" } : {}),
      }}
    >
      {children}
    </div>
  );
}

function TabsNode({ id, props }: { id: string; props: TabsProps }) {
  const { spec, renderSpec } = useJsonRenderPage();
  const element = spec.elements[id];
  if (!element || element.type !== "Tabs") {
    return <Alert type="error" message={`缺少页签：${id}`} />;
  }
  return (
    <Tabs
      props={props}
      panes={element.children.map((childId) => {
        const child = spec.elements[childId];
        return {
          key: childId,
          title: child?.type === "Tab" ? child.props.title : "页签",
          content: <Renderer spec={{ ...renderSpec, root: childId }} registry={registry} />,
        };
      })}
    />
  );
}

export const { registry } = defineRegistry(catalog, {
  components: {
    Stack: ({ props, children }) => <Stack props={withoutId(props) as StackProps}>{children}</Stack>,
    Row: ({ props, children }) => <Row props={withoutId(props) as FlowProps}>{children}</Row>,
    Column: ({ props, children }) => <Column props={withoutId(props) as FlowProps}>{children}</Column>,
    Grid: ({ props, children }) => <Grid props={withoutId(props) as GridProps}>{children}</Grid>,
    Card: ({ props, children }) => <Card props={withoutId(props) as CardProps}>{children}</Card>,
    Split: ({ props, children }) => <Split props={withoutId(props) as SplitProps}>{children}</Split>,
    Dialog: ({ props, children }) => (
      <Dialog id={props.id} props={withoutId(props) as DialogProps}>
        {children}
      </Dialog>
    ),
    Tabs: ({ props }) => <TabsNode id={props.id} props={withoutId(props) as TabsProps} />,
    Tab: ({ children }) => <Tab>{children}</Tab>,
    Service: ({ props, children }) => (
      <PageDataProvider id={props.id} source={withoutId(props) as PageSource}>
        <ServiceBody>{children}</ServiceBody>
      </PageDataProvider>
    ),
    Heading: ({ props }) => <Heading props={withoutId(props) as HeadingProps} />,
    Button: ({ props }) => <ButtonNode id={props.id} props={withoutId(props) as ButtonProps} />,
    Toolbar: ({ props, children }) => <Toolbar props={withoutId(props) as ToolbarProps}>{children}</Toolbar>,
    SearchBar: ({ props }) => <SearchBarNode id={props.id} props={withoutId(props) as SearchBarProps} />,
    Form: ({ props }) => <PageForm id={props.id} props={withoutId(props) as FormProps} />,
    Table: ({ props, children }) => (
      <TableNode id={props.id} props={withoutId(props) as TableProps}>
        {children}
      </TableNode>
    ),
    TreeTable: ({ props, children }) => (
      <TreeTableNode id={props.id} props={withoutId(props) as TreeTableProps}>
        {children}
      </TreeTableNode>
    ),
    Gantt: ({ props }) => <GanttNode props={withoutId(props) as GanttProps} />,
  },
});
