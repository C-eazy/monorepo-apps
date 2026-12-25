import { BadRequestException } from "@nestjs/common";
import ExcelJS from "exceljs";
import type { ListFields } from "./list-query";

export const IMPORT_LIMIT = 5000;
export const IMPORT_FILE_LIMIT = 20 * 1024 * 1024;

export type ImportFileType = "xlsx" | "csv";

export type ImportColumn = {
  field: string;
  title: string;
};

/** 文件里的一行。values 只包含文件里出现的列，rowNumber 是文件里的行号，表头是第 1 行。 */
export type ImportRow = {
  rowNumber: number;
  values: Record<string, string>;
};

export type ImportSheet = {
  columns: ImportColumn[];
  rows: ImportRow[];
};

export type ImportIssue = {
  rowNumber: number;
  message: string;
};

export type ImportOutcome =
  | { ok: true; created: number; updated: number }
  | { ok: false; issues: ImportIssue[] };

function text(value: unknown) {
  return value == null ? "" : String(value).trim();
}

export function readImportColumns(fields: ListFields, raw: unknown): ImportColumn[] {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new BadRequestException("导入列不合法");
    }
  }
  const writable = (field: string) => field in fields && field !== "creationDate" && field !== "lastUpdateDate";
  if (parsed == null || (Array.isArray(parsed) && parsed.length === 0)) {
    return Object.keys(fields)
      .filter(writable)
      .map((field) => ({ field, title: fields[field].label }));
  }
  if (!Array.isArray(parsed)) {
    throw new BadRequestException("导入列不合法");
  }
  const columns: ImportColumn[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new BadRequestException("导入列不合法");
    }
    const record = item as Record<string, unknown>;
    const field = text(record.field);
    if (!writable(field) || columns.some((column) => column.field === field)) {
      continue;
    }
    columns.push({ field, title: text(record.title) || fields[field].label });
  }
  if (columns.length === 0) {
    throw new BadRequestException("导入列和资源字段对不上");
  }
  return columns;
}

function cellText(value: ExcelJS.CellValue): string {
  if (value == null) {
    return "";
  }
  if (value instanceof Date) {
    const pad = (part: number) => String(part).padStart(2, "0");
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  }
  if (typeof value === "object") {
    if ("richText" in value) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if ("result" in value) {
      return cellText(value.result as ExcelJS.CellValue);
    }
    if ("text" in value) {
      return text(value.text);
    }
    if ("error" in value) {
      return text(value.error);
    }
    return "";
  }
  return text(value);
}

function parseCsv(source: string) {
  const content = source.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    if (quoted) {
      if (char === '"' && content[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && content[index + 1] === "\n") {
        index += 1;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((cells, index) => ({ rowNumber: index + 1, cells: cells.map((item) => item.trim()) }));
}

async function readXlsx(buffer: Buffer) {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    throw new BadRequestException("Excel 文件读不出来，请另存为 xlsx 后再导入");
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new BadRequestException("Excel 文件里没有工作表");
  }
  const rows: Array<{ rowNumber: number; cells: string[] }> = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const cells: string[] = [];
    for (let col = 1; col <= sheet.columnCount; col += 1) {
      cells.push(cellText(row.getCell(col).value));
    }
    rows.push({ rowNumber, cells });
  });
  return rows;
}

export async function readImportSheet(
  buffer: Buffer,
  fileType: ImportFileType,
  columns: ImportColumn[],
): Promise<ImportSheet> {
  const raw = fileType === "csv" ? parseCsv(buffer.toString("utf8")) : await readXlsx(buffer);
  const headerIndex = raw.findIndex((item) => item.cells.some(Boolean));
  if (headerIndex < 0) {
    throw new BadRequestException("导入文件是空的");
  }
  const headers = raw[headerIndex].cells;
  const matched = headers.map((header) =>
    header ? columns.find((column) => column.title === header || column.field === header) : undefined,
  );
  const used = matched.filter((column): column is ImportColumn => Boolean(column));
  if (used.length === 0) {
    throw new BadRequestException("导入文件的表头和表格列对不上");
  }
  const rows: ImportRow[] = [];
  for (const item of raw.slice(headerIndex + 1)) {
    if (!item.cells.some(Boolean)) {
      continue;
    }
    const values: Record<string, string> = {};
    matched.forEach((column, index) => {
      if (column && !(column.field in values)) {
        values[column.field] = item.cells[index] ?? "";
      }
    });
    rows.push({ rowNumber: item.rowNumber, values });
  }
  if (rows.length === 0) {
    throw new BadRequestException("导入文件没有数据行");
  }
  if (rows.length > IMPORT_LIMIT) {
    throw new BadRequestException(`导入数据超过 ${IMPORT_LIMIT} 行，请拆分文件`);
  }
  const seen = new Set<string>();
  return {
    columns: used.filter((column) => (seen.has(column.field) ? false : (seen.add(column.field), true))),
    rows,
  };
}

/** 把一行文件值整理成写入对象：文件里没有的列，新增时不传，更新时沿用当前值。空单元格按空值处理。 */
export function importInput(
  fields: ListFields,
  row: ImportRow,
  current: Record<string, unknown> | undefined,
  keys: string[],
) {
  const input: Record<string, unknown> = {};
  for (const field of Object.keys(fields)) {
    if (field === "creationDate" || field === "lastUpdateDate") {
      continue;
    }
    if (field in row.values) {
      const raw = row.values[field];
      input[field] = raw === "" ? (keys.includes(field) ? "" : null) : fields[field].type === "boolean" ? readBoolean(raw) : raw;
    } else if (current) {
      input[field] = current[field] ?? null;
    }
  }
  return input;
}

export function zodMessages(issues: Array<{ message: string }>) {
  return [...new Set(issues.map((issue) => issue.message))].join("；");
}

export function readBoolean(value: string) {
  const lowered = value.trim().toLowerCase();
  if (["是", "true", "1", "y", "yes"].includes(lowered)) {
    return true;
  }
  if (["否", "false", "0", "n", "no"].includes(lowered)) {
    return false;
  }
  return value;
}

export function errorText(error: unknown, fallback: string) {
  if (error && typeof error === "object" && "getResponse" in error) {
    const response = (error as { getResponse: () => unknown }).getResponse();
    if (typeof response === "string") {
      return response;
    }
    if (response && typeof response === "object" && "message" in response) {
      const message = (response as { message: unknown }).message;
      return Array.isArray(message) ? message.join("；") : String(message);
    }
  }
  return error instanceof Error ? error.message : fallback;
}
