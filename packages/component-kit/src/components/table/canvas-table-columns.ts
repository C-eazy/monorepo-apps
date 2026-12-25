import type { PageSource, TableColumn, TableProps } from "@ai-admin/page-schema";
import dayjs from "dayjs";
import { CellWidgetEditor } from "./cell-editors";
import { cellWidget } from "./cell-widgets";
import { columnShowsRequired, isColumnEditable, type ColumnRuleView } from "./column-rules";

type CellArgs = {
  dataValue?: unknown;
  value?: unknown;
};

export type CanvasColumn = {
  field?: string;
  title: string;
  width: number;
  minWidth?: number;
  sort?: boolean;
  cellType?: "text" | "link" | "button" | "switch" | "checkbox" | "radio";
  headerType?: "checkbox";
  linkJump?: boolean;
  linkDetect?: boolean;
  checked?: (args: CellArgs) => boolean;
  fieldFormat?: (record: Record<string, unknown>) => string;
  style?:
    | {
        textAlign?: "left" | "center" | "right";
        color?: string;
        bgColor?: string;
        marked?:
          | boolean
          | { shape?: "triangle"; position?: "left-top"; bgColor?: string; size?: number }
          | ((args: {
              col: number;
              row: number;
              table: {
                getCellOriginRecord?: (col: number, row: number) => unknown;
                getCellRawRecord?: (col: number, row: number) => unknown;
              };
            }) => boolean | { shape?: "triangle"; position?: "left-top"; bgColor?: string; size?: number });
        buttonStyle?: {
          buttonColor?: string;
          buttonBorderColor?: string;
          buttonLineWidth?: number;
          buttonBorderRadius?: number;
          buttonHoverColor?: string;
          buttonHoverBorderColor?: string;
          buttonTextHoverColor?: string;
          buttonPadding?: number;
        };
      }
    | ((args: {
        col: number;
        row: number;
        table: {
          getCellOriginRecord?: (col: number, row: number) => unknown;
          getCellRawRecord?: (col: number, row: number) => unknown;
        };
      }) => {
        textAlign?: "left" | "center" | "right";
        color?: string;
        bgColor?: string;
        marked?: boolean | { shape?: "triangle"; position?: "left-top"; bgColor?: string; size?: number };
      });
  headerStyle?: { textAlign?: "left" | "center" | "right" };
  headerIcon?: {
    type: "svg";
    svg: string;
    name: string;
    width: number;
    height: number;
    positionType: "contentLeft";
    marginRight: number;
    interactive: false;
    cursor: "default";
  };
  tree?: boolean;
  showOverflow: boolean;
  filter?: boolean;
  editor?: (context: {
    col?: number;
    row?: number;
    table?: { getCellRawRecord?: (col: number, row: number) => Record<string, unknown> | null };
  }) => CellWidgetEditor | undefined;
  customRender?: (args: {
    value?: unknown;
    dataValue?: unknown;
    col?: number;
    row?: number;
    rect?: { width: number; height: number };
    table?: {
      getCellOriginRecord?: (col: number, row: number) => unknown;
      getCellRawRecord?: (col: number, row: number) => unknown;
    };
  }) => {
    elements: Record<string, unknown>[];
    expectedWidth: number;
    expectedHeight: number;
    renderDefault?: boolean;
  };
  columns?: CanvasColumn[];
  mergeCell?: (
    left: unknown,
    right: unknown,
    extra: {
      source: { col: number; row: number };
      target: { col: number; row: number };
      table: MergeTable;
    },
  ) => boolean;
};

function buttonLabels(value: unknown) {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string" && item.length > 0);
  }
  return typeof value === "string" && value.length > 0 ? [value] : [];
}

