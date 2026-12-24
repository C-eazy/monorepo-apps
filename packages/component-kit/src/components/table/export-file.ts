import type { TableColumn } from "@ai-admin/page-schema";

export type ExportFileType = "xlsx" | "csv";
export type ExportDataScope = "selected" | "page" | "all";

export type ExportColumn = {
  field: string;
  title: string;
};

export type ExportDialogValues = {
  filename: string;
  fileType: ExportFileType;
  scope: ExportDataScope;
  fields: string[];
  formula: boolean;
  merge: boolean;
};

export function exportableColumns(columns: TableColumn[]): ExportColumn[] {
  return columns.flatMap((column) => {
    if (column.children?.length) {
      return exportableColumns(column.children);
    }
    if (column.widget === "button" || column.widget === "group" || !column.dataIndex) {
      return [];
    }
    return [{ field: column.dataIndex, title: column.title || column.dataIndex }];
  });
}

export function exportUrlOf(sourceUrl: string) {
  const trimmed = sourceUrl.trim();
  if (!trimmed) {
    return "";
  }
  const [path, search = ""] = trimmed.split("?");
  const next = path.replace(/\/$/, "").replace(/\/query$/i, "") + "/export";
  return search ? `${next}?${search}` : next;
}

export function configuredExportUrlOf(exportUrl: string | undefined, sourceUrl: string) {
  const configured = exportUrl?.trim() ?? "";
  return configured || exportUrlOf(sourceUrl);
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportTimestamp(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export function fileNameWithExt(filename: string, fileType: ExportFileType) {
  const base = filename.trim().replace(/\.(xlsx|csv)$/i, "") || "export";
  const stamped = /_\d{14}$/.test(base) ? base : `${base}_${exportTimestamp()}`;
  return `${stamped}.${fileType}`;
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

export function buildCsv(columns: ExportColumn[], rows: Record<string, unknown>[], formula: boolean) {
  const header = columns.map((column) => csvCell(column.title)).join(",");
  const body = rows.map((row) => columns.map((column) => csvCell(cellText(row[column.field], formula))).join(","));
  return `\uFEFF${[header, ...body].join("\n")}`;
}

function xmlText(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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

function u16(value: number) {
  return Uint8Array.of(value & 255, (value >>> 8) & 255);
}

function u32(value: number) {
  return Uint8Array.of(value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255);
}

function concat(parts: Uint8Array[]) {
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function zipStore(files: { name: string; content: string }[]) {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = encoder.encode(file.content);
    const crc = crc32(data);
    const local = concat([
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(data.length),
      u32(data.length),
      u16(name.length),
      u16(0),
      name,
      data,
    ]);
    const central = concat([
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(data.length),
      u32(data.length),
      u16(name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      name,
    ]);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }
  const centralDir = concat(centrals);
  const end = concat([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralDir.length),
    u32(offset),
    u16(0),
  ]);
  return concat([...locals, centralDir, end]);
}

function mergeRanges(
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
  mergeFields: string[],
) {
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

export function buildXlsx(
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
  options: { formula: boolean; merge: boolean; mergeFields?: string[] },
) {
  const sheetRows = [
    columns.map((column) => column.title),
    ...rows.map((row) => columns.map((column) => cellText(row[column.field], options.formula))),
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
  const merges = options.merge ? mergeRanges(columns, rows, options.mergeFields ?? []) : [];
  const mergeXml =
    merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>`
      : "";
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetData}</sheetData>${mergeXml}</worksheet>`;
  const bytes = zipStore([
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
  return new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export function buildExportBlob(
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
  values: Pick<ExportDialogValues, "fileType" | "formula" | "merge">,
  mergeFields: string[] = [],
) {
  if (values.fileType === "csv") {
    return new Blob([buildCsv(columns, rows, values.formula)], { type: "text/csv;charset=utf-8" });
  }
  return buildXlsx(columns, rows, { formula: values.formula, merge: values.merge, mergeFields });
}

export type ExportJobEvent = {
  id: number;
  status: string;
  filename: string;
  fileSize: number | null;
  message: string | null;
  menuName: string;
};

type ExportJobView = ExportJobEvent & {
  fileType?: string;
};

function apiRootOf(url: string) {
  const trimmed = url.trim();
  const [path] = trimmed.split("?");
  return path
    .replace(/\/exportJobs(?:\/.*)?$/i, "")
    .replace(/\/[^/]+\/(?:query|export)\/?$/i, "");
}

export function exportJobsUrlOf(exportUrl: string) {
  const root = apiRootOf(exportUrl);
  return root ? `${root}/exportJobs` : "";
}

export function exportResourceOf(sourceUrl: string) {
  const [path] = sourceUrl.trim().split("?");
  const parts = path.replace(/\/$/, "").split("/").filter(Boolean);
  const leaf = parts.at(-1) ?? "";
  if (leaf === "query" || leaf === "export") {
    return parts.at(-2) ?? "";
  }
  return leaf;
}

async function readJson<T>(response: Response) {
  const payload = (await response.json().catch(() => null)) as { code?: number; msg?: string; data?: T } | T | null;
  if (!response.ok) {
    const message = payload && typeof payload === "object" && "msg" in payload ? payload.msg : "";
    throw new Error(message || `请求失败：${response.status}`);
  }
  if (payload && typeof payload === "object" && "code" in payload) {
    if (payload.code !== 0) {
      throw new Error(payload.msg || "请求失败");
    }
    return payload.data as T;
  }
  return payload as T;
}

export async function downloadExportJobFile(jobsUrl: string, job: Pick<ExportJobView, "id" | "filename">) {
  const response = await fetch(`${jobsUrl}/${job.id}/file`, { credentials: "include" });
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok || contentType.includes("application/json")) {
    const payload = (await response.json().catch(() => null)) as { msg?: string } | null;
    throw new Error(payload?.msg || `下载失败：${response.status}`);
  }
  downloadBlob(job.filename, await response.blob());
}

type ExportWaiter = {
  jobId: number;
  resolve: (job: ExportJobEvent) => void;
  reject: (error: Error) => void;
  timer: number;
};

type ExportHub = {
  ready: Promise<void>;
  latest: Map<number, ExportJobEvent>;
  waiters: Set<ExportWaiter>;
  listeners: Set<(job: ExportJobEvent) => void>;
};

const exportHubs = new Map<string, ExportHub>();

function settleWaiters(hub: ExportHub, job: ExportJobEvent) {
  if (job.status !== "success" && job.status !== "failed") {
    return;
  }
  for (const waiter of [...hub.waiters]) {
    if (waiter.jobId !== job.id) {
      continue;
    }
    hub.waiters.delete(waiter);
    window.clearTimeout(waiter.timer);
    if (job.status === "failed") {
      waiter.reject(new Error(job.message || "导出失败"));
      continue;
    }
    waiter.resolve(job);
  }
}

export function connectExportEvents(jobsUrl: string) {
  const existing = exportHubs.get(jobsUrl);
  if (existing) {
    return existing.ready;
  }
  const hub: ExportHub = {
    ready: Promise.resolve(),
    latest: new Map(),
    waiters: new Set(),
    listeners: new Set(),
  };
  hub.ready = new Promise<void>((resolve, reject) => {
    const source = new EventSource(`${jobsUrl}/events`, { withCredentials: true });
    let opened = false;
    source.addEventListener("export", (event) => {
      try {
        const job = JSON.parse((event as MessageEvent<string>).data) as ExportJobEvent;
        hub.latest.set(job.id, job);
        settleWaiters(hub, job);
        for (const listener of hub.listeners) {
          listener(job);
        }
      } catch {
        // 推送内容不是任务状态时继续等下一条
      }
    });
    source.onopen = () => {
      if (opened) {
        return;
      }
      opened = true;
      resolve();
    };
    source.onerror = () => {
      if (opened) {
        return;
      }
      source.close();
      exportHubs.delete(jobsUrl);
      reject(new Error("导出推送连接失败"));
    };
  });
  exportHubs.set(jobsUrl, hub);
  return hub.ready;
}

export function subscribeExportEvents(jobsUrl: string, listener: (job: ExportJobEvent) => void) {
  void connectExportEvents(jobsUrl);
  const hub = exportHubs.get(jobsUrl);
  hub?.listeners.add(listener);
  return () => {
    hub?.listeners.delete(listener);
  };
}

export async function waitForExportJob(jobsUrl: string, jobId: number, timeoutMs = 5 * 60 * 1000) {
  await connectExportEvents(jobsUrl);
  const hub = exportHubs.get(jobsUrl);
  if (!hub) {
    throw new Error("导出推送连接失败");
  }
  const matched = hub.latest.get(jobId);
  if (matched && (matched.status === "success" || matched.status === "failed")) {
    if (matched.status === "failed") {
      throw new Error(matched.message || "导出失败");
    }
    return matched;
  }
  return new Promise<ExportJobEvent>((resolve, reject) => {
    const waiter: ExportWaiter = {
      jobId,
      resolve,
      reject,
      timer: window.setTimeout(() => {
        hub.waiters.delete(waiter);
        reject(new Error("导出超时，请到我的导出查看"));
      }, timeoutMs),
    };
    hub.waiters.add(waiter);
  });
}

export async function uploadExportJobFile(
  jobsUrl: string,
  options: {
    blob: Blob;
    filename: string;
    fileType: ExportFileType;
    menuName?: string;
    resource?: string;
    scope?: ExportDataScope;
    rowCount?: number;
  },
) {
  const form = new FormData();
  form.append("file", options.blob, options.filename);
  form.append("filename", options.filename);
  form.append("fileType", options.fileType);
  if (options.menuName) {
    form.append("menuName", options.menuName);
  }
  if (options.resource) {
    form.append("resource", options.resource);
  }
  if (options.scope) {
    form.append("scope", options.scope);
  }
  if (options.rowCount != null) {
    form.append("rowCount", String(options.rowCount));
  }
  const response = await fetch(`${jobsUrl}/upload`, {
    method: "POST",
    credentials: "include",
    body: form,
  });
  return readJson<ExportJobView>(response);
}

export async function downloadBackendExport(options: {
  url: string;
  method?: string;
  query: Record<string, unknown>;
  columns: ExportColumn[];
  values: ExportDialogValues;
  mergeFields?: string[];
  menuName?: string;
}) {
  const jobsUrl = exportJobsUrlOf(options.url);
  if (!jobsUrl) {
    throw new Error("当前表格没有导出任务接口");
  }
  await connectExportEvents(jobsUrl);
  const response = await fetch(options.url, {
    method: options.method?.trim() || "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...options.query,
      columns: options.columns,
      fileType: options.values.fileType,
      filename: options.values.filename,
      formula: options.values.formula,
      merge: options.values.merge,
      mergeFields: options.mergeFields ?? [],
      menuName: options.menuName,
    }),
  });
  const job = await readJson<ExportJobView>(response);
  if (!job?.id) {
    throw new Error("导出任务没有创建成功");
  }
  const done = await waitForExportJob(jobsUrl, job.id);
  await downloadExportJobFile(jobsUrl, done);
}
