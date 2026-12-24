import type { TableApis, TableColumn, WriteSource } from "@ai-admin/page-schema";
import { leafColumns } from "./canvas-table-columns";
import { findTableRecord, isNewRow, sameCellValue, tableRowKey } from "./column-rules";

export type WriteMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export function resourceUrlOf(sourceUrl: string) {
  const trimmed = sourceUrl.trim();
  if (!trimmed) {
    return "";
  }
  const [path, search = ""] = trimmed.split("?");
  const next = path.replace(/\/$/, "").replace(/\/query$/i, "");
  return search ? `${next}?${search}` : next;
}

export function writeTargetOf(
  configured: WriteSource | undefined,
  fallbackUrl: string,
  fallbackMethod: WriteMethod,
) {
  const url = configured?.url?.trim() ?? "";
  if (url) {
    return { url, method: (configured?.method ?? fallbackMethod) as WriteMethod };
  }
  if (fallbackUrl) {
    return { url: fallbackUrl, method: fallbackMethod };
  }
  return null;
}

function writableColumns(columns: TableColumn[]) {
  return leafColumns(columns).filter(
    (column) => column.dataIndex && column.widget !== "button" && column.widget !== "group",
  );
}

function payloadValue(column: TableColumn, value: unknown) {
  if (column.widget === "date" && typeof value === "string" && value.length >= 10) {
    return value.slice(0, 10);
  }
  return value === "" ? null : value;
}

function recordId(row: Record<string, unknown>, rowKey?: string) {
  const value = row.id ?? row[tableRowKey(rowKey)];
  return value == null || value === "" ? "" : String(value);
}

export function createSaveItem(row: Record<string, unknown>, columns: TableColumn[]) {
  const item: Record<string, unknown> = {};
  for (const column of writableColumns(columns)) {
    item[column.dataIndex] = payloadValue(column, row[column.dataIndex]);
  }
  return item;
}

export function updateSaveItem(
  row: Record<string, unknown>,
  origin: Record<string, unknown> | undefined,
  columns: TableColumn[],
  rowKey?: string,
) {
  const id = recordId(row, rowKey);
  if (!id) {
    throw new Error("修改行缺少主键，不能保存");
  }
  const item: Record<string, unknown> = { id };
  for (const column of writableColumns(columns)) {
    if (origin && sameCellValue(row[column.dataIndex], origin[column.dataIndex])) {
      continue;
    }
    item[column.dataIndex] = payloadValue(column, row[column.dataIndex]);
  }
  return item;
}

export function splitSaveRows(
  rows: Record<string, unknown>[],
  baseline: Record<string, unknown>[],
  columns: TableColumn[],
  rowKey?: string,
  childrenKey = "children",
) {
  const creates: Record<string, unknown>[] = [];
  const updates: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (isNewRow(row, rowKey)) {
      creates.push(createSaveItem(row, columns));
      continue;
    }
    const origin = findTableRecord(baseline, { row }, rowKey, childrenKey);
    const item = updateSaveItem(row, origin, columns, rowKey);
    if (Object.keys(item).length > 1) {
      updates.push(item);
    }
  }
  return { creates, updates };
}

function childRecords(record: Record<string, unknown>, childrenKey: string) {
  const value = record[childrenKey];
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function sameTarget(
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
  return false;
}

export function collectRemoveRows(
  list: Record<string, unknown>[],
  selected: Record<string, unknown>[],
  rowKey?: string,
  childrenKey = "children",
) {
  const key = tableRowKey(rowKey);
  const found: Record<string, unknown>[] = [];
  const walk = (records: Record<string, unknown>[], takeAll: boolean) => {
    for (const record of records) {
      const hit = takeAll || selected.some((item) => sameTarget(record, item, key));
      if (hit) {
        found.push(record);
      }
      walk(childRecords(record, childrenKey), hit);
    }
  };
  walk(list, false);
  return found;
}

export function persistedRemoveIds(rows: Record<string, unknown>[], rowKey?: string) {
  const ids: string[] = [];
  for (const row of rows) {
    if (isNewRow(row, rowKey)) {
      continue;
    }
    const id = recordId(row, rowKey);
    if (!id) {
      throw new Error("删除行缺少主键，不能删除");
    }
    if (!ids.includes(id)) {
      ids.push(id);
    }
  }
  return ids;
}

async function writeJson(url: string, method: WriteMethod, body: unknown, action: string) {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(`${action}失败，请检查地址或跨域设置`);
  }
  const payload = (await response.json().catch(() => null)) as { code?: number; msg?: string } | null;
  if (!response.ok) {
    throw new Error(payload?.msg || `${action}失败：${response.status}`);
  }
  if (payload && typeof payload === "object" && "code" in payload && payload.code !== 0) {
    throw new Error(payload.msg || `${action}失败`);
  }
}

export async function persistTableRows(options: {
  sourceUrl: string;
  apis?: TableApis;
  creates: Record<string, unknown>[];
  updates: Record<string, unknown>[];
}) {
  const fallback = resourceUrlOf(options.sourceUrl);
  const createTarget = writeTargetOf(options.apis?.create, fallback, "POST");
  const updateTarget = writeTargetOf(options.apis?.update, fallback, "PUT");
  if (options.creates.length > 0) {
    if (!createTarget) {
      throw new Error("当前表格没有新增接口");
    }
    await writeJson(createTarget.url, createTarget.method, { list: options.creates }, "保存");
  }
  if (options.updates.length > 0) {
    if (!updateTarget) {
      throw new Error("当前表格没有修改接口");
    }
    await writeJson(updateTarget.url, updateTarget.method, { list: options.updates }, "保存");
  }
}

export async function persistTableDelete(options: { apis?: TableApis; ids: string[] }) {
  const url = options.apis?.remove?.url?.trim() ?? "";
  if (!url || options.ids.length === 0) {
    return false;
  }
  const method = (options.apis?.remove?.method ?? "DELETE") as WriteMethod;
  await writeJson(url, method, { list: options.ids }, "删除");
  return true;
}
