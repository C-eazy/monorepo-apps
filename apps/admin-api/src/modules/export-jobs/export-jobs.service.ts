import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { BadRequestException, Injectable, NotFoundException, type OnModuleInit } from "@nestjs/common";
import { ModuleRef } from "@nestjs/core";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import type { ClientSession } from "../../auth/auth.service";
import { exportFileName } from "../../common/export-file";
import { buildListWhere, readPage, type ListFields } from "../../common/list-query";
import { DatabaseService } from "../../database/database.service";
import { exportJob } from "../../database/schema";
import { MaterialsService } from "../materials/materials.service";
import { SupplyCentersService } from "../supply-centers/supply-centers.service";
import { SupplyUnitsService } from "../supply-units/supply-units.service";

export const exportJobListFields = {
  menuName: { type: "text", label: "菜单名称", column: exportJob.menuName },
  status: { type: "enum", label: "状态", values: ["pending", "running", "success", "failed"], column: exportJob.status },
  filename: { type: "text", label: "附件名称", column: exportJob.filename },
  creationDate: { type: "datetime", label: "提交时间", column: exportJob.creationDate },
} satisfies ListFields;

export type ExportResource = "materials" | "supplyCenters" | "supplyUnits";

export type ExportJobEvent = {
  id: number;
  status: string;
  filename: string;
  fileSize: number | null;
  message: string | null;
  menuName: string;
};

type JobRow = typeof exportJob.$inferSelect;
type JobListener = (event: ExportJobEvent) => void;

const resourceNames: Record<ExportResource, string> = {
  materials: "物料",
  supplyCenters: "供应中心",
  supplyUnits: "计划工厂",
};

function text(value: unknown) {
  return value == null ? "" : String(value).trim();
}

function ownerKey(tenantId: string, createdBy: string) {
  return `${tenantId}:${createdBy}`;
}

function toEvent(row: JobRow): ExportJobEvent {
  return {
    id: row.id,
    status: row.status,
    filename: row.filename,
    fileSize: row.fileSize,
    message: row.message,
    menuName: row.menuName,
  };
}