export function fallbackButtonLabels(placeholder: string | undefined) {
  return (placeholder ?? "")
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function buttonTexts(
  value: unknown,
  align: "left" | "center" | "right" | undefined,
  cellWidth: number,
  cellHeight: number,
) {
  const labels = buttonLabels(value);
  if (labels.length === 0) {
    return { elements: [], expectedWidth: 0, expectedHeight: 0, renderDefault: true };
  }
  const widths = labels.map((label) => label.length * 13);
  const contentWidth = widths.reduce((sum, width) => sum + width, 0) + (labels.length - 1) * 16;
  const height = cellHeight > 0 ? cellHeight : 36;
  let x = 8;
  if (align === "center" && cellWidth > contentWidth) {
    x = (cellWidth - contentWidth) / 2;
  } else if (align === "right" && cellWidth > contentWidth + 8) {
    x = cellWidth - contentWidth - 8;
  }
  const elements = labels.map((label, index) => {
    const element = {
      type: "text" as const,
      text: label,
      x,
      y: height / 2,
      fontSize: 13,
      fontFamily: "sans-serif",
      fill: "#1677ff",
      textAlign: "left" as const,
      textBaseline: "middle" as const,
      autoWrapText: false,
      whiteSpace: "no-wrap",
      maxLineWidth: 1000,
      name: label,
      pickable: true,
      cursor: "pointer",
    };
    x += widths[index] + 16;
    return element;
  });
  return { elements, expectedWidth: x, expectedHeight: height, renderDefault: false };
}

function isChecked(value: unknown) {
  return value === true || value === "true" || value === 1 || value === "1";
}

function formatDate(value: unknown, pattern = "YYYY-MM-DD") {
  if (value == null || value === "") {
    return "";
  }
  const parsed = dayjs(value as string | number | Date);
  return parsed.isValid() ? parsed.format(pattern) : String(value);
}

const builtinFormatters = new Set(["date", "datetime", "number", "percent"]);
const formatterCache = new Map<string, ((value: unknown, row: Record<string, unknown>, page: FormatterPage) => unknown) | null>();

export type FormatterPage = {
  state: Record<string, unknown>;
  records: Record<string, unknown>[];
  total?: number;
  query: Record<string, unknown>;
  source?: PageSource;
};

const emptyFormatterPage: FormatterPage = { state: {}, records: [], query: {} };

export type RowMerge = string[] | string | undefined;

const mergeCache = new Map<string, ((row: Record<string, unknown>, field: string) => unknown) | null>();

function compileMerge(source: string) {
  let compiled = mergeCache.get(source);
  if (compiled === undefined) {
    try {
      compiled = new Function("row", "field", `"use strict"; return (${source})(row, field);`) as (
        row: Record<string, unknown>,
        field: string,
      ) => unknown;
    } catch {
      compiled = null;
    }
    mergeCache.set(source, compiled);
  }
  return compiled;
}

function hasMergeRule(merge: RowMerge) {
  return Array.isArray(merge) ? merge.some((item) => item.trim()) : Boolean(merge?.trim());
}

function mergeKey(row: Record<string, unknown>, field: string, merge: RowMerge) {
  if (Array.isArray(merge)) {
    const names = merge.map((item) => item.trim()).filter(Boolean);
    return names.length > 0 ? names.map((name) => row[name]) : null;
  }
  const source = merge?.trim();
  if (!source) {
    return null;
  }
  const compiled = compileMerge(source);
  if (!compiled) {
    return null;
  }
  try {
    const result = compiled(row, field);
    return Array.isArray(result) ? result : null;
  } catch {
    return null;
  }
}

function sameKey(left: unknown[], right: unknown[]) {
  if (left.length === 0 || left.length !== right.length) {
    return false;
  }
  const parts = left.map((item) => (item == null || item === "" ? null : typeof item === "object" ? JSON.stringify(item) : String(item)));
  if (parts.some((item) => item == null)) {
    return false;
  }
  return parts.every((item, index) => {
    const other = right[index];
    const text = other == null || other === "" ? null : typeof other === "object" ? JSON.stringify(other) : String(other);
    return item === text;
  });
}

function rowsMerge(current: Record<string, unknown>, next: Record<string, unknown>, field: string, merge: RowMerge) {
  const left = mergeKey(current, field, merge);
  const right = mergeKey(next, field, merge);
  return left != null && right != null && sameKey(left, right);
}

function isFunctionFormatter(formatter: string) {
  const source = formatter.trim();
  return !builtinFormatters.has(source) && (source.startsWith("(") || source.startsWith("function") || source.includes("=>"));
}

function textOf(result: unknown) {
  if (result == null) {
    return "";
  }
  if (typeof result === "string" || typeof result === "number" || typeof result === "boolean") {
    return String(result);
  }
  try {
    return JSON.stringify(result);
  } catch {
    return String(result);
  }
}

function runFormatter(source: string, value: unknown, row: Record<string, unknown>, page: FormatterPage) {
  let compiled = formatterCache.get(source);
  if (compiled === undefined) {
    try {
      compiled = new Function("value", "row", "page", `"use strict"; return (${source})(value, row, page);`) as (
        value: unknown,
        row: Record<string, unknown>,
        page: FormatterPage,
      ) => unknown;
    } catch {
      compiled = null;
    }
    formatterCache.set(source, compiled);
  }
  if (!compiled) {
    return value == null ? "" : String(value);
  }
  try {
    return textOf(compiled(value, row, page));
  } catch {
    return value == null ? "" : String(value);
  }
}

function formatByFormatter(
  formatter: string | undefined,
  value: unknown,
  record: Record<string, unknown>,
  page: FormatterPage,
) {
  if (!formatter?.trim()) {
    return undefined;
  }
  if (isFunctionFormatter(formatter)) {
    return runFormatter(formatter, value, record, page);
  }
  if (value == null || value === "") {
    return "";
  }
  if (formatter === "date" || formatter === "datetime") {
    return formatDate(value, formatter === "datetime" ? "YYYY-MM-DD HH:mm:ss" : "YYYY-MM-DD");
  }
  if (formatter !== "number" && formatter !== "percent") {
    return undefined;
  }
  const numeric = typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(numeric)) {
    return String(value);
  }
  const text = numeric.toLocaleString("zh-CN");
  return formatter === "percent" ? `${text}%` : text;
}

