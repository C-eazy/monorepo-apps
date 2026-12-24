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
  StackProps,
  TableProps,
  TabsProps,
  TreeTableProps,
} from "@ai-admin/page-schema";
import { Alert } from "antd";
import { Button } from "../components/button/Button";
import { Dialog } from "../components/dialog/Dialog";
import { Heading } from "../components/heading/Heading";
import { Card, Column, Grid, Row, Stack, Tab, Tabs } from "../components/layout/Layout";
import { PageForm } from "../components/page/form-state";
import {
  PageDataProvider,
  reloadScopedTables,
  usePageDataContext,
  useSourceRegistry,
} from "../components/page/page-data";
import { useEventRunner } from "../components/page/page-runtime";
import { SearchBar } from "../components/search-bar/SearchBar";
import { Gantt } from "../components/gantt/Gantt";
import { Table } from "../components/table/Table";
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
      <SearchBar props={props} onSearch={onSearch} onReset={onReset} />
    </div>
  );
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
      <Table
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

function TreeTableNode({ id, props }: { id: string; props: TreeTableProps }) {
  return (
    <PageDataProvider id={id} source={props.source} role="table" listMode="all">
      <TreeTableBody id={id} props={props} />
    </PageDataProvider>
  );
}

function TreeTableBody({ id, props }: { id: string; props: TreeTableProps }) {
  const data = usePageDataContext();
  const runner = useEventRunner();
  const sourceRecords = data.active || data.filled ? data.records : sampleTreeRecords;
  const records = nestTreeRecords(sourceRecords, props);
  return (
    <div>
      {data.error ? <Alert type="error" message={data.error} style={{ marginBottom: 8 }} /> : null}
      <Table
        props={props}
        treeField={props.treeField}
        records={records}
        total={records.length}
        loading={data.loading}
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
    Dialog: ({ props, children }) => (
      <Dialog id={props.id} props={withoutId(props) as DialogProps}>
        {children}
      </Dialog>
    ),
    Tabs: ({ props }) => <TabsNode id={props.id} props={withoutId(props) as TabsProps} />,
    Tab: ({ children }) => <Tab>{children}</Tab>,
    Service: ({ props, children }) => (
      <PageDataProvider id={props.id} source={withoutId(props) as PageSource}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{children}</div>
      </PageDataProvider>
    ),
    Heading: ({ props }) => <Heading props={withoutId(props) as HeadingProps} />,
    Button: ({ props }) => <ButtonNode id={props.id} props={withoutId(props) as ButtonProps} />,
    SearchBar: ({ props }) => <SearchBarNode id={props.id} props={withoutId(props) as SearchBarProps} />,
    Form: ({ props }) => <PageForm id={props.id} props={withoutId(props) as FormProps} />,
    Table: ({ props }) => <TableNode id={props.id} props={withoutId(props) as TableProps} />,
    TreeTable: ({ props }) => <TreeTableNode id={props.id} props={withoutId(props) as TreeTableProps} />,
    Gantt: ({ props }) => <GanttNode props={withoutId(props) as GanttProps} />,
  },
});
