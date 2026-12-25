import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { BadRequestException, Injectable, NotFoundException, type OnModuleInit } from "@nestjs/common";
import { ModuleRef } from "@nestjs/core";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import type { ClientSession } from "../../auth/auth.service";
import { buildExportFile } from "../../common/export-file";
import {
  errorText,
  IMPORT_FILE_LIMIT,
  readImportColumns,
  readImportSheet,
  type ImportColumn,
  type ImportFileType,
  type ImportIssue,
  type ImportOutcome,
} from "../../common/import-file";
import { buildListWhere, readPage, type ListFields } from "../../common/list-query";
import { DatabaseService } from "../../database/database.service";
import { importJob } from "../../database/schema";
import { materialListFields, MaterialsService } from "../materials/materials.service";
import { supplyCenterListFields, SupplyCentersService } from "../supply-centers/supply-centers.service";
import { supplyUnitListFields, SupplyUnitsService } from "../supply-units/supply-units.service";

export const importJobListFields = {
  menuName: { type: "text", label: "菜单名称", column: importJob.menuName },
  status: { type: "enum", label: "状态", values: ["pending", "running", "success", "failed"], column: importJob.status },
  filename: { type: "text", label: "文件名称", column: importJob.filename },
  creationDate: { type: "datetime", label: "提交时间", column: importJob.creationDate },
} satisfies ListFields;

export type ImportResource = "materials" | "supplyCenters" | "supplyUnits";

export type ImportJobEvent = {
  id: number;
  status: string;
  filename: string;
  message: string | null;
  menuName: string;
  totalCount: number | null;
  createdCount: number | null;
  updatedCount: number | null;
  failedCount: number | null;
  hasErrorFile: boolean;
};

type JobRow = typeof importJob.$inferSelect;
type JobListener = (event: ImportJobEvent) => void;

const resources: Record<ImportResource, { name: string; fields: ListFields }> = {
  materials: { name: "物料", fields: materialListFields },
  supplyCenters: { name: "供应中心", fields: supplyCenterListFields },
  supplyUnits: { name: "计划工厂", fields: supplyUnitListFields },
};

function text(value: unknown) {
  return value == null ? "" : String(value).trim();
}

function ownerKey(tenantId: string, createdBy: string) {
  return `${tenantId}:${createdBy}`;
}

function toEvent(row: JobRow): ImportJobEvent {
  return {
    id: row.id,
    status: row.status,
    filename: row.filename,
    message: row.message,
    menuName: row.menuName,
    totalCount: row.totalCount,
    createdCount: row.createdCount,
    updatedCount: row.updatedCount,
    failedCount: row.failedCount,
    hasErrorFile: Boolean(row.errorFilePath),
  };
}

function toView(row: JobRow) {
  return {
    ...toEvent(row),
    resource: row.resource,
    fileType: row.fileType,
    fileSize: row.fileSize,
    fileSizeKb: Math.round((row.fileSize / 1024) * 100) / 100,
    durationMs: row.durationMs,
    durationSeconds: row.durationMs == null ? null : Math.round((row.durationMs / 1000) * 100) / 100,
    createdBy: row.createdBy,
    createdByName: row.createdByName,
    lastUpdatedBy: row.lastUpdatedBy,
    creationDate: row.creationDate,
    lastUpdateDate: row.lastUpdateDate,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
  };
}

function safeName(name: string) {
  return name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 200) || "import";
}

@Injectable()
export class ImportJobsService implements OnModuleInit {
  private readonly listeners = new Map<string, Set<JobListener>>();
  private running = false;

  constructor(
    private readonly database: DatabaseService,
    private readonly moduleRef: ModuleRef,
  ) {}

  async onModuleInit() {
    await this.database.db
      .update(importJob)
      .set({ status: "pending", message: null, startedAt: null, lastUpdateDate: new Date() })
      .where(eq(importJob.status, "running"));
    void this.pump();
  }

  subscribe(user: ClientSession, listener: JobListener) {
    const key = ownerKey(user.tenantId, user.sub);
    const group = this.listeners.get(key) ?? new Set<JobListener>();
    group.add(listener);
    this.listeners.set(key, group);
    return () => {
      group.delete(listener);
      if (group.size === 0) {
        this.listeners.delete(key);
      }
    };
  }