function displayValue(column: TableColumn, raw: unknown, record: Record<string, unknown> = {}, page: FormatterPage = emptyFormatterPage) {
  if (isFunctionFormatter(column.formatter ?? "")) {
    return formatByFormatter(column.formatter, raw, record, page) ?? "";
  }
  const spec = cellWidget(column.widget);
  if (spec.format === "options") {
    const matched = column.options?.find((option) => option.value === String(raw ?? ""));
    if (matched) {
      return matched.label;
    }
  }
  const formatted = formatByFormatter(column.formatter, raw, record, page);
  if (formatted != null) {
    return formatted;
  }
  if (spec.format === "date") {
    return formatDate(raw);
  }
  return raw == null ? "" : String(raw);
}

export function columnCanFilter(column: TableColumn) {
  if (cellWidget(column.widget).filterOptIn) {
    return column.filterable === true;
  }
  return column.filterable !== false;
}

const requiredHeaderMark =
  '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="12" viewBox="0 0 8 12"><text x="0" y="12.9" fill="#ff4d4f" font-size="13" font-weight="700" font-family="Arial,sans-serif">*</text></svg>';

function cellRecordOf(args: {
  col: number;
  row: number;
  table: {
    getCellOriginRecord?: (col: number, row: number) => unknown;
    getCellRawRecord?: (col: number, row: number) => unknown;
  };
}) {
  const raw = args.table.getCellOriginRecord?.(args.col, args.row) ?? args.table.getCellRawRecord?.(args.col, args.row);
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : undefined;
}

function currentRowStyle(
  align: "left" | "center" | "right" | undefined,
  rules?: ColumnRuleView,
) {
  if (!rules?.isCurrentRow) {
    return align ? { textAlign: align } : undefined;
  }
  return (args: {
    col: number;
    row: number;
    table: {
      getCellOriginRecord?: (col: number, row: number) => unknown;
      getCellRawRecord?: (col: number, row: number) => unknown;
    };
  }) => {
    const record = cellRecordOf(args);
    return {
      ...(align ? { textAlign: align } : {}),
      ...(rules.isCurrentRow?.(record) ? { bgColor: "#e6f4ff" } : {}),
    };
  };
}

function dirtyMarkOf(record: Record<string, unknown> | undefined, field: string, rules?: ColumnRuleView) {
  if (!rules?.isDirtyCell?.(record, field)) {
    return false;
  }
  return { shape: "triangle" as const, position: "left-top" as const, bgColor: "#ff4d4f", size: 8 };
}

