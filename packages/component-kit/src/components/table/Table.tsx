import type { FieldOption, TableColumn, TableProps } from "@ai-admin/page-schema";
import type { ColumnsDefine, ListTable as ListTableInstance } from "@visactor/vtable";
import { ListTable } from "@visactor/react-vtable";
import { FilterPlugin } from "@visactor/vtable-plugins";
import { Button, Checkbox, Empty, Flex, Pagination, Popover, Select, Spin, Typography } from "antd";
import { useEffect, useMemo, useRef, useState } from "react";
import { createCanvasTableTheme } from "./canvas-table-theme";
import { usePageDataContext, usePageState } from "../page/page-data";
import { createCustomMergeCell, leafColumns, mapColumns, parseCellNumber, summaryFieldValue, withSummary } from "./canvas-table-columns";
import { cellWidget } from "./cell-widgets";
import { loadRemoteOptions } from "../select/remote-options";

type Summary = {
  visible: boolean;
  count: number;
  sum: number;
  avg: number;
};

const hiddenSummary: Summary = { visible: false, count: 0, sum: 0, avg: 0 };

function visibleColumns(columns: TableColumn[], hidden: Set<string>): TableColumn[] {
  return columns.flatMap((column) => {
    if (column.children?.length) {
      const children = visibleColumns(column.children, hidden);
      return children.length ? [{ ...column, children }] : [];
    }
    return hidden.has(column.dataIndex) ? [] : [column];
  });
}

function ToolIcon({ children }: { children: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d={children} />
    </svg>
  );
}

