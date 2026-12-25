import type { FieldOption, TableColumn, TableProps } from "@ai-admin/page-schema";
import { FormDialog } from "../dialog/FormDialog";
import { ExportDialog } from "./ExportDialog";
import {
  buildExportBlob,
  configuredExportUrlOf,
  downloadBackendExport,
  downloadBlob,
  exportableColumns,
  exportJobsUrlOf,
  exportResourceOf,
  fileNameWithExt,
  uploadExportJobFile,
  type ExportDialogValues,
} from "./export-file";
import { configuredImportUrlOf, pickImportFile, uploadImportFile } from "./import-file";
import { useFeedback } from "../feedback/feedback";
import type { ColumnsDefine, ListTable as ListTableInstance } from "@visactor/vtable";
import { ListTable } from "@visactor/react-vtable";
import { FilterPlugin } from "@visactor/vtable-plugins";
import { Button, Checkbox, Empty, Flex, Pagination, Popover, Select, Spin, Typography } from "antd";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createCanvasTableTheme } from "./canvas-table-theme";
import { usePageDataContext, usePageState } from "../page/page-data";
import { useSplitPaneFill } from "../layout/Layout";
import { useParentLink } from "../page/parent-link-context";
import { createCustomMergeCell, leafColumns, mapColumns, parseCellNumber, summaryFieldValue, withSummary } from "./canvas-table-columns";
import { cellWidget } from "./cell-widgets";
import {
  cloneTableRecords,
  collectDirtyRows,
  createTableRow,
  findTableRecord,
  flattenTableRecords,
  insertTableRecord,
  isColumnEditable,
  isDirtyCell,
  patchTableRecords,
  removeTableRecords,
  tableFormFields,
  tableRowKey,
  validateTableRecords,
} from "./column-rules";
import { loadRemoteOptions } from "../select/remote-options";
import {
  collectRemoveRows,
  persistTableDelete,
  persistTableRows,
  persistedRemoveIds,
  splitSaveRows,
} from "./table-save";
import { useTables } from "../page/table-state";

type Summary = {
  visible: boolean;
  count: number;
  sum: number;
  avg: number;
};

const hiddenSummary: Summary = { visible: false, count: 0, sum: 0, avg: 0 };

function sameSelectedRecord(
  record: Record<string, unknown>,
  target: Record<string, unknown>,
  rowKey: string,
) {
  if (record === target) {
    return true;
  }
  if (record.$tempId != null && record.$tempId !== "" && record.$tempId === target.$tempId) {
    return true;
  }
  const key = target[rowKey];
  if (key != null && key !== "" && String(record[rowKey] ?? "") === String(key)) {
    return true;
  }
  const recordKey = record[rowKey];
  if ((recordKey == null || recordKey === "") && (key == null || key === "") && !record.$tempId && !target.$tempId) {
    return JSON.stringify(record) === JSON.stringify(target);
  }
  return false;
}

function parseCsv(text: string) {
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    if (char !== "\r") {
      cell += char;
    }
  }
  if (cell || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((item) => item.some((value) => value.trim() !== ""));
}