function mapDataColumn(column: TableColumn, page: FormatterPage, rules?: ColumnRuleView): CanvasColumn {
  const spec = cellWidget(column.widget);
  const align = column.align;
  const mapped: CanvasColumn = {
    field: column.dataIndex,
    title: column.title,
    width: column.width ?? 160,
    minWidth: column.minWidth,
    sort: column.sortable === true,
    filter: columnCanFilter(column),
    showOverflow: column.showOverflow !== false,
    style: currentRowStyle(align, rules),
    headerStyle: align ? { textAlign: align } : undefined,
  };
  if (rules && columnShowsRequired(column, rules)) {
    mapped.headerIcon = {
      type: "svg",
      svg: requiredHeaderMark,
      name: "required",
      width: 8,
      height: 12,
      positionType: "contentLeft",
      marginRight: 2,
      interactive: false,
      cursor: "default",
    };
  }
  if (spec.cellType === "button") {
    const align = column.align ?? spec.align;
    mapped.showOverflow = false;
    const fallback = fallbackButtonLabels(column.placeholder);
    mapped.customRender = (args) => {
      const raw = args.dataValue ?? args.value;
      const value = buttonLabels(raw).length > 0 ? raw : fallback;
      return buttonTexts(value, align, args.rect?.width ?? 0, args.rect?.height ?? 0);
    };
  } else if (spec.cellType) {
    mapped.cellType = spec.cellType;
  }
  if (spec.link) {
    mapped.linkJump = false;
    mapped.linkDetect = true;
  }
  if (spec.checked) {
    mapped.checked = (args) => isChecked(args.dataValue ?? args.value);
  }
  if (spec.cellType === "switch" && (rules?.inlineEdit === false || column.editable === false)) {
    mapped.cellType = "text";
    delete mapped.checked;
  }
  if (spec.style || spec.align) {
    const baseStyle = typeof mapped.style === "function" ? undefined : mapped.style;
    mapped.style = {
      ...baseStyle,
      ...spec.style,
      ...(spec.style?.buttonStyle ? { buttonStyle: { ...spec.style.buttonStyle } } : {}),
      ...(spec.align ? { textAlign: baseStyle?.textAlign ?? spec.align } : {}),
    };
  }
  if (rules?.isDirtyCell || rules?.isCurrentRow) {
    const baseStyle = mapped.style;
    mapped.style = (args) => {
      const resolved = typeof baseStyle === "function" ? baseStyle(args) : (baseStyle ?? {});
      const record = cellRecordOf(args);
      const markedValue = rules.isDirtyCell ? dirtyMarkOf(record, column.dataIndex, rules) : resolved.marked;
      const marked = typeof markedValue === "function" ? markedValue(args) : markedValue;
      return {
        ...("buttonStyle" in resolved ? { buttonStyle: resolved.buttonStyle } : {}),
        textAlign: resolved.textAlign,
        color: resolved.color,
        bgColor: rules.isCurrentRow?.(record) ? "#e6f4ff" : resolved.bgColor,
        ...(marked !== undefined ? { marked } : {}),
      };
    };
  }
  const field = column.dataIndex;
  if (column.formatter || spec.format) {
    mapped.fieldFormat = (record) => displayValue(column, record[field], record, page);
  }
  if (spec.editor) {
    const editor = spec.editor;
    const options = column.options ?? [];
    mapped.editor = (context: { col?: number; row?: number; table?: { getCellRawRecord?: (col: number, row: number) => Record<string, unknown> | null } }) => {
      const record = context.table?.getCellRawRecord?.(context.col ?? 0, context.row ?? 0);
      if (record && Object.values(record).includes("合计")) {
        return undefined;
      }
      if (rules && !isColumnEditable(column, record ?? undefined, rules.page, rules.rowKey, rules.inlineEdit !== false)) {
        return undefined;
      }
      return new CellWidgetEditor(editor, options, column.placeholder, column.align);
    };
  }
  return mapped;
}

export function leafColumns(columns: TableColumn[]): TableColumn[] {
  return columns.flatMap((column) => (column.children?.length ? leafColumns(column.children) : [column]));
}