function toView(row: JobRow) {
  return {
    id: row.id,
    resource: row.resource,
    menuName: row.menuName,
    filename: row.filename,
    fileType: row.fileType,
    fileSize: row.fileSize,
    fileSizeKb: row.fileSize == null ? null : Math.round((row.fileSize / 1024) * 100) / 100,
    status: row.status,
    message: row.message,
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

@Injectable()
export class ExportJobsService implements OnModuleInit {
  private readonly listeners = new Map<string, Set<JobListener>>();
  private running = false;

  constructor(
    private readonly database: DatabaseService,
    private readonly moduleRef: ModuleRef,
  ) {}

  async onModuleInit() {
    await this.database.db
      .update(exportJob)
      .set({ status: "pending", message: null, startedAt: null, lastUpdateDate: new Date() })
      .where(eq(exportJob.status, "running"));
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

  async submit(resource: ExportResource, body: unknown, user: ClientSession) {
    const input = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const prepared = await this.counter(resource).countExport(input, user);
    const filename = exportFileName(prepared.request.filename, prepared.request.fileType);
    const [row] = await this.database.db
      .insert(exportJob)
      .values({
        tenantId: user.tenantId,
        createdBy: user.sub,
        createdByName: user.name || null,
        resource,
        menuName: text(input.menuName) || resourceNames[resource],
        filename,
        fileType: prepared.request.fileType,
        status: "pending",
        requestBody: JSON.stringify(input),
        lastUpdatedBy: user.sub,
      })
      .returning();
    if (!row) {
      throw new BadRequestException("导出任务没有创建成功");
    }
    this.emit(row);
    void this.pump();
    return toView(row);
  }

  async saveUpload(
    user: ClientSession,
    file: { originalname?: string; buffer?: Buffer; size?: number } | undefined,
    body: Record<string, unknown>,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException("请上传导出文件");
    }
    if (file.buffer.length > 20 * 1024 * 1024) {
      throw new BadRequestException("导出文件超过 20MB");
    }
    const fileType = text(body.fileType) === "csv" || /\.csv$/i.test(text(body.filename) || file.originalname || "") ? "csv" : "xlsx";
    const rawName = text(body.filename) || text(file.originalname) || `export.${fileType}`;
    const filename = exportFileName(rawName, fileType);
    const resource = text(body.resource).slice(0, 40) || "frontend";
    const startedAt = new Date();
    const [row] = await this.database.db
      .insert(exportJob)
      .values({
        tenantId: user.tenantId,
        createdBy: user.sub,
        createdByName: user.name || null,
        resource,
        menuName: text(body.menuName) || resourceNames[resource as ExportResource] || "导出",
        filename,
        fileType,
        status: "running",
        requestBody: JSON.stringify({
          source: "frontend",
          scope: text(body.scope) || null,
          rowCount: Number(body.rowCount) || null,
        }),
        startedAt,
        lastUpdatedBy: user.sub,
      })
      .returning();
    if (!row) {
      throw new BadRequestException("导出任务没有创建成功");
    }
    const filePath = join(process.cwd(), "data", "exports", `${row.tenantId}`, `${row.id}.${fileType}`);
    try {
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, file.buffer);
      const finishedAt = new Date();
      const [done] = await this.database.db
        .update(exportJob)
        .set({
          status: "success",
          filePath,
          fileSize: file.buffer.length,
          message: "导出完成",
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          finishedAt,
          lastUpdatedBy: user.sub,
          lastUpdateDate: finishedAt,
        })
        .where(eq(exportJob.id, row.id))
        .returning();
      if (!done) {
        throw new BadRequestException("导出文件没有保存成功");
      }
      this.emit(done);
      return toView(done);
    } catch (error) {
      const finishedAt = new Date();
      const message = error instanceof Error ? error.message.slice(0, 500) : "导出失败";
      const [failed] = await this.database.db
        .update(exportJob)
        .set({
          status: "failed",
          message,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          finishedAt,
          lastUpdatedBy: user.sub,
          lastUpdateDate: finishedAt,
        })
        .where(eq(exportJob.id, row.id))
        .returning();
      if (failed) {
        this.emit(failed);
      }
      throw error instanceof BadRequestException ? error : new BadRequestException(message);
    }
  }

  async list(body: unknown, user: ClientSession) {
    const input = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const { page, pageSize, offset } = readPage(input);
    const where = and(
      eq(exportJob.tenantId, user.tenantId),
      eq(exportJob.createdBy, user.sub),
      buildListWhere(exportJobListFields, input),
    );
    const [totalRow] = await this.database.db.select({ total: count() }).from(exportJob).where(where);
    const rows = await this.database.db
      .select()
      .from(exportJob)
      .where(where)
      .orderBy(desc(exportJob.creationDate), desc(exportJob.id))
      .limit(pageSize)
      .offset(offset);
    return { list: rows.map(toView), total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  async get(id: number, user: ClientSession) {
    return toView(await this.requireOwn(id, user));
  }

  async readFile(id: number, user: ClientSession) {
    const row = await this.requireOwn(id, user);
    if (row.status !== "success" || !row.filePath) {
      throw new BadRequestException(row.status === "failed" ? row.message || "导出失败" : "文件还没有生成");
    }
    const body = await readFile(row.filePath).catch(() => null);
    if (!body) {
      throw new NotFoundException("导出文件不存在");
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
      throw new BadRequestException("导出任务 ID 不合法");
    }
    const [row] = await this.database.db
      .select()
      .from(exportJob)
      .where(and(eq(exportJob.id, id), eq(exportJob.tenantId, user.tenantId), eq(exportJob.createdBy, user.sub)));
    if (!row) {
      throw new NotFoundException("导出任务不存在");
    }
    return row;
  }

  private counter(resource: ExportResource) {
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
          .from(exportJob)
          .where(inArray(exportJob.status, ["pending"]))
          .orderBy(exportJob.id)
          .limit(1);
        if (!next) {
          return;
        }
        await this.run(next);
      }
    } finally {
      this.running = false;
    }
  }

  private async run(job: JobRow) {
    const startedAt = new Date();
    const [running] = await this.database.db
      .update(exportJob)
      .set({
        status: "running",
        startedAt,
        message: null,
        lastUpdatedBy: job.createdBy,
        lastUpdateDate: startedAt,
      })
      .where(and(eq(exportJob.id, job.id), eq(exportJob.status, "pending")))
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
    try {
      const file = await this.counter(job.resource as ExportResource).exportFile(JSON.parse(job.requestBody), user);
      const filePath = join(process.cwd(), "data", "exports", `${job.tenantId}`, `${job.id}.${job.fileType}`);
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, file.body);
      const finishedAt = new Date();
      const [done] = await this.database.db
        .update(exportJob)
        .set({
          status: "success",
          filename: job.filename,
          filePath,
          fileSize: file.body.length,
          message: "导出完成",
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          finishedAt,
          lastUpdatedBy: job.createdBy,
          lastUpdateDate: finishedAt,
        })
        .where(eq(exportJob.id, job.id))
        .returning();
      if (done) {
        this.emit(done);
      }
    } catch (error) {
      const finishedAt = new Date();
      const message = error instanceof Error ? error.message.slice(0, 500) : "导出失败";
      const [failed] = await this.database.db
        .update(exportJob)
        .set({
          status: "failed",
          message,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          finishedAt,
          lastUpdatedBy: job.createdBy,
          lastUpdateDate: finishedAt,
        })
        .where(eq(exportJob.id, job.id))
        .returning();
      if (failed) {
        this.emit(failed);
      }
    }
  }
}