function pickCsvText() {
  return new Promise<string | null>((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,text/csv";
    input.style.display = "none";
    const finish = (file: File | null) => {
      input.remove();
      if (!file) {
        resolve(null);
        return;
      }
      file.text().then(resolve, reject);
    };
    input.addEventListener("change", () => finish(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => finish(null));
    document.body.appendChild(input);
    input.click();
  });
}

function rowsFromCsv(text: string, columns: TableColumn[]) {
  const parsed = parseCsv(text);
  if (parsed.length < 2) {
    throw new Error("导入文件没有数据行");
  }
  const leaves = columns.filter((column) => column.widget !== "button" && column.widget !== "group" && column.dataIndex);
  const headers = parsed[0].map((item) => item.trim());
  const fields = headers.map((header) => {
    const matched = leaves.find((column) => column.title === header || column.dataIndex === header);
    return matched?.dataIndex ?? "";
  });
  if (fields.every((field) => !field)) {
    throw new Error("导入文件的表头和表格列对不上");
  }
  return parsed.slice(1).map((cells) => {
    const patch: Record<string, unknown> = {};
    fields.forEach((field, index) => {
      if (field) {
        patch[field] = cells[index] ?? "";
      }
    });
    return patch;
  });
}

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
  id,
  props,
  records = [],
  total,
  page: pageProp,
  pageSize: pageSizeProp,
  loading = false,
  filled,
  onPageChange,
  onRefresh,
  onSortChange,
  onSelectionChange,
  onColumnResize,
  onCellClick,
  onCellDblClick,
  onCellChange,
  treeField,
  rowKey,
  childrenKey,
  parentField,
  toolbar,
}: {
  id?: string;
  props: TableProps;
  records?: Record<string, unknown>[];
  treeField?: string;
  rowKey?: string;
  childrenKey?: string;
  parentField?: string;
  toolbar?: ReactNode;
  total?: number;
  page?: number;
  pageSize?: number;
  loading?: boolean;
  filled?: boolean;
  onPageChange?: (page: number, pageSize: number) => void;
  onRefresh?: () => void | Promise<unknown>;
  onSortChange?: (field: string, order: "asc" | "desc" | "normal") => void;
  onSelectionChange?: (args: { col: number; row: number; checked: boolean }) => void;
  onColumnResize?: (field: string, width: number) => void;
  onCellClick?: (args: { field: string; row: number; value: unknown; record?: Record<string, unknown> }) => void;
  onCellDblClick?: (args: { field: string; row: number; value: unknown; record?: Record<string, unknown> }) => void;
  onCellChange?: (args: {
    field: string;
    row: number;
    value: unknown;
    previous: unknown;
    record?: Record<string, unknown>;
  }) => void;
}) {
  const data = usePageDataContext();
  const state = usePageState();
  const tables = useTables();
  const parentLink = useParentLink();
  const parentLinkRef = useRef(parentLink);
  parentLinkRef.current = parentLink;
  const feedback = useFeedback();
  const resolvedRowKey = tableRowKey(rowKey ?? props.rowKey);
  const resolvedChildrenKey = childrenKey?.trim() || "children";
  const recordsKey = JSON.stringify(records, (key, value) => (key === "hierarchyState" ? undefined : value));
  const [innerRecords, setInnerRecords] = useState(() => cloneTableRecords(records));
  const recordsRef = useRef(innerRecords);
  recordsRef.current = innerRecords;
  const baselineRef = useRef(cloneTableRecords(records));
  const localMutationRef = useRef(0);
  const seenLocalMutationRef = useRef(0);
  const appliedRecordsKeyRef = useRef<string | null>(null);
  const [dirtyEpoch, setDirtyEpoch] = useState(0);
  const markLocalMutation = () => {
    localMutationRef.current += 1;
  };
  const commitBaseline = (next: Record<string, unknown>[]) => {
    baselineRef.current = cloneTableRecords(next);
    setDirtyEpoch((value) => value + 1);
  };
  useEffect(() => {
    setInnerRecords(cloneTableRecords(records));
  }, [recordsKey]);
  useEffect(() => {
    if (!id || !parentLinkRef.current) {
      return;
    }
    parentLinkRef.current.report(id, {
      records: innerRecords,
      filled: filled ?? (records !== undefined && !loading),
      loading: Boolean(loading),
    });
  }, [filled, id, innerRecords, loading, records]);
  useEffect(() => {
    if (appliedRecordsKeyRef.current === recordsKey) {
      return;
    }
    appliedRecordsKeyRef.current = recordsKey;
    if (localMutationRef.current !== seenLocalMutationRef.current) {
      seenLocalMutationRef.current = localMutationRef.current;
      return;
    }
    baselineRef.current = cloneTableRecords(records);
    setDirtyEpoch((value) => value + 1);
  }, [recordsKey]);
  const rowSelection = props.rowSelection ?? "checkbox";
  const [selectedRows, setSelectedRows] = useState<Record<string, unknown>[]>([]);
  const selectedRef = useRef(selectedRows);
  selectedRef.current = selectedRows;
  const selectRow = (row: Record<string, unknown>) => {
    const mode = propsRef.current.rowSelection ?? "checkbox";
    if (mode === "radio") {
      setSelectedRows([row]);
    } else if (mode === "checkbox") {
      setSelectedRows((current) => [
        ...current.filter((item) => !sameSelectedRecord(row, item, resolvedRowKey)),
        row,
      ]);
    }
  };
  useEffect(() => {
    const live = flattenTableRecords(innerRecords, resolvedChildrenKey);
    setSelectedRows((current) =>
      current.filter((item) => live.some((record) => sameSelectedRecord(record, item, resolvedRowKey))),
    );
  }, [innerRecords, resolvedChildrenKey, resolvedRowKey]);
  const formatterPage = useMemo(
    () => ({ state, records: innerRecords, total: total ?? innerRecords.length, query: data.query, source: data.source }),
    [data.query, data.source, innerRecords, state, total],
  );
  const currentRow = id && parentLink?.isParent(id) ? parentLink.currentRow(id) : undefined;
  const [contextRow, setContextRow] = useState<Record<string, unknown> | undefined>();
  const [dialogPatch, setDialogPatch] = useState<Record<string, unknown> | null>(null);
  const inlineEdit = props.inlineEdit !== false;
  const ruleView = useMemo(
    () => ({
      page: formatterPage,
      records: innerRecords,
      contextRow,
      rowKey: resolvedRowKey,
      inlineEdit,
      dirtyEpoch,
      isDirtyCell: (record: Record<string, unknown> | undefined, field: string) =>
        isDirtyCell(record, field, baselineRef.current, resolvedRowKey, resolvedChildrenKey),
      isCurrentRow: currentRow
        ? (record: Record<string, unknown> | undefined) => Boolean(record && sameSelectedRecord(record, currentRow, resolvedRowKey))
        : undefined,
    }),
    [contextRow, currentRow, dirtyEpoch, formatterPage, inlineEdit, innerRecords, resolvedChildrenKey, resolvedRowKey],
  );
  const propsRef = useRef(props);
  propsRef.current = props;
  const pageRef = useRef(formatterPage);
  pageRef.current = formatterPage;
  const dataRef = useRef(data);
  dataRef.current = data;
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const feedbackRef = useRef(feedback);
  feedbackRef.current = feedback;
  const silentChangeRef = useRef(false);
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
  const [paneHeight, setPaneHeight] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const exportWait = useRef<{ resolve: (value: { count: number }) => void } | null>(null);
  const tableRef = useRef<ListTableInstance | null>(null);
  const paneBodyRef = useRef<HTMLDivElement | null>(null);
  const paneFill = useSplitPaneFill();
  const height = fullscreen ? fullHeight : paneFill && paneHeight > 0 ? paneHeight : (props.height ?? 320);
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
  useEffect(() => {
    if (!paneFill || fullscreen) {
      return;
    }
    const node = paneBodyRef.current;
    if (!node) {
      return;
    }
    const update = () => setPaneHeight(Math.max(160, Math.floor(node.clientHeight)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [fullscreen, paneFill]);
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
  const tableRecords = useMemo(() => {
    const cloned = cloneTableRecords(innerRecords);
    return props.showSummary ? withSummary(shownColumns, cloned) : cloned;
  }, [innerRecords, props.showSummary, shownColumns]);
  const option = useMemo(() => {
    const rowMerge = props.merge;
    const layout = mapColumns(shownColumns, rowSelection, props.mergeFields, formatterPage, rowMerge, ruleView);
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
      bottomFrozenRowCount: props.showSummary && innerRecords.length > 0 ? 1 : 0,
      rowSeriesNumber: props.showIndex
        ? {
            title: "序号",
            width: 52,
            headerStyle: { textAlign: "center" as const },
            style: { textAlign: "center" as const },
            format: (_col?: number, row?: number, table?: { columnHeaderLevelCount?: number }) => {
              const headerCount = table?.columnHeaderLevelCount ?? 1;
              const index = (row ?? 0) - headerCount + 1;
              if (props.showSummary && innerRecords.length > 0 && index === innerRecords.length + 1) {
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
      emptyTip: innerRecords.length === 0 ? undefined : { text: "" },
      theme: createCanvasTableTheme(props.hoverColor || "#f5f5f5"),
    };
  }, [filterPlugin, formatterPage, innerRecords.length, page, pageSize, props, ruleView, shownColumns, tableRecords, treeField]);
  useEffect(() => {
    if (rowSelection !== "checkbox") {
      return;
    }
    const frame = requestAnimationFrame(() => {
      const table = tableRef.current;
      if (!table) {
        return;
      }
      const headerCount = table.columnHeaderLevelCount ?? 1;
      let col = -1;
      for (let index = 0; index < table.colCount; index += 1) {
        if (table.getHeaderField(index, 0) === "__selection") {
          col = index;
          break;
        }
      }
      if (col < 0) {
        return;
      }
      const last = props.showSummary ? table.rowCount - 1 : table.rowCount;
      for (let row = headerCount; row < last; row += 1) {
        const origin = table.getCellOriginRecord(col, row);
        if (!origin || typeof origin !== "object" || Array.isArray(origin)) {
          continue;
        }
        const record = origin as Record<string, unknown>;
        const checked = selectedRows.some((item) => sameSelectedRecord(record, item, resolvedRowKey));
        if (table.getCellCheckboxState(col, row) !== checked) {
          table.setCellCheckboxState(col, row, checked);
        }
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [option, props.showSummary, resolvedRowKey, rowSelection, selectedRows]);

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
  const parentPatch = (patch?: Record<string, unknown>) => {
    if (!id || !parentLinkRef.current?.isChild(id)) {
      return patch;
    }
    return { ...(patch ?? {}), ...parentLinkRef.current.requireParentQuery(id) };
  };
  const insertNewRow = (patch?: Record<string, unknown>) => {
    const row = createTableRow(propsRef.current.columns, parentPatch(patch));
    const live = dataRef.current.live().records;
    markLocalMutation();
    selectRow(row);
    if (dataRef.current.active || live.length > 0) {
      const next = [row, ...live];
      dataRef.current.write({ records: next, total: (dataRef.current.live().total ?? live.length) + 1 });
      return row;
    }
    const parentKey = parentField ? String(row[parentField] ?? "") : "";
    setInnerRecords((current) =>
      insertTableRecord(current, row, {
        parentKey: parentKey || undefined,
        rowKey: resolvedRowKey,
        childrenKey: resolvedChildrenKey,
      }),
    );
    return row;
  };
  useEffect(() => {
    if (!id || !tables) {
      return;
    }
    return tables.attach(id, {
      validate: () =>
        validateTableRecords(
          propsRef.current.columns,
          recordsRef.current,
          pageRef.current,
          resolvedRowKey,
          childrenKey,
        ),
      writeRow: (probe, patch) => {
        const live = dataRef.current.live().records;
        const list = dataRef.current.active || live.length > 0 ? live : recordsRef.current;
        const target = findTableRecord(list, probe, resolvedRowKey, resolvedChildrenKey);
        if (!target) {
          throw new Error("找不到要写入的行");
        }
        const next = patchTableRecords(list, target, patch, resolvedRowKey, resolvedChildrenKey);
        markLocalMutation();
        if (dataRef.current.active || live.length > 0) {
          dataRef.current.write({ records: next });
        } else {
          setInnerRecords(next);
        }
        return { ...target, ...patch };
      },
      addRow: (patch) => {
        const next = parentPatch(patch);
        if (propsRef.current.inlineEdit === false) {
          setDialogPatch(next ?? {});
          return { pending: true, ...(next ?? {}) };
        }
        return insertNewRow(next);
      },
      hasDirty: () => {
        const fields = leafColumns(propsRef.current.columns).map((column) => column.dataIndex);
        return (
          collectDirtyRows(
            recordsRef.current,
            baselineRef.current,
            fields,
            resolvedRowKey,
            resolvedChildrenKey,
          ).length > 0
        );
      },
      removeRows: async () => {
        const selected = selectedRef.current;
        if (selected.length === 0) {
          throw new Error("请先勾选要删除的行");
        }
        const live = dataRef.current.live().records;
        const list = dataRef.current.active || live.length > 0 ? live : recordsRef.current;
        const targets = collectRemoveRows(list, selected, resolvedRowKey, resolvedChildrenKey);
        const ids = persistedRemoveIds(targets, resolvedRowKey);
        const removeUrl = propsRef.current.apis?.remove?.url?.trim() ?? "";
        if (removeUrl && ids.length > 0) {
          const confirmed = await feedbackRef.current.confirm("删除选中行", "删除后不能恢复，确定删除吗？", true);
          if (!confirmed) {
            return selected;
          }
          await persistTableDelete({ apis: propsRef.current.apis, ids });
          if (onRefreshRef.current) {
            await onRefreshRef.current();
            setSelectedRows([]);
            return selected;
          }
        }
        const next = removeTableRecords(list, selected, resolvedRowKey, resolvedChildrenKey);
        const removed = flattenTableRecords(list, resolvedChildrenKey).length - flattenTableRecords(next, resolvedChildrenKey).length;
        markLocalMutation();
        if (dataRef.current.active || live.length > 0) {
          const total = dataRef.current.live().total;
          dataRef.current.write({
            records: next,
            total: typeof total === "number" ? Math.max(0, total - removed) : next.length,
          });
        } else {
          setInnerRecords(next);
        }
        setSelectedRows([]);
        return selected;
      },
      exportRows: () =>
        new Promise<{ count: number }>((resolve) => {
          exportWait.current = { resolve };
          setExportOpen(true);
        }),
      importRows: async () => {
        const importUrl = configuredImportUrlOf(
          propsRef.current.apis?.import?.url,
          dataRef.current.source?.url?.trim() || propsRef.current.source?.url?.trim() || "",
        );
        if (importUrl) {
          const file = await pickImportFile();
          if (!file) {
            return { count: 0 };
          }
          const done = await uploadImportFile({
            url: importUrl,
            method: propsRef.current.apis?.import?.method,
            file,
            columns: exportableColumns(propsRef.current.columns),
            menuName: propsRef.current.title?.trim() || undefined,
          });
          await onRefreshRef.current?.();
          return { count: (done.createdCount ?? 0) + (done.updatedCount ?? 0), message: done.message ?? undefined };
        }
        const text = await pickCsvText();
        if (text == null) {
          return { count: 0 };
        }
        const patches = rowsFromCsv(text, leafColumns(propsRef.current.columns));
        const rows = patches.map((patch) => createTableRow(propsRef.current.columns, patch));
        const live = dataRef.current.live().records;
        markLocalMutation();
        if (dataRef.current.active || live.length > 0) {
          dataRef.current.write({
            records: [...rows, ...live],
            total: (dataRef.current.live().total ?? live.length) + rows.length,
          });
        } else {
          setInnerRecords((current) => [...rows, ...current]);
        }
        return { count: rows.length };
      },
      saveRows: async () => {
        const fields = leafColumns(propsRef.current.columns).map((column) => column.dataIndex);
        const selectable = (propsRef.current.rowSelection ?? "checkbox") !== "none";
        const selected = selectedRef.current;
        if (selectable && selected.length === 0) {
          throw new Error("请先勾选要保存的行");
        }
        const changed = collectDirtyRows(
          recordsRef.current,
          baselineRef.current,
          fields,
          resolvedRowKey,
          resolvedChildrenKey,
        );
        const dirty = selectable
          ? changed.filter((row) => selected.some((item) => sameSelectedRecord(row, item, resolvedRowKey)))
          : changed;
        if (dirty.length === 0) {
          throw new Error(selectable ? "勾选的行没有修改" : "没有修改过的数据");
        }
        const records = validateTableRecords(
          propsRef.current.columns,
          dirty,
          pageRef.current,
          resolvedRowKey,
          childrenKey,
        );
        const sourceUrl = dataRef.current.source?.url?.trim() || propsRef.current.source?.url?.trim() || "";
        const apis = propsRef.current.apis;
        if (sourceUrl || apis?.create?.url?.trim() || apis?.update?.url?.trim()) {
          const payload = splitSaveRows(
            dirty,
            baselineRef.current,
            propsRef.current.columns,
            resolvedRowKey,
            resolvedChildrenKey,
          );
          await persistTableRows({ sourceUrl, apis, ...payload });
          await onRefreshRef.current?.();
        }
        commitBaseline(recordsRef.current);
        setSelectedRows((current) =>
          current.filter((item) => !dirty.some((row) => sameSelectedRecord(row, item, resolvedRowKey))),
        );
        return records;
      },
    });
  }, [parentField, resolvedChildrenKey, id, resolvedRowKey, shownColumns, tables]);
  const exportFields = useMemo(() => exportableColumns(props.columns), [props.columns]);
  const mergeFields = useMemo(
    () => [
      ...(props.mergeFields ?? []),
      ...leafColumns(props.columns)
        .filter((column) => column.merge)
        .map((column) => column.dataIndex),
    ],
    [props.columns, props.mergeFields],
  );
  const closeExport = (count: number) => {
    setExportOpen(false);
    setExporting(false);
    exportWait.current?.resolve({ count });
    exportWait.current = null;
  };
  const confirmExport = async (values: ExportDialogValues) => {
    if (!values.filename) {
      feedback.error("请填写文件名");
      return;
    }
    if (values.fields.length === 0) {
      feedback.error("请选择要导出的字段");
      return;
    }
    if (values.scope === "selected" && selectedRef.current.length === 0) {
      feedback.error("请先勾选要导出的行");
      return;
    }
    const columns = exportFields.filter((field) => values.fields.includes(field.field));
    setExporting(true);
    try {
      if (values.scope === "all") {
        const url = configuredExportUrlOf(propsRef.current.apis?.export?.url, dataRef.current.source?.url ?? "");
        if (!url) {
          throw new Error("当前表格没有全部数据导出接口");
        }
        await downloadBackendExport({
          url,
          method: propsRef.current.apis?.export?.method,
          query: dataRef.current.live().query,
          columns,
          values,
          mergeFields,
          menuName: propsRef.current.title?.trim() || undefined,
        });
        feedback.success("导出完成，文件已开始下载");
        closeExport(dataRef.current.live().total ?? 0);
        return;
      }
      const live = dataRef.current.live().records;
      const list = dataRef.current.active || live.length > 0 ? live : recordsRef.current;
      const rows =
        values.scope === "selected" ? selectedRef.current : flattenTableRecords(list, resolvedChildrenKey);
      const sourceUrl = dataRef.current.source?.url ?? "";
      const jobsUrl = exportJobsUrlOf(sourceUrl);
      if (!jobsUrl) {
        throw new Error("当前表格没有导出任务接口");
      }
      const filename = fileNameWithExt(values.filename, values.fileType);
      const blob = buildExportBlob(columns, rows, values.fileType, mergeFields);
      await uploadExportJobFile(jobsUrl, {
        blob,
        filename,
        fileType: values.fileType,
        menuName: propsRef.current.title?.trim() || undefined,
        resource: exportResourceOf(sourceUrl) || undefined,
        scope: values.scope,
        rowCount: rows.length,
      });
      downloadBlob(filename, blob);
      feedback.success(`已导出 ${rows.length} 行`);
      closeExport(rows.length);
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "导出失败");
      setExporting(false);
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
          : paneFill
            ? {
                width: "100%",
                flex: 1,
                minHeight: 0,
                height: "100%",
                display: "flex",
                flexDirection: "column",
              }
            : { width: "100%" }
      }
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: "flex", minWidth: 0, alignItems: "center", gap: 12 }}>
            {toolbar}
            {props.title ? <Typography.Text strong>{props.title}</Typography.Text> : null}
          </div>
          {props.description ? (
            <Typography.Paragraph type="secondary" style={{ marginBottom: 0, marginTop: props.title || toolbar ? 4 : 0 }}>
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
      <div
        ref={paneBodyRef}
        style={
          paneFill && !fullscreen
            ? { position: "relative", flex: 1, minHeight: 0, height }
            : { position: "relative", height }
        }
      >
        <ListTable
          key={refreshKey}
          option={option}
          height={height}
          onReady={(instance) => {
            tableRef.current = instance.isListTable() ? (instance as ListTableInstance) : null;
          }}
          onChangeCellValue={(event) => {
            const table = tableRef.current;
            if (!table || typeof event.field !== "string" || silentChangeRef.current) {
              return;
            }
            const headerCount = table.columnHeaderLevelCount ?? 1;
            const origin = table.getCellOriginRecord(event.col, event.row);
            const record = origin && typeof origin === "object" && !Array.isArray(origin) ? (origin as Record<string, unknown>) : undefined;
            const summaryRow = Boolean(props.showSummary && event.row >= table.rowCount - 1);
            const column = leafColumns(props.columns).find((item) => item.dataIndex === event.field);
            if (!summaryRow && record && column && !isColumnEditable(column, record, formatterPage, resolvedRowKey, inlineEdit)) {
              silentChangeRef.current = true;
              table.changeCellValue(event.col, event.row, event.rawValue ?? event.currentValue ?? null);
              silentChangeRef.current = false;
              return;
            }
            if (!summaryRow && record && event.currentValue !== event.changedValue) {
              const live = data.live().records;
              const list = data.active || live.length > 0 ? live : recordsRef.current;
              const target = findTableRecord(list, { row: record }, resolvedRowKey, resolvedChildrenKey) ?? record;
              const nextRecords = patchTableRecords(list, target, {
                [event.field]: event.changedValue === "" ? null : event.changedValue,
              }, resolvedRowKey, resolvedChildrenKey);
              markLocalMutation();
              if (data.active || live.length > 0) {
                data.write({ records: nextRecords });
              } else {
                setInnerRecords(nextRecords);
              }
              selectRow(findTableRecord(nextRecords, { row: record }, resolvedRowKey, resolvedChildrenKey) ?? record);
              setContextRow(record);
              onCellChange?.({
                field: event.field,
                row: event.row,
                value: event.changedValue,
                previous: event.currentValue,
                record: { ...record, [event.field]: event.changedValue === "" ? null : event.changedValue },
              });
            }
            if (!props.showSummary) {
              return;
            }
            if (event.row < headerCount || event.row >= table.rowCount - 1) {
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
            const table = tableRef.current;
            const headerCount = table?.columnHeaderLevelCount ?? 1;
            if (event.row < headerCount) {
              setSelectedRows(
                event.checked ? flattenTableRecords(recordsRef.current, resolvedChildrenKey) : [],
              );
            } else {
              const origin = table?.getCellOriginRecord(event.col, event.row);
              const record =
                origin && typeof origin === "object" && !Array.isArray(origin)
                  ? (origin as Record<string, unknown>)
                  : undefined;
              if (record) {
                setSelectedRows((current) => {
                  const kept = current.filter((item) => !sameSelectedRecord(record, item, resolvedRowKey));
                  return event.checked ? [...kept, record] : kept;
                });
              }
            }
            onSelectionChange?.({ col: event.col, row: event.row, checked: event.checked });
          }}
          onRadioStateChange={(event) => {
            const origin = tableRef.current?.getCellOriginRecord(event.col, event.row);
            const record =
              origin && typeof origin === "object" && !Array.isArray(origin)
                ? (origin as Record<string, unknown>)
                : undefined;
            setSelectedRows(record ? [record] : []);
            onSelectionChange?.({ col: event.col, row: event.row, checked: true });
          }}
          onResizeColumnEnd={(event) => {
            const layout = mapColumns(props.columns, rowSelection, [], formatterPage);
            const field = layout.fields[event.col];
            const width = event.colWidths[event.col];
            if (typeof field === "string" && field !== "__selection" && typeof width === "number") {
              onColumnResize?.(field, width);
            }
          }}
          onClickCell={(event) => {
            const cell = readCell(event);
            if (cell) {
              if (cell.record) {
                setContextRow(cell.record);
                if (id && parentLink?.isParent(id)) {
                  void parentLink.selectRow(id, cell.record);
                }
              }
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
        {innerRecords.length === 0 && !showLoading ? (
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
            total={total ?? innerRecords.length}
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
      {dialogPatch ? (
        <FormDialog
          title={`新增${props.title || "记录"}`}
          fields={tableFormFields(props.columns)}
          initial={dialogPatch}
          onClose={() => setDialogPatch(null)}
          onSubmit={async (values) => {
            insertNewRow({ ...dialogPatch, ...values });
          }}
        />
      ) : null}
      <ExportDialog
        open={exportOpen}
        defaultFilename={props.title?.trim() || "导出数据"}
        fields={exportFields}
        selectedCount={selectedRows.length}
        canExportAll={Boolean(configuredExportUrlOf(props.apis?.export?.url, data.source?.url ?? ""))}
        exporting={exporting}
        onCancel={() => closeExport(0)}
        onExport={confirmExport}
      />
    </div>
  );
}
