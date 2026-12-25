import type { ColumnRule, Condition, FormField, PageSource, TableColumn } from "@ai-admin/page-schema";
import { cellWidget } from "./cell-widgets";

export type ColumnRulePage = {
  state: Record<string, unknown>;
  records: Record<string, unknown>[];
  total?: number;
  query: Record<string, unknown>;
  source?: PageSource;
};


const ruleCache = new Map<string, ((row: Record<string, unknown>, page: ColumnRulePage) => unknown) | null>();

export type ColumnRuleView = {
  page: ColumnRulePage;
  records: Record<string, unknown>[];
  contextRow?: Record<string, unknown>;
  rowKey?: string;
  inlineEdit?: boolean;
  dirtyEpoch?: number;
  isDirtyCell?: (record: Record<string, unknown> | undefined, field: string) => boolean;
  isCurrentRow?: (record: Record<string, unknown> | undefined) => boolean;
};

function readPath(root: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (current && typeof current === "object" && key in (current as Record<string, unknown>)) {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, root);
}

function isFunctionRule(rule: string) {
  const source = rule.trim();
  return source.startsWith("(") || source.startsWith("function") || source.includes("=>");
}

function compileRule(source: string) {
  let compiled = ruleCache.get(source);
  if (compiled === undefined) {
    try {
      compiled = new Function("row", "page", `"use strict"; return (${source})(row, page);`) as (
        row: Record<string, unknown>,
        page: ColumnRulePage,
      ) => unknown;
    } catch {
      compiled = null;
    }
    ruleCache.set(source, compiled);
  }
  return compiled;
}

export function tableRowKey(rowKey?: string) {
  const key = rowKey?.trim();
  return key || "id";
}

export function isNewRow(row: Record<string, unknown> | undefined, rowKey?: string) {
  if (!row) {
    return false;
  }
  if (row.$isNew === true) {
    return true;
  }
  if (row.$tempId != null && row.$tempId !== "") {
    return true;
  }
  const value = row[tableRowKey(rowKey)];
  return value == null || value === "";
}

function ruleContext(row: Record<string, unknown>, page: ColumnRulePage, rowKey?: string) {
  return {
    ...row,
    $isNew: isNewRow(row, rowKey),
    row,
    page,
  };
}

function matchCondition(when: Condition, row: Record<string, unknown>, page: ColumnRulePage, rowKey?: string) {
  const path = when.path.trim();
  const current = path ? readPath(ruleContext(row, page, rowKey), path) : undefined;
  if (when.op === "present") {
    return current != null && current !== "";
  }
  if (when.op === "blank") {
    return current == null || current === "";
  }
  const expected = when.value ?? "";
  if (when.op === "eq") {
    return String(current ?? "") === expected;
  }
  return String(current ?? "") !== expected;
}

export function evaluateColumnRule(
  rule: ColumnRule | undefined,
  row: Record<string, unknown> | undefined,
  page: ColumnRulePage,
  fallback: boolean,
  rowKey?: string,
) {
  if (rule == null) {
    return fallback;
  }
  if (typeof rule === "boolean") {
    return rule;
  }
  if (!row) {
    return fallback;
  }
  if (typeof rule === "string") {
    const source = rule.trim();
    if (!source) {
      return fallback;
    }
    if (source === "true") {
      return true;
    }
    if (source === "false") {
      return false;
    }
    if (!isFunctionRule(source)) {
      return fallback;
    }
    const compiled = compileRule(source);
    if (!compiled) {
      return fallback;
    }
    try {
      return Boolean(compiled(row, page));
    } catch {
      return fallback;
    }
  }
  const conditions = Array.isArray(rule) ? rule : [rule];
  if (conditions.length === 0) {
    return fallback;
  }
  return conditions.every((item) => matchCondition(item, row, page, rowKey));
}

export function columnCanEdit(column: TableColumn) {
  return Boolean(cellWidget(column.widget).editor) || column.widget === "switch";
}

export function isColumnEditable(
  column: TableColumn,
  row: Record<string, unknown> | undefined,
  page: ColumnRulePage,
  rowKey?: string,
  inlineEdit = true,
) {
  if (inlineEdit === false || !columnCanEdit(column)) {
    return false;
  }
  return evaluateColumnRule(column.editable, row, page, true, rowKey);
}

export function tableFormFields(columns: TableColumn[]): FormField[] {
  return columns.flatMap(function leaf(column: TableColumn): FormField[] {
    if (column.children?.length) {
      return column.children.flatMap(leaf);
    }
    if (!column.dataIndex || column.widget === "button" || column.widget === "group") {
      return [];
    }
    const type =
      column.widget === "select" || column.widget === "resizeSelect" || column.widget === "date" || column.widget === "switch"
        ? column.widget
        : "input";
    return [
      {
        name: column.dataIndex,
        label: column.title,
        type,
        required: column.required === true,
        placeholder: column.placeholder,
        options: column.options,
        optionsSource: column.optionsSource,
      },
    ];
  });
}