  async submit(
    resource: ImportResource,
    file: { originalname?: string; buffer?: Buffer; size?: number } | undefined,
    body: Record<string, unknown>,
    user: ClientSession,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException("请选择要导入的文件");
    }
    if (file.buffer.length > IMPORT_FILE_LIMIT) {
      throw new BadRequestException("导入文件超过 20MB");
    }
    const filename = safeName(text(file.originalname) || "import.xlsx");
    const fileType: ImportFileType | "" = /\.csv$/i.test(filename) ? "csv" : /\.xlsx$/i.test(filename) ? "xlsx" : "";
    if (!fileType) {
      throw new BadRequestException("只支持 xlsx 和 csv 文件");
    }
    const columns = readImportColumns(resources[resource].fields, body.columns);
    const [row] = await this.database.db
      .insert(importJob)
      .values({
        tenantId: user.tenantId,
        createdBy: user.sub,
        createdByName: user.name || null,
        resource,
        menuName: text(body.menuName).slice(0, 100) || resources[resource].name,
        filename,
        fileType,
        fileSize: file.buffer.length,
        filePath: "",
        status: "pending",
        requestBody: JSON.stringify({ columns }),
        lastUpdatedBy: user.sub,
      })
      .returning();
    if (!row) {
      throw new BadRequestException("导入任务没有创建成功");
    }
    const filePath = join(process.cwd(), "data", "imports", row.tenantId, `${row.id}.${fileType}`);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, file.buffer);
    const [saved] = await this.database.db
      .update(importJob)
      .set({ filePath })
      .where(eq(importJob.id, row.id))
      .returning();
    this.emit(saved ?? row);
    void this.pump();
    return toView(saved ?? row);
  }

  async list(body: unknown, user: ClientSession) {
    const input = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const { page, pageSize, offset } = readPage(input);
    const where = and(
      eq(importJob.tenantId, user.tenantId),
      eq(importJob.createdBy, user.sub),
      buildListWhere(importJobListFields, input),
    );
    const [totalRow] = await this.database.db.select({ total: count() }).from(importJob).where(where);
    const rows = await this.database.db
      .select()
      .from(importJob)
      .where(where)
      .orderBy(desc(importJob.creationDate), desc(importJob.id))
      .limit(pageSize)
      .offset(offset);
    return { list: rows.map(toView), total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  async get(id: number, user: ClientSession) {
    return toView(await this.requireOwn(id, user));
  }

  async readFile(id: number, user: ClientSession, kind: "source" | "error") {
    const row = await this.requireOwn(id, user);
    const path = kind === "error" ? row.errorFilePath : row.filePath;
    if (!path) {
      throw new NotFoundException(kind === "error" ? "这次导入没有错误文件" : "导入文件不存在");
    }
    const body = await readFile(path).catch(() => null);
    if (!body) {
      throw new NotFoundException("导入文件不存在");
    }
    if (kind === "error") {
      return {
        filename: `${row.filename.replace(/\.(xlsx|csv)$/i, "")}_错误.xlsx`,
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        body,
      };
    }
    return {
      filename: row.filename,
      contentType:
        row.fileType === "csv"
          ? "text/csv;charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      body,
    };
  }

  private async requireOwn(id: number, user: ClientSession) {
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException("导入任务 ID 不合法");
    }
    const [row] = await this.database.db
      .select()
      .from(importJob)
      .where(and(eq(importJob.id, id), eq(importJob.tenantId, user.tenantId), eq(importJob.createdBy, user.sub)));
    if (!row) {
      throw new NotFoundException("导入任务不存在");
    }
    return row;
  }

  private importer(resource: ImportResource) {
    if (resource === "materials") {
      return this.moduleRef.get(MaterialsService, { strict: false });
    }
    if (resource === "supplyCenters") {
      return this.moduleRef.get(SupplyCentersService, { strict: false });
    }
    return this.moduleRef.get(SupplyUnitsService, { strict: false });
  }

  private emit(row: JobRow) {
    const event = toEvent(row);
    for (const listener of this.listeners.get(ownerKey(row.tenantId, row.createdBy)) ?? []) {
      listener(event);
    }
  }

  private async pump() {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      while (true) {
        const [next] = await this.database.db
          .select()
          .from(importJob)
          .where(inArray(importJob.status, ["pending"]))
          .orderBy(importJob.id)
          .limit(1);
        if (!next || !next.filePath) {
          return;
        }
        await this.run(next);
      }
    } finally {
      this.running = false;
    }
  }

  private async finish(
    job: JobRow,
    startedAt: Date,
    patch: Partial<typeof importJob.$inferInsert> & { status: "success" | "failed"; message: string },
  ) {
    const finishedAt = new Date();
    const [done] = await this.database.db
      .update(importJob)
      .set({
        ...patch,
        message: patch.message.slice(0, 500),
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        finishedAt,
        lastUpdatedBy: job.createdBy,
        lastUpdateDate: finishedAt,
      })
      .where(eq(importJob.id, job.id))
      .returning();
    if (done) {
      this.emit(done);
    }
  }

  private async writeErrorFile(job: JobRow, columns: ImportColumn[], rows: Map<number, Record<string, string>>, issues: ImportIssue[]) {
    const byRow = new Map<number, string[]>();
    for (const issue of issues) {
      byRow.set(issue.rowNumber, [...(byRow.get(issue.rowNumber) ?? []), issue.message]);
    }
    const records = [...byRow.entries()]
      .sort(([left], [right]) => left - right)
      .map(([rowNumber, messages]) => ({
        rowNumber,
        message: messages.join("；"),
        ...(rows.get(rowNumber) ?? {}),
      }));
    const file = buildExportFile(records, {
      columns: [
        { field: "rowNumber", title: "行号" },
        { field: "message", title: "错误原因" },
        ...columns,
      ],
      fileType: "xlsx",
      filename: "import-errors",
      mergeFields: [],
    });
    const path = join(process.cwd(), "data", "imports", job.tenantId, `${job.id}-errors.xlsx`);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, file.body);
    return { path, failedCount: byRow.size };
  }

  private async run(job: JobRow) {
    const startedAt = new Date();
    const [running] = await this.database.db
      .update(importJob)
      .set({ status: "running", startedAt, message: null, lastUpdatedBy: job.createdBy, lastUpdateDate: startedAt })
      .where(and(eq(importJob.id, job.id), eq(importJob.status, "pending")))
      .returning();
    if (!running) {
      return;
    }
    this.emit(running);
    const user = {
      sub: job.createdBy,
      name: job.createdByName ?? "",
      email: null,
      tenantId: job.tenantId,
    } as ClientSession;
    const request = JSON.parse(job.requestBody) as { columns: ImportColumn[] };
    let sheetRows = new Map<number, Record<string, string>>();
    let sheetColumns = request.columns;
    let totalCount: number | null = null;
    try {
      const buffer = await readFile(job.filePath);
      const sheet = await readImportSheet(buffer, job.fileType as ImportFileType, request.columns);
      sheetRows = new Map(sheet.rows.map((row) => [row.rowNumber, row.values]));
      sheetColumns = sheet.columns;
      totalCount = sheet.rows.length;
      const outcome: ImportOutcome = await this.importer(job.resource as ImportResource).importRows(sheet, user);
      if (outcome.ok) {
        await this.finish(job, startedAt, {
          status: "success",
          totalCount,
          createdCount: outcome.created,
          updatedCount: outcome.updated,
          failedCount: 0,
          message: `导入完成：新增 ${outcome.created} 条，更新 ${outcome.updated} 条`,
        });
        return;
      }
      const error = await this.writeErrorFile(job, sheetColumns, sheetRows, outcome.issues);
      await this.finish(job, startedAt, {
        status: "failed",
        totalCount,
        createdCount: 0,
        updatedCount: 0,
        failedCount: error.failedCount,
        errorFilePath: error.path,
        message: `${error.failedCount} 行校验失败，整批未写入`,
      });
    } catch (error) {
      await this.finish(job, startedAt, {
        status: "failed",
        totalCount,
        message: errorText(error, "导入失败"),
      });
    }
  }
}