function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function summarizeCells(
  cells: { col: number; row: number; value?: unknown; dataValue?: unknown; cellLocation?: string }[][],
) {
  const seen = new Set<string>();
  let count = 0;
  let sum = 0;
  let numericCount = 0;
  for (const rowCells of cells) {
    for (const cell of rowCells) {
      if (cell.cellLocation === "columnHeader" || cell.row <= 0) {
        continue;
      }
      const key = `${cell.col},${cell.row}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      count += 1;
      const numeric = parseCellNumber(cell.dataValue ?? cell.value);
      if (numeric != null) {
        numericCount += 1;
        sum += numeric;
      }
    }
  }
  if (count < 2) {
    return hiddenSummary;
  }
  return {
    visible: true,
    count,
    sum,
    avg: numericCount > 0 ? sum / numericCount : 0,
  };
}

export function Table({
  props,
  records = [],
  total,
  page: pageProp,
  pageSize: pageSizeProp,
  loading = false,
  onPageChange,
  onRefresh,
  onSortChange,
  onSelectionChange,
  onColumnResize,
  onCellClick,
  onCellDblClick,
  treeField,
}: {
  props: TableProps;
  records?: Record<string, unknown>[];
  treeField?: string;
  total?: number;
  page?: number;
  pageSize?: number;
  loading?: boolean;
  onPageChange?: (page: number, pageSize: number) => void;
  onRefresh?: () => void | Promise<unknown>;
  onSortChange?: (field: string, order: "asc" | "desc" | "normal") => void;
  onSelectionChange?: (args: { col: number; row: number; checked: boolean }) => void;
  onColumnResize?: (field: string, width: number) => void;
  onCellClick?: (args: { field: string; row: number; value: unknown; record?: Record<string, unknown> }) => void;
  onCellDblClick?: (args: { field: string; row: number; value: unknown; record?: Record<string, unknown> }) => void;
}) {
  const data = usePageDataContext();
  const state = usePageState();
  const formatterPage = useMemo(
    () => ({ state, records, total: total ?? records.length, query: data.query, source: data.source }),
    [data.query, data.source, records, state, total],
  );
  const [innerPage, setInnerPage] = useState(pageProp ?? 1);
  const [innerPageSize, setInnerPageSize] = useState(pageSizeProp ?? 10);
  const page = pageProp ?? innerPage;
  const pageSize = pageSizeProp ?? innerPageSize;
  const [summary, setSummary] = useState<Summary>(hiddenSummary);
  const [hiddenFields, setHiddenFields] = useState<string[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [fullHeight, setFullHeight] = useState(0);
  const tableRef = useRef<ListTableInstance | null>(null);
  const height = fullscreen ? fullHeight : (props.height ?? 320);
  const filterPlugin = useMemo(
    () =>
      new FilterPlugin({
        id: "column-filter",
        defaultEnabled: false,
        enableFilter: (_field, column) =>
          (column as { filter?: boolean }).filter === true,
      }),
    [],
  );
  const [remoteOptions, setRemoteOptions] = useState<Record<string, FieldOption[]>>({});
  const remoteKey = leafColumns(props.columns)
    .map((column) =>
      column.optionsSource?.url
        ? [
            column.dataIndex,
            column.optionsSource.url,
            column.optionsSource.method ?? "",
            column.optionsSource.listKey ?? "",
            column.optionsSource.valueKey ?? "",
            column.optionsSource.labelKey ?? "",
            column.optionsSource.descriptionKey ?? "",
          ].join("\u0001")
        : "",
    )
    .join("\u0002");
  useEffect(() => {
    const targets = leafColumns(props.columns).filter(
      (column) =>
        cellWidget(column.widget).format === "options" && column.optionsSource?.url?.trim(),
    );
    if (targets.length === 0) {
      setRemoteOptions({});
      return;
    }
    let cancelled = false;
    Promise.all(
      targets.map(async (column) => {
        try {
          return [column.dataIndex, await loadRemoteOptions(column.optionsSource!)] as const;
        } catch {
          return [column.dataIndex, []] as const;
        }
      }),
    ).then((entries) => {
      if (!cancelled) {
        setRemoteOptions(Object.fromEntries(entries));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [remoteKey, props.columns]);
  useEffect(() => {
    if (!fullscreen) {
      return;
    }
    const update = () => setFullHeight(Math.max(240, window.innerHeight - 148));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFullscreen(false);
      }
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);
  const columns = useMemo(() => {
    const apply = (column: (typeof props.columns)[number]): (typeof props.columns)[number] => {
      if (column.children?.length) {
        return { ...column, children: column.children.map(apply) };
      }
      const loaded = remoteOptions[column.dataIndex];
      return loaded ? { ...column, options: loaded } : column;
    };
    return props.columns.map(apply);
  }, [props.columns, remoteOptions]);
  const shownColumns = useMemo(
    () => visibleColumns(columns, new Set(hiddenFields)),
    [columns, hiddenFields],
  );
  const tableRecords = useMemo(
    () => (props.showSummary ? withSummary(shownColumns, records) : records),
    [props.showSummary, records, shownColumns],
  );
  const option = useMemo(() => {
    const rowMerge = props.merge;
    const layout = mapColumns(shownColumns, props.rowSelection, props.mergeFields, formatterPage, rowMerge);
    const columns = treeField
      ? layout.columns.map((column) => (column.field === treeField ? { ...column, tree: true } : column))
      : layout.columns;
    return {
      columns: columns as ColumnsDefine,
      ...(treeField ? { hierarchyExpandLevel: 99, hierarchyIndent: 20 } : {}),
      frozenColCount: layout.frozenColCount,
      rightFrozenColCount: layout.rightFrozenColCount,
      records: tableRecords,
      showHeader: props.showHeader !== false,
      bottomFrozenRowCount: props.showSummary && records.length > 0 ? 1 : 0,
      rowSeriesNumber: props.showIndex
        ? {
            title: "序号",
            width: 52,
            headerStyle: { textAlign: "center" as const },
            style: { textAlign: "center" as const },
            format: (_col?: number, row?: number, table?: { columnHeaderLevelCount?: number }) => {
              const headerCount = table?.columnHeaderLevelCount ?? 1;
              const index = (row ?? 0) - headerCount + 1;
              if (props.showSummary && records.length > 0 && index === records.length + 1) {
                return "";
              }
              if (index <= 0) {
                return "";
              }
              return props.pagination ? (page - 1) * pageSize + index : index;
            },
          }
        : undefined,
      autoFillWidth: true,
      widthMode: "standard" as const,
      heightMode: "standard" as const,
      defaultRowHeight: 36,
      defaultHeaderRowHeight: 36,
      defaultColWidth: 120,
      maxFrozenWidth: "100%",
      columnResizeMode: "all" as const,
      limitMinWidth: true,
      hover: { highlightMode: "row" as const, disableHeaderHover: true },
      select: { highlightMode: "row" as const, disableHeaderSelect: true },
      tooltip: {
        renderMode: "html" as const,
        isShowOverflowTextTooltip: (col: number) => layout.overflow[col] !== false,
        confine: true,
      },
      keyboardOptions: {
        copySelected: true,
        moveSelectedCellOnArrowKeys: true,
        moveFocusCellOnTab: true,
        moveFocusCellOnEnter: true,
      },
      editCellTrigger: "click" as const,
      customMergeCell: createCustomMergeCell(shownColumns, props.mergeFields, formatterPage, rowMerge),
      plugins: [filterPlugin],
      emptyTip: records.length === 0 ? undefined : { text: "" },
      theme: createCanvasTableTheme(props.hoverColor || "#f5f5f5"),
    };
  }, [filterPlugin, formatterPage, page, pageSize, props, records.length, shownColumns, tableRecords, treeField]);

  const buttonFields = new Set(
    leafColumns(props.columns)
      .filter((column) => cellWidget(column.widget).cellType === "button")
      .map((column) => column.dataIndex),
  );
  const readCell = (event: { field?: unknown; col: number; row: number; value?: unknown; dataValue?: unknown; cellLocation?: string; target?: { name?: string } }) => {
    if (event.cellLocation === "columnHeader" || typeof event.field !== "string" || event.field === "__selection") {
      return null;
    }
    const raw = event.dataValue ?? event.value;
    const name = event.target?.name;
    const empty = raw == null || raw === "";
    const picked = Boolean(name && name !== "button" && (Array.isArray(raw) || (empty && buttonFields.has(event.field))));
    const value = picked ? name : raw;
    const origin = tableRef.current?.getCellOriginRecord(event.col, event.row);
    const record = origin && typeof origin === "object" && !Array.isArray(origin) ? (origin as Record<string, unknown>) : undefined;
    return { field: event.field, row: event.row, value, record };
  };

  const showLoading = loading || refreshing;
  const refresh = async () => {
    if (showLoading) {
      return;
    }
    setRefreshing(true);
    try {
      if (onRefresh) {
        await onRefresh();
        return;
      }
      setRefreshKey((key) => key + 1);
      await onPageChange?.(page, pageSize);
    } catch {
      // 数据源会把失败原因写到页面上。
    } finally {
      setRefreshing(false);
    }
  };
  const columnChoices = leafColumns(props.columns);
  const hideColumn = (field: string, visible: boolean) => {
    setHiddenFields((current) => {
      if (visible) {
        return current.filter((item) => item !== field);
      }
      if (current.length >= columnChoices.length - 1) {
        return current;
      }
      return current.includes(field) ? current : [...current, field];
    });
  };
  return (
    <div
      style={
        fullscreen
          ? {
              position: "fixed",
              inset: 12,
              zIndex: 80,
              display: "flex",
              flexDirection: "column",
              padding: 12,
              background: "#fff",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.16)",
            }
          : { width: "100%" }
      }
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
        <div style={{ minWidth: 0 }}>
          <Typography.Text strong>{props.title}</Typography.Text>
          {props.description ? (
            <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
              {props.description}
            </Typography.Paragraph>
          ) : null}
        </div>
        <div style={{ display: "flex", flexShrink: 0, alignItems: "center", gap: 8 }}>
          <Select
            allowClear
            showSearch
            size="small"
            placeholder="查找列"
            style={{ width: 132 }}
            optionFilterProp="label"
            options={columnChoices.map((column) => ({ value: column.dataIndex, label: column.title }))}
            onChange={(field) => {
              if (typeof field !== "string") {
                return;
              }
              const col = tableRef.current?.getTableIndexByField(field);
              if (typeof col === "number" && col >= 0) {
                tableRef.current?.scrollToCol(col);
              }
            }}
          />
          <Popover
            trigger="click"
            placement="bottomRight"
            content={
              <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 240, overflow: "auto" }}>
                {columnChoices.map((column) => (
                  <Checkbox
                    key={column.dataIndex}
                    checked={!hiddenFields.includes(column.dataIndex)}
                    onChange={(event) => hideColumn(column.dataIndex, event.target.checked)}
                  >
                    {column.title}
                  </Checkbox>
                ))}
              </div>
            }
          >
            <Button size="small" aria-label="列设置" icon={<ToolIcon>M2 2h3v3H2zM8 2h4v3H8zM2 8h3v4H2zM8 8h4v4H8z</ToolIcon>} />
          </Popover>
          <Button
            size="small"
            aria-label={fullscreen ? "退出全屏" : "全屏"}
            icon={<ToolIcon>{fullscreen ? "M5 2v3H2M9 2v3h3M5 12V9H2M9 12V9h3" : "M2 5V2h3M9 2h3v3M2 9v3h3M12 9v3H9"}</ToolIcon>}
            onClick={() =>
              setFullscreen((open) => {
                if (!open) {
                  setFullHeight(Math.max(240, window.innerHeight - 148));
                }
                return !open;
              })
            }
          />
          <Button
            size="small"
            aria-label="刷新"
            icon={<ToolIcon>M11 3a5 5 0 1 0 1.5 3.5M11 3V1m0 2H9</ToolIcon>}
            loading={refreshing}
            disabled={showLoading}
            onClick={() => {
              void refresh();
            }}
          />
        </div>
      </div>
      <div style={{ position: "relative", height }}>
        <ListTable
          key={refreshKey}
          option={option}
          height={height}
          onReady={(instance) => {
            tableRef.current = instance.isListTable() ? (instance as ListTableInstance) : null;
          }}
          onChangeCellValue={(event) => {
            if (!props.showSummary || typeof event.field !== "string") {
              return;
            }
            const table = tableRef.current;
            const headerCount = table?.columnHeaderLevelCount ?? 1;
            if (!table || event.row < headerCount || event.row >= table.rowCount - 1) {
              return;
            }
            const source = table.records;
            if (!Array.isArray(source) || source.length < 2) {
              return;
            }
            const next = summaryFieldValue(shownColumns, source.slice(0, -1), event.field);
            if (next == null || source[source.length - 1]?.[event.field] === next) {
              return;
            }
            table.changeCellValue(event.col, table.rowCount - 1, next === "" ? null : next);
          }}
          onSortClick={(event) => {
            if (typeof event.field !== "string") {
              return;
            }
            const order =
              event.order === "desc" || event.order === "DESC"
                ? "desc"
                : event.order === "asc" || event.order === "ASC"
                  ? "asc"
                  : "normal";
            onSortChange?.(event.field, order);
          }}
          onCheckboxStateChange={(event) => {
            onSelectionChange?.({ col: event.col, row: event.row, checked: event.checked });
          }}
          onRadioStateChange={(event) => {
            onSelectionChange?.({ col: event.col, row: event.row, checked: true });
          }}
          onResizeColumnEnd={(event) => {
            const layout = mapColumns(props.columns, props.rowSelection, [], formatterPage);
            const field = layout.fields[event.col];
            const width = event.colWidths[event.col];
            if (typeof field === "string" && field !== "__selection" && typeof width === "number") {
              onColumnResize?.(field, width);
            }
          }}
          onClickCell={(event) => {
            const cell = readCell(event);
            if (cell) {
              onCellClick?.(cell);
            }
          }}
          onDblClickCell={(event) => {
            const cell = readCell(event);
            if (cell) {
              onCellDblClick?.(cell);
            }
          }}
          onDragSelectEnd={(event) => {
            setSummary(summarizeCells(event.cells));
          }}
          onSelectedClear={() => setSummary(hiddenSummary)}
          onMouseLeaveTable={() => setSummary(hiddenSummary)}
        />
        {records.length === 0 && !showLoading ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 36,
              bottom: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" />
          </div>
        ) : null}
        {summary.visible ? (
          <div
            style={{
              position: "absolute",
              right: 12,
              bottom: 12,
              display: "flex",
              gap: 12,
              padding: "6px 10px",
              borderRadius: 6,
              background: "rgba(0, 0, 0, 0.75)",
              color: "#fff",
              fontSize: 12,
              pointerEvents: "none",
            }}
          >
            <span>计数 {summary.count}</span>
            <span>求和 {formatNumber(summary.sum)}</span>
            <span>平均值 {formatNumber(summary.avg)}</span>
          </div>
        ) : null}
        {showLoading ? (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 5,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              background: "rgba(255, 255, 255, 0.72)",
            }}
          >
            <Spin />
            <span style={{ color: "rgba(0, 0, 0, 0.65)", fontSize: 14 }}>加载中</span>
          </div>
        ) : null}
      </div>
      {props.pagination ? (
        <Flex justify="flex-end" style={{ marginTop: 12 }}>
          <Pagination
            current={page}
            pageSize={pageSize}
            total={total ?? records.length}
            disabled={showLoading}
            showSizeChanger
            pageSizeOptions={[10, 20, 50]}
            onChange={(nextPage, nextPageSize) => {
              if (pageProp == null) {
                setInnerPage(nextPage);
              }
              if (pageSizeProp == null) {
                setInnerPageSize(nextPageSize);
              }
              onPageChange?.(nextPage, nextPageSize);
            }}
          />
        </Flex>
      ) : null}
    </div>
  );
}