export function isColumnRequired(
  column: TableColumn,
  row: Record<string, unknown> | undefined,
  page: ColumnRulePage,
  rowKey?: string,
) {
  return evaluateColumnRule(column.required, row, page, false, rowKey);
}

export function columnShowsRequired(column: TableColumn, view: ColumnRuleView) {
  if (column.required === true) {
    return true;
  }
  if (column.required == null || column.required === false) {
    return false;
  }
  if (view.contextRow) {
    return isColumnRequired(column, view.contextRow, view.page, view.rowKey);
  }
  return view.records.some((row) => isColumnRequired(column, row, view.page, view.rowKey));
}

function isBlank(value: unknown) {
  if (value == null || value === "") {
    return true;
  }
  return Array.isArray(value) ? value.length === 0 : false;
}

export function cloneTableRecords(records: Record<string, unknown>[]): Record<string, unknown>[] {
  return JSON.parse(JSON.stringify(records)) as Record<string, unknown>[];
}

export function sameCellValue(left: unknown, right: unknown) {
  if (isBlank(left) && isBlank(right)) {
    return true;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    return JSON.stringify(left ?? []) === JSON.stringify(right ?? []);
  }
  return String(left) === String(right);
}

function isSummaryRow(record: Record<string, unknown>) {
  return Object.values(record).includes("合计");
}

export function isDirtyCell(
  record: Record<string, unknown> | undefined,
  field: string,
  baseline: Record<string, unknown>[],
  rowKey?: string,
  childrenKey = "children",
) {
  if (!record || !field || isSummaryRow(record)) {
    return false;
  }
  const origin = findTableRecord(baseline, { row: record }, rowKey, childrenKey);
  if (!origin) {
    return !isBlank(record[field]);
  }
  return !sameCellValue(record[field], origin[field]);
}

export function collectDirtyRows(
  records: Record<string, unknown>[],
  baseline: Record<string, unknown>[],
  fields: string[],
  rowKey?: string,
  childrenKey = "children",
) {
  return flattenTableRecords(records, childrenKey).filter((record) => {
    if (isSummaryRow(record)) {
      return false;
    }
    const origin = findTableRecord(baseline, { row: record }, rowKey, childrenKey);
    if (!origin) {
      return true;
    }
    const keys = new Set([...fields, ...Object.keys(record), ...Object.keys(origin)]);
    keys.delete(childrenKey);
    keys.delete("$isNew");
    keys.delete("$tempId");
    for (const key of keys) {
      if (!sameCellValue(record[key], origin[key])) {
        return true;
      }
    }
    return false;
  });
}

export function flattenTableRecords(records: Record<string, unknown>[], childrenKey = "children") {
  const rows: Record<string, unknown>[] = [];
  const walk = (list: Record<string, unknown>[]) => {
    for (const record of list) {
      rows.push(record);
      const children = record[childrenKey];
      if (Array.isArray(children)) {
        walk(children.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item)));
      }
    }
  };
  walk(records);
  return rows;
}

export function validateTableRecords(
  columns: TableColumn[],
  records: Record<string, unknown>[],
  page: ColumnRulePage,
  rowKey?: string,
  childrenKey?: string,
) {
  const leaves = columns.flatMap(function leaf(column: TableColumn): TableColumn[] {
    return column.children?.length ? column.children.flatMap(leaf) : [column];
  });
  const rows = flattenTableRecords(records, childrenKey);
  for (const [index, row] of rows.entries()) {
    if (Object.values(row).includes("合计")) {
      continue;
    }
    for (const column of leaves) {
      if (!isColumnRequired(column, row, page, rowKey) || !isBlank(row[column.dataIndex])) {
        continue;
      }
      throw new Error(`第 ${index + 1} 行「${column.title}」必填`);
    }
  }
  return rows;
}

function childRecords(record: Record<string, unknown>, childrenKey: string) {
  const children = record[childrenKey];
  if (!Array.isArray(children)) {
    return [];
  }
  return children.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
}

function sameTableRecord(
  record: Record<string, unknown>,
  target: Record<string, unknown>,
  rowKey?: string,
) {
  if (record === target) {
    return true;
  }
  const tempId = target.$tempId;
  if (tempId != null && tempId !== "" && record.$tempId === tempId) {
    return true;
  }
  const field = tableRowKey(rowKey);
  const key = target[field];
  return key != null && key !== "" && String(record[field] ?? "") === String(key);
}