function mapColumnNode(column: TableColumn, page: FormatterPage, rules?: ColumnRuleView): CanvasColumn {
  if (column.widget === "group" || column.children?.length) {
    return {
      title: column.title,
      width: column.width ?? 160,
      headerStyle: column.align ? { textAlign: column.align } : undefined,
      showOverflow: false,
      columns: (column.children ?? []).map((child) => mapColumnNode(child, page, rules)),
    };
  }
  return mapDataColumn(column, page, rules);
}

function leafCanvasColumns(columns: CanvasColumn[]): CanvasColumn[] {
  return columns.flatMap((column) => (column.columns?.length ? leafCanvasColumns(column.columns) : [column]));
}

type MergeLookup = {
  getCellOriginRecord?: (col: number, row: number) => unknown;
  getCellRawRecord: (col: number, row: number) => unknown;
};

function recordAt(table: MergeLookup, col: number, row: number) {
  return table.getCellOriginRecord?.(col, row) ?? table.getCellRawRecord(col, row);
}

function sameMergedRows(
  table: MergeLookup,
  source: { col: number; row: number },
  target: { col: number; row: number },
  merge: RowMerge,
) {
  const left = recordAt(table, source.col, source.row);
  const right = recordAt(table, source.col, target.row);
  if (!left || !right || typeof left !== "object" || typeof right !== "object") {
    return false;
  }
  if (isSummaryRecord(left as Record<string, unknown>) || isSummaryRecord(right as Record<string, unknown>)) {
    return false;
  }
  return rowsMerge(left as Record<string, unknown>, right as Record<string, unknown>, "", merge);
}

export function mapColumns(
  columns: TableColumn[],
  rowSelection: TableProps["rowSelection"],
  mergeFields: string[] = [],
  page: FormatterPage = emptyFormatterPage,
  merge?: RowMerge,
  rules?: ColumnRuleView,
) {
  const mapped = columns.map((column) => ({ ...mapColumnNode(column, page, rules), fixed: column.fixed }));
  const left = mapped.filter((column) => column.fixed === "left");
  const middle = mapped.filter((column) => column.fixed == null);
  const right = mapped.filter((column) => column.fixed === "right");
  const selectionMerge =
    mergeFields.length > 0 && hasMergeRule(merge)
      ? (_left: unknown, _right: unknown, extra: { source: { col: number; row: number }; target: { col: number; row: number }; table: MergeLookup }) =>
          sameMergedRows(extra.table, extra.source, extra.target, merge)
      : undefined;
  const selection: Array<CanvasColumn & { fixed: "left" }> =
    rowSelection === "checkbox"
      ? [
          {
            field: "__selection",
            title: "",
            width: 46,
            cellType: "checkbox",
            headerType: "checkbox",
            showOverflow: false,
            fixed: "left",
            mergeCell: selectionMerge,
            style: currentRowStyle(undefined, rules),
          },
        ]
      : rowSelection === "radio"
        ? [
            {
              field: "__selection",
              title: "",
              width: 46,
              cellType: "radio",
              showOverflow: false,
              fixed: "left",
              mergeCell: selectionMerge,
              style: currentRowStyle(undefined, rules),
            },
          ]
        : [];
  const ordered = [...selection, ...left, ...middle, ...right];
  const spanCount = (column: CanvasColumn): number =>
    column.columns?.length ? column.columns.reduce((sum, child) => sum + spanCount(child), 0) : 1;
  const leaves = leafCanvasColumns(ordered);
  return {
    columns: ordered.map((column) => {
      const { fixed, showOverflow, ...rest } = column;
      void fixed;
      void showOverflow;
      return rest;
    }),
    overflow: leaves.map((column) => column.showOverflow),
    fields: leaves.map((column) => column.field ?? ""),
    frozenColCount: selection.reduce((sum, column) => sum + spanCount(column), 0) + left.reduce((sum, column) => sum + spanCount(column), 0),
    rightFrozenColCount: right.reduce((sum, column) => sum + spanCount(column), 0),
  };
}

type MergeTable = {
  columnHeaderLevelCount?: number;
  rowCount: number;
  getBodyField: (col: number, row: number) => unknown;
  getCellOriginRecord?: (col: number, row: number) => unknown;
  getCellRawRecord: (col: number, row: number) => unknown;
};

