import type { TableColumn, TableProps } from "@ai-admin/page-schema";
import { Button } from "../button/Button";
import { CardView, RowView } from "../layout/LayoutViews";
import { TableView } from "./TableView";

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
  onRefresh,
  onAction,
}: {
  title: string;
  actions?: TablePanelAction[];
  columns: TableColumn[];
  records: Record<string, unknown>[];
  loading?: boolean;
  treeField?: string;
  height?: number;
  onRefresh?: () => void | Promise<void>;
  onAction?: (label: string, record: Record<string, unknown>) => void;
}) {
  const props: TableProps = {
    title: "",
    description: "",
    columns,
    pagination: false,
    showHeader: true,
    rowSelection: "none",
    showIndex: !treeField,
    height,
  };
  return (
    <CardView props={{ title }}>
      {actions.length > 0 ? (
        <RowView props={{ align: "start", gap: 8 }}>
          {actions.map((action) => (
            <Button
              key={action.label}
              size="small"
              variant={action.primary ? "primary" : "default"}
              props={{ title: action.label, description: "", action: action.label }}
              onAction={() => action.onClick()}
            />
          ))}
        </RowView>
      ) : null}
      <TableView
        props={props}
        records={records}
        loading={loading}
        treeField={treeField}
        onRefresh={onRefresh}
        onCellClick={(cell) => {
          if (cell.field === "actions" && typeof cell.value === "string" && cell.record) {
            onAction?.(cell.value, cell.record);
          }
        }}
      />
    </CardView>
  );
}
