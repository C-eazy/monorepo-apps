import type { TableColumn, TableProps } from "@ai-admin/page-schema";
import { Button } from "../button/Button";
import { Card, Row } from "../layout/Layout";
import { Table } from "./Table";

export type TablePanelAction = {
  label: string;
  primary?: boolean;
  onClick: () => void | Promise<unknown>;
};

export function actionColumn(width = 200): TableColumn {
  return { title: "操作", dataIndex: "actions", widget: "button", width, fixed: "right" };
}

export function TablePanel({
  title,
  actions = [],
  columns,
  records,
  loading,
  treeField,
  height = 560,
  pagination = false,
  page,
  pageSize,
  total,
  onPageChange,
  onRefresh,
  onAction,
  onCellClick,
}: {
  title: string;
  actions?: TablePanelAction[];
  columns: TableColumn[];
  records: Record<string, unknown>[];
  loading?: boolean;
  treeField?: string;
  height?: number;
  pagination?: boolean;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number, pageSize: number) => void;
  onRefresh?: () => void | Promise<unknown>;
  onAction?: (label: string, record: Record<string, unknown>) => void;
  onCellClick?: (cell: { field: string; row: number; value: unknown; record?: Record<string, unknown> }) => void;
}) {
  const props: TableProps = {
    title: "",
    description: "",
    columns,
    pagination,
    showHeader: true,
    rowSelection: "none",
    showIndex: !treeField,
    height,
    inlineEdit: true,
  };
  return (
    <Card props={{ title }}>
      {actions.length > 0 ? (
        <Row props={{ align: "start", gap: 8 }}>
          {actions.map((action) => (
            <Button
              key={action.label}
              size="small"
              variant={action.primary ? "primary" : "default"}
              props={{ title: action.label, description: "", action: action.label }}
              onAction={() => action.onClick()}
            />
          ))}
        </Row>
      ) : null}
      <Table
        props={props}
        records={records}
        total={total}
        page={page}
        pageSize={pageSize}
        loading={loading}
        treeField={treeField}
        onPageChange={onPageChange}
        onRefresh={onRefresh}
        onCellClick={(cell) => {
          if (cell.record && cell.field === "actions" && cell.value) {
            onAction?.(String(Array.isArray(cell.value) ? cell.value[0] ?? "" : cell.value), cell.record);
          }
          onCellClick?.(cell);
        }}
      />
    </Card>
  );
}