export function findTableRecord(
  records: Record<string, unknown>[],
  probe: { key?: string; row?: Record<string, unknown> },
  rowKey?: string,
  childrenKey = "children",
) {
  const field = tableRowKey(rowKey);
  const key = probe.key?.trim() || (probe.row?.[field] == null ? "" : String(probe.row[field]));
  const tempId = probe.row?.$tempId;
  const walk = (list: Record<string, unknown>[]): Record<string, unknown> | undefined => {
    for (const record of list) {
      if (key && String(record[field] ?? "") === key) {
        return record;
      }
      if (tempId != null && tempId !== "" && record.$tempId === tempId) {
        return record;
      }
      if (probe.row && record === probe.row) {
        return record;
      }
      const nested = walk(childRecords(record, childrenKey));
      if (nested) {
        return nested;
      }
    }
    return undefined;
  };
  return walk(records);
}

export function patchTableRecords(
  records: Record<string, unknown>[],
  target: Record<string, unknown>,
  patch: Record<string, unknown>,
  rowKey?: string,
  childrenKey = "children",
) {
  let changed = false;
  const walk = (list: Record<string, unknown>[]): Record<string, unknown>[] => {
    let localChanged = false;
    const next = list.map((record) => {
      if (sameTableRecord(record, target, rowKey)) {
        localChanged = true;
        return { ...record, ...patch };
      }
      const children = childRecords(record, childrenKey);
      if (children.length === 0) {
        return record;
      }
      const nextChildren = walk(children);
      if (nextChildren === children) {
        return record;
      }
      localChanged = true;
      return { ...record, [childrenKey]: nextChildren };
    });
    if (localChanged) {
      changed = true;
      return next;
    }
    return list;
  };
  const next = walk(records);
  return changed ? next : records;
}

export function createTableRow(
  columns: TableColumn[],
  patch: Record<string, unknown> = {},
): Record<string, unknown> {
  const row: Record<string, unknown> = {
    $isNew: true,
    $tempId: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  };
  const leaves = columns.flatMap(function leaf(column: TableColumn): TableColumn[] {
    return column.children?.length ? column.children.flatMap(leaf) : [column];
  });
  for (const column of leaves) {
    if (column.dataIndex) {
      row[column.dataIndex] = "";
    }
  }
  return { ...row, ...patch, $isNew: true, $tempId: row.$tempId };
}

function sameRemovedRecord(
  record: Record<string, unknown>,
  target: Record<string, unknown>,
  rowKey?: string,
) {
  if (sameTableRecord(record, target, rowKey)) {
    return true;
  }
  const field = tableRowKey(rowKey);
  const recordKey = record[field];
  const targetKey = target[field];
  if ((recordKey == null || recordKey === "") && (targetKey == null || targetKey === "") && !record.$tempId && !target.$tempId) {
    return JSON.stringify(record) === JSON.stringify(target);
  }
  return false;
}

export function removeTableRecords(
  records: Record<string, unknown>[],
  targets: Record<string, unknown>[],
  rowKey?: string,
  childrenKey = "children",
) {
  if (targets.length === 0) {
    return records;
  }
  let changed = false;
  const walk = (list: Record<string, unknown>[]): Record<string, unknown>[] => {
    const next: Record<string, unknown>[] = [];
    let localChanged = false;
    for (const record of list) {
      if (targets.some((target) => sameRemovedRecord(record, target, rowKey))) {
        localChanged = true;
        continue;
      }
      const children = childRecords(record, childrenKey);
      if (children.length === 0) {
        next.push(record);
        continue;
      }
      const nextChildren = walk(children);
      if (nextChildren === children) {
        next.push(record);
        continue;
      }
      localChanged = true;
      next.push({ ...record, [childrenKey]: nextChildren });
    }
    if (localChanged) {
      changed = true;
      return next;
    }
    return list;
  };
  const next = walk(records);
  return changed ? next : records;
}

export function insertTableRecord(
  records: Record<string, unknown>[],
  row: Record<string, unknown>,
  options?: { parentKey?: string; rowKey?: string; childrenKey?: string },
) {
  const parentKey = options?.parentKey?.trim() ?? "";
  if (!parentKey) {
    return [row, ...records];
  }
  const field = tableRowKey(options?.rowKey);
  const childrenKey = options?.childrenKey?.trim() || "children";
  let inserted = false;
  const walk = (list: Record<string, unknown>[]): Record<string, unknown>[] =>
    list.map((record) => {
      if (String(record[field] ?? "") === parentKey || String(record.$tempId ?? "") === parentKey) {
        inserted = true;
        return { ...record, [childrenKey]: [row, ...childRecords(record, childrenKey)] };
      }
      const children = childRecords(record, childrenKey);
      if (children.length === 0) {
        return record;
      }
      return { ...record, [childrenKey]: walk(children) };
    });
  const next = walk(records);
  return inserted ? next : [row, ...records];
}