function mergeRecord(table: MergeTable, col: number, row: number) {
  return table.getCellOriginRecord?.(col, row) ?? table.getCellRawRecord(col, row);
}

function isSummaryRecord(record: Record<string, unknown>) {
  return Object.values(record).includes("合计");
}

export function createCustomMergeCell(
  columns: TableColumn[],
  mergeFields: string[] = [],
  page: FormatterPage = emptyFormatterPage,
  merge?: RowMerge,
) {
  const leaves = leafColumns(columns);
  const fields = new Set([
    ...mergeFields,
    ...leaves.filter((column) => column.merge).map((column) => column.dataIndex),
  ]);
  if (fields.size === 0 || !hasMergeRule(merge)) {
    return undefined;
  }
  return (col: number, row: number, table: MergeTable) => {
    const headerCount = table.columnHeaderLevelCount ?? 1;
    if (row < headerCount || row >= table.rowCount) {
      return undefined;
    }
    const field = table.getBodyField(col, row);
    if (typeof field !== "string" || !fields.has(field)) {
      return undefined;
    }
    const bodyRecord = (target: number) => {
      if (target < headerCount || target >= table.rowCount) {
        return null;
      }
      const record = mergeRecord(table, col, target);
      if (!record || typeof record !== "object" || isSummaryRecord(record as Record<string, unknown>)) {
        return null;
      }
      return record as Record<string, unknown>;
    };
    if (!bodyRecord(row)) {
      return undefined;
    }
    const adjacent = (from: number, to: number) => {
      const upper = bodyRecord(Math.min(from, to));
      const lower = bodyRecord(Math.max(from, to));
      return upper != null && lower != null && rowsMerge(upper, lower, field, merge);
    };
    let start = row;
    while (adjacent(start, start - 1)) {
      start -= 1;
    }
    let end = row;
    while (adjacent(end, end + 1)) {
      end += 1;
    }
    if (start === end) {
      return undefined;
    }
    const column = leaves.find((item) => item.dataIndex === field);
    const anchor = mergeRecord(table, col, start);
    const raw =
      anchor && typeof anchor === "object" ? (anchor as Record<string, unknown>)[field] : undefined;
    const record = anchor && typeof anchor === "object" ? (anchor as Record<string, unknown>) : {};
    const text = column ? displayValue(column, raw, record, page) : raw == null ? "" : String(raw);
    return {
      text,
      range: {
        start: { col, row: start },
        end: { col, row: end },
      },
    };
  };
}

export function parseCellNumber(value: unknown) {
  if (value == null || value === "") {
    return null;
  }
  if (typeof value === "number" && !Number.isNaN(value)) {
    return value;
  }
  const text = String(value).trim().replace(/,/g, "");
  const percent = text.endsWith("%");
  const parsed = Number.parseFloat(percent ? text.slice(0, -1) : text);
  if (Number.isNaN(parsed)) {
    return null;
  }
  return percent ? parsed / 100 : parsed;
}

function summaryNumber(value: unknown) {
  if (typeof value === "number" && !Number.isNaN(value)) {
    return value;
  }
  if (typeof value !== "string" || !/^-?\d+(\.\d+)?%?$/.test(value.trim())) {
    return null;
  }
  return parseCellNumber(value);
}

export function summaryFieldValue(columns: TableColumn[], records: Record<string, unknown>[], field: string) {
  const leaves = leafColumns(columns);
  const index = leaves.findIndex((column) => column.dataIndex === field);
  if (index < 0) {
    return null;
  }
  if (index === 0 || cellWidget(leaves[index]?.widget).summary === "blank") {
    return index === 0 ? "合计" : "";
  }
  const numbers = records
    .map((record) => summaryNumber(record[field]))
    .filter((value): value is number => value != null);
  return numbers.length > 0 ? numbers.reduce((sum, value) => sum + value, 0) : "";
}

export function withSummary(columns: TableColumn[], records: Record<string, unknown>[]) {
  if (records.length === 0) {
    return records;
  }
  const summary: Record<string, unknown> = {};
  leafColumns(columns).forEach((column) => {
    summary[column.dataIndex] = summaryFieldValue(columns, records, column.dataIndex);
  });
  return [...records, summary];
}
