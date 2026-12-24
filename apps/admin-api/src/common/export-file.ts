import { BadRequestException } from "@nestjs/common";
import type { Response } from "express";
import { formatDates } from "./format-dates";
import type { ListFields } from "./list-query";

export const EXPORT_LIMIT = 20000;

export type ExportFileType = "xlsx" | "csv";

export type ExportColumn = {
  field: string;
  title: string;
};

export type ExportRequest = {
  columns: ExportColumn[];
  fileType: ExportFileType;
  filename: string;
  formula: boolean;
  merge: boolean;
  mergeFields: string[];
};

function text(value: unknown) {
  return value == null ? "" : String(value).trim();
}

export function exportTimestamp(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export function exportFileName(filename: string, fileType: ExportFileType) {
  const base = filename.trim().replace(/\.(xlsx|csv)$/i, "") || "export";
  const stamped = /_\d{14}$/.test(base) ? base : `${base}_${exportTimestamp()}`;
  return `${stamped}.${fileType}`;
}

function readColumns(fields: ListFields, body: Record<string, unknown>): ExportColumn[] {
  const raw = body.columns;
  if (raw == null) {
    return Object.entries(fields).map(([field, item]) => ({ field, title: item.label }));
  }
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new BadRequestException("请选择要导出的字段");
  }
  return raw.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new BadRequestException("导出字段不合法");
    }
    const record = item as Record<string, unknown>;
    const field = text(record.field);
    if (!field) {
      throw new BadRequestException("导出字段不合法");
    }
    return { field, title: text(record.title) || fields[field]?.label || field };
  });
}

export function readExportRequest(fields: ListFields, body: unknown): { input: Record<string, unknown>; request: ExportRequest } {
  const input = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const fileType = text(input.fileType) === "csv" ? "csv" : "xlsx";
  const filename = text(input.filename) || "export";
  const mergeFields = Array.isArray(input.mergeFields)
    ? input.mergeFields.map((item) => text(item)).filter(Boolean)
    : [];
  return {
    input,
    request: {
      columns: readColumns(fields, input),
      fileType,
      filename,
      formula: input.formula === true,
      merge: input.merge !== false,
      mergeFields,
    },
  };
}

export function assertExportLimit(total: number) {
  if (total > EXPORT_LIMIT) {
    throw new BadRequestException(`导出数据超过 ${EXPORT_LIMIT} 条，请缩小筛选范围`);
  }
}

function cellText(value: unknown, formula: boolean) {
  if (value == null) {
    return "";
  }
  if (!formula && typeof value === "boolean") {
    return value ? "是" : "否";
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

function csvCell(value: string) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function xmlText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function colName(index: number) {
  let name = "";
  let current = index + 1;
  while (current > 0) {
    const rest = (current - 1) % 26;
    name = String.fromCharCode(65 + rest) + name;
    current = Math.floor((current - 1) / 26);
  }
  return name;
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function concat(parts: Uint8Array[]) {
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const out = Buffer.alloc(size);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function zipStore(files: { name: string; content: string }[]) {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name);
    const data = Buffer.from(file.content);
    const crc = crc32(data);
    const local = Buffer.alloc(30 + name.length + data.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    name.copy(local, 30);
    data.copy(local, 30 + name.length);
    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    name.copy(central, 46);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }
  const centralDir = concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDir.length, 12);
  end.writeUInt32LE(offset, 16);
  return concat([...locals, centralDir, end]);
}

function mergeRanges(columns: ExportColumn[], rows: Record<string, unknown>[], mergeFields: string[]) {
  const fields = new Set(mergeFields);
  const ranges: string[] = [];
  columns.forEach((column, colIndex) => {
    if (!fields.has(column.field)) {
      return;
    }
    let start = 0;
    while (start < rows.length) {
      const value = cellText(rows[start]?.[column.field], true);
      let end = start;
      while (end + 1 < rows.length && value && cellText(rows[end + 1]?.[column.field], true) === value) {
        end += 1;
      }
      if (end > start) {
        const col = colName(colIndex);
        ranges.push(`${col}${start + 2}:${col}${end + 2}`);
      }
      start = end + 1;
    }
  });
  return ranges;
}

function buildCsv(columns: ExportColumn[], rows: Record<string, unknown>[], formula: boolean) {
  const header = columns.map((column) => csvCell(column.title)).join(",");
  const body = rows.map((row) => columns.map((column) => csvCell(cellText(row[column.field], formula))).join(","));
  return Buffer.from(`\uFEFF${[header, ...body].join("\n")}`, "utf8");
}

function buildXlsx(columns: ExportColumn[], rows: Record<string, unknown>[], request: ExportRequest) {
  const sheetRows = [
    columns.map((column) => column.title),
    ...rows.map((row) => columns.map((column) => cellText(row[column.field], request.formula))),
  ];
  const sheetData = sheetRows
    .map((cells, rowIndex) => {
      const body = cells
        .map((value, colIndex) => {
          const ref = `${colName(colIndex)}${rowIndex + 1}`;
          return `<c r="${ref}" t="inlineStr"><is><t>${xmlText(value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIndex + 1}">${body}</row>`;
    })
    .join("");
  const merges = request.merge ? mergeRanges(columns, rows, request.mergeFields) : [];
  const mergeXml =
    merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>`
      : "";
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetData}</sheetData>${mergeXml}</worksheet>`;
  return zipStore([
    {
      name: "[Content_Types].xml",
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    },
    {
      name: "_rels/.rels",
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    },
    {
      name: "xl/workbook.xml",
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    },
    { name: "xl/worksheets/sheet1.xml", content: sheet },
  ]);
}

export function buildExportFile(rows: Record<string, unknown>[], request: ExportRequest) {
  const formatted = formatDates(rows);
  const filename = exportFileName(request.filename, request.fileType);
  if (request.fileType === "csv") {
    return {
      filename,
      contentType: "text/csv;charset=utf-8",
      body: buildCsv(request.columns, formatted, request.formula),
    };
  }
  return {
    filename,
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    body: buildXlsx(request.columns, formatted, request),
  };
}

export function sendExportFile(response: Response, file: { filename: string; contentType: string; body: Buffer }) {
  const encoded = encodeURIComponent(file.filename);
  response.setHeader("Content-Type", file.contentType);
  response.setHeader("Content-Disposition", `attachment; filename="${encoded}"; filename*=UTF-8''${encoded}`);
  response.send(file.body);
}
