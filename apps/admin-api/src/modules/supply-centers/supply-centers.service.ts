import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, count, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import type { ClientSession } from "../../auth/auth.service";
import { assertDistinctIds } from "../../common/batch-write";
import { assertExportLimit, buildExportFile, readExportRequest } from "../../common/export-file";
import { errorText, importInput, zodMessages, type ImportIssue, type ImportOutcome, type ImportSheet } from "../../common/import-file";
import { buildListWhere, listFieldColumns, readPage, readUseFieldList, type ListFields } from "../../common/list-query";
import { DatabaseService } from "../../database/database.service";
import { mdSupplyCenter } from "../../database/schema";
import { SupplyCenterWriteSchema, type SupplyCenterPatch, type SupplyCenterWrite } from "./supply-centers.schemas";

export const supplyCenterListFields = {
  supplyCenterCode: { type: "text", label: "供应中心编号", column: mdSupplyCenter.supplyCenterCode },
  supplyCenterName: { type: "text", label: "供应中心名称", column: mdSupplyCenter.supplyCenterName },
  supplyCenterDesc: { type: "text", label: "供应中心描述", column: mdSupplyCenter.supplyCenterDesc },
  parentSupplyCenterCode: { type: "text", label: "上级供应中心", column: mdSupplyCenter.parentSupplyCenterCode },
  supplyHierarchyPath: { type: "text", label: "供应层次路径", column: mdSupplyCenter.supplyHierarchyPath },
  effectiveStartDate: { type: "date", label: "生效日期", column: mdSupplyCenter.effectiveStartDate },
  effectiveEndDate: { type: "date", label: "失效日期", column: mdSupplyCenter.effectiveEndDate },
  deleteFlag: { type: "boolean", label: "删除标识", column: mdSupplyCenter.deleteFlag },
  creationDate: { type: "datetime", label: "创建时间", column: mdSupplyCenter.creationDate },
  lastUpdateDate: { type: "datetime", label: "最近修改时间", column: mdSupplyCenter.lastUpdateDate },
} satisfies ListFields;

type CenterDb = Pick<DatabaseService["db"], "select" | "insert" | "update">;
type CenterRow = typeof mdSupplyCenter.$inferSelect;

function text(value: unknown) {
  return value == null ? "" : String(value).trim();
}

function blank(value: unknown) {
  const next = text(value);
  return next || null;
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  if ("code" in error && error.code === "23505") {
    return true;
  }
  return "cause" in error && isUniqueViolation(error.cause);
}

function hierarchyPath(code: string, parentPath: string | null) {
  return parentPath ? `${parentPath}/${code}` : code;
}

@Injectable()
export class SupplyCentersService {
  constructor(private readonly database: DatabaseService) {}

  async list(body: unknown, user: ClientSession) {
    const input = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const fieldNames = readUseFieldList(supplyCenterListFields, input);
    const hideDeleted = input.deleteFlag == null || input.deleteFlag === "";
    const where = and(
      eq(mdSupplyCenter.tenantId, user.tenantId),
      hideDeleted ? eq(mdSupplyCenter.deleteFlag, false) : undefined,
      buildListWhere(supplyCenterListFields, input),
    );
    if (fieldNames) {
      return this.listDistinctFields(fieldNames, input, where);
    }
    const { page, pageSize, offset } = readPage(input);
    const [totalRow] = await this.database.db.select({ total: count() }).from(mdSupplyCenter).where(where);
    const rows = await this.database.db
      .select()
      .from(mdSupplyCenter)
      .where(where)
      .orderBy(mdSupplyCenter.supplyHierarchyPath, mdSupplyCenter.id)
      .limit(pageSize)
      .offset(offset);
    return { list: rows, total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  async countExport(body: unknown, user: ClientSession) {
    const { input, request } = readExportRequest(supplyCenterListFields, body);
    const hideDeleted = input.deleteFlag == null || input.deleteFlag === "";
    const where = and(
      eq(mdSupplyCenter.tenantId, user.tenantId),
      hideDeleted ? eq(mdSupplyCenter.deleteFlag, false) : undefined,
      buildListWhere(supplyCenterListFields, input),
    );
    const [totalRow] = await this.database.db.select({ total: count() }).from(mdSupplyCenter).where(where);
    assertExportLimit(Number(totalRow?.total ?? 0));
    return { request, where };
  }

  async exportFile(body: unknown, user: ClientSession) {
    const { request, where } = await this.countExport(body, user);
    const rows = await this.database.db
      .select()
      .from(mdSupplyCenter)
      .where(where)
      .orderBy(mdSupplyCenter.supplyHierarchyPath, mdSupplyCenter.id);
    return buildExportFile(rows as Record<string, unknown>[], request);
  }

  private async listDistinctFields(
    fieldNames: string[],
    input: Record<string, unknown>,
    where: ReturnType<typeof and>,
  ) {
    const { page, pageSize, offset } = readPage(input, 100);
    const columns = listFieldColumns(supplyCenterListFields, fieldNames);
    const distinct = this.database.db.selectDistinct(columns).from(mdSupplyCenter).where(where).as("supply_center_fields");
    const [totalRow] = await this.database.db.select({ total: count() }).from(distinct);
    const rows = await this.database.db
      .select()
      .from(distinct)
      .orderBy(...fieldNames.map((name) => asc(distinct[name])))
      .limit(pageSize)
      .offset(offset);
    return { list: rows, total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  async get(id: string, user: ClientSession) {
    const row = await this.findActive(this.database.db, id, user.tenantId);
    if (!row) {
      throw new NotFoundException("供应中心不存在");
    }
    return row;
  }

  async create(items: SupplyCenterWrite[], user: ClientSession) {
    const records = items.map((item) => this.normalize(item));
    this.assertBatchCodes(records.map((item) => item.supplyCenterCode));
    return this.database.db.transaction(async (tx) => {
      const existing = await this.activeRows(tx, user.tenantId);
      const byCode = new Map(existing.map((row) => [row.supplyCenterCode, row]));
      const pending = new Map(records.map((item) => [item.supplyCenterCode, item]));
      for (const record of records) {
        this.assertParent(record.supplyCenterCode, record.parentSupplyCenterCode, byCode, pending);
      }
      const ordered = this.orderByParent(records);
      const created: CenterRow[] = [];
      try {
        for (const record of ordered) {
          const parent = record.parentSupplyCenterCode ? byCode.get(record.parentSupplyCenterCode) : undefined;
          const [row] = await tx
            .insert(mdSupplyCenter)
            .values({
              ...record,
              supplyHierarchyPath: hierarchyPath(record.supplyCenterCode, parent?.supplyHierarchyPath ?? null),
              tenantId: user.tenantId,
              createdBy: user.sub,
              lastUpdatedBy: user.sub,
            })
            .returning();
          if (!row) {
            throw new BadRequestException("供应中心写入失败");
          }
          byCode.set(row.supplyCenterCode, row);
          created.push(row);
        }
      } catch (error) {
        this.rethrowWrite(error);
      }
      return { list: created, total: created.length };
    });
  }

  async update(items: Array<SupplyCenterPatch & { id: string }>, user: ClientSession) {
    const ids = items.map((item) => item.id);
    assertDistinctIds(ids);
    return this.database.db.transaction(async (tx) => {
      const currentRows = await tx
        .select()
        .from(mdSupplyCenter)
        .where(and(eq(mdSupplyCenter.tenantId, user.tenantId), eq(mdSupplyCenter.deleteFlag, false), inArray(mdSupplyCenter.id, ids.map(Number))));
      const currentById = new Map(currentRows.map((row) => [String(row.id), row]));
      const active = await this.activeRows(tx, user.tenantId);
      const byCode = new Map(active.map((row) => [row.supplyCenterCode, row]));
      const nextRecords = items.map((item) => {
        const current = currentById.get(item.id);
        if (!current) {
          throw new NotFoundException("供应中心不存在");
        }
        return {
          id: item.id,
          previous: current,
          ...this.normalize({
            supplyCenterCode: item.supplyCenterCode ?? current.supplyCenterCode,
            supplyCenterName: item.supplyCenterName ?? current.supplyCenterName,
            supplyCenterDesc: item.supplyCenterDesc === undefined ? current.supplyCenterDesc : item.supplyCenterDesc,
            parentSupplyCenterCode:
              item.parentSupplyCenterCode === undefined ? current.parentSupplyCenterCode : item.parentSupplyCenterCode,
            effectiveStartDate: item.effectiveStartDate === undefined ? current.effectiveStartDate : item.effectiveStartDate,
            effectiveEndDate: item.effectiveEndDate === undefined ? current.effectiveEndDate : item.effectiveEndDate,
          }),
        };
      });
      this.assertBatchCodes(nextRecords.map((item) => item.supplyCenterCode));
      for (const record of nextRecords) {
        const occupied = [...byCode.values()].find((row) => row.supplyCenterCode === record.supplyCenterCode);
        if (occupied && String(occupied.id) !== record.id) {
          throw new BadRequestException("同一租户下，供应中心编号已存在");
        }
        this.assertParent(record.supplyCenterCode, record.parentSupplyCenterCode, byCode, new Map(), record.id);
      }
      const updated: CenterRow[] = [];
      try {
        for (const record of nextRecords) {
          const parent = record.parentSupplyCenterCode ? byCode.get(record.parentSupplyCenterCode) : undefined;
          if (record.parentSupplyCenterCode && !parent) {
            throw new BadRequestException("上级供应中心不存在");
          }
          const nextPath = hierarchyPath(record.supplyCenterCode, parent?.supplyHierarchyPath ?? null);
          const [row] = await tx
            .update(mdSupplyCenter)
            .set({
              supplyCenterCode: record.supplyCenterCode,
              supplyCenterName: record.supplyCenterName,
              supplyCenterDesc: record.supplyCenterDesc,
              parentSupplyCenterCode: record.parentSupplyCenterCode,
              supplyHierarchyPath: nextPath,
              effectiveStartDate: record.effectiveStartDate,
              effectiveEndDate: record.effectiveEndDate,
              lastUpdatedBy: user.sub,
              lastUpdateDate: new Date(),
            })
            .where(and(eq(mdSupplyCenter.id, Number(record.id)), eq(mdSupplyCenter.tenantId, user.tenantId)))
            .returning();
          if (!row) {
            throw new NotFoundException("供应中心不存在");
          }
          if (record.previous.supplyCenterCode !== record.supplyCenterCode) {
            await tx
              .update(mdSupplyCenter)
              .set({
                parentSupplyCenterCode: record.supplyCenterCode,
                lastUpdatedBy: user.sub,
                lastUpdateDate: new Date(),
              })
              .where(
                and(
                  eq(mdSupplyCenter.tenantId, user.tenantId),
                  eq(mdSupplyCenter.deleteFlag, false),
                  eq(mdSupplyCenter.parentSupplyCenterCode, record.previous.supplyCenterCode),
                ),
              );
          }
          if (record.previous.supplyHierarchyPath && record.previous.supplyHierarchyPath !== nextPath) {
            await tx
              .update(mdSupplyCenter)
              .set({
                supplyHierarchyPath: sql<string>`${nextPath} || substring(${mdSupplyCenter.supplyHierarchyPath} from ${record.previous.supplyHierarchyPath.length + 1})`,
                lastUpdatedBy: user.sub,
                lastUpdateDate: new Date(),
              })
              .where(
                and(
                  eq(mdSupplyCenter.tenantId, user.tenantId),
                  eq(mdSupplyCenter.deleteFlag, false),
                  ne(mdSupplyCenter.id, row.id),
                  sql`${mdSupplyCenter.supplyHierarchyPath} like ${`${record.previous.supplyHierarchyPath}/%`}`,
                ),
              );
          }
          if (record.previous.supplyCenterCode !== record.supplyCenterCode) {
            byCode.delete(record.previous.supplyCenterCode);
          }
          byCode.set(row.supplyCenterCode, row);
          updated.push(row);
        }
      } catch (error) {
        this.rethrowWrite(error);
      }
      return { list: updated, total: updated.length };
    });
  }

  async remove(ids: string[], user: ClientSession) {
    assertDistinctIds(ids);
    return this.database.db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(mdSupplyCenter)
        .where(and(eq(mdSupplyCenter.tenantId, user.tenantId), eq(mdSupplyCenter.deleteFlag, false), inArray(mdSupplyCenter.id, ids.map(Number))));
      if (rows.length !== ids.length) {
        throw new NotFoundException("供应中心不存在");
      }
      const removing = new Set(rows.map((row) => row.supplyCenterCode));
      const children = await tx
        .select({ id: mdSupplyCenter.id, parentSupplyCenterCode: mdSupplyCenter.parentSupplyCenterCode })
        .from(mdSupplyCenter)
        .where(
          and(
            eq(mdSupplyCenter.tenantId, user.tenantId),
            eq(mdSupplyCenter.deleteFlag, false),
            inArray(mdSupplyCenter.parentSupplyCenterCode, [...removing]),
            notInArray(mdSupplyCenter.id, ids.map(Number)),
          ),
        )
        .limit(1);
      if (children[0]) {
        throw new BadRequestException("请先删除下级供应中心");
      }
      const deleted = await tx
        .update(mdSupplyCenter)
        .set({ deleteFlag: true, lastUpdatedBy: user.sub, lastUpdateDate: new Date() })
        .where(and(eq(mdSupplyCenter.tenantId, user.tenantId), inArray(mdSupplyCenter.id, ids.map(Number))))
        .returning({ id: mdSupplyCenter.id });
      const order = new Map(ids.map((id, index) => [id, index]));
      deleted.sort((left, right) => (order.get(String(left.id)) ?? 0) - (order.get(String(right.id)) ?? 0));
      return { list: deleted, total: deleted.length };
    });
  }

  /** 整批导入：先逐行校验并收集全部错误，有错一行都不写；全部通过后在同一事务里按编号新增或更新。 */
  async importRows(sheet: ImportSheet, user: ClientSession): Promise<ImportOutcome> {
    const existing = await this.activeRows(this.database.db, user.tenantId);
    const byCode = new Map(existing.map((row) => [row.supplyCenterCode, row]));
    const issues: ImportIssue[] = [];
    const seen = new Map<string, number>();
    const creates: Array<{ rowNumber: number; record: ReturnType<SupplyCentersService["normalize"]> }> = [];
    const updates: Array<{ rowNumber: number; id: number; previous: CenterRow; record: ReturnType<SupplyCentersService["normalize"]> }> = [];
    for (const row of sheet.rows) {
      const code = (row.values.supplyCenterCode ?? "").trim();
      const current = code ? byCode.get(code) : undefined;
      const parsed = SupplyCenterWriteSchema.safeParse(importInput(supplyCenterListFields, row, current, ["supplyCenterCode"]));
      if (!parsed.success) {
        issues.push({ rowNumber: row.rowNumber, message: zodMessages(parsed.error.issues) });
        continue;
      }
      let record: ReturnType<SupplyCentersService["normalize"]>;
      try {
        record = this.normalize(parsed.data);
      } catch (error) {
        issues.push({ rowNumber: row.rowNumber, message: errorText(error, "数据不合法") });
        continue;
      }
      const first = seen.get(record.supplyCenterCode);
      if (first) {
        issues.push({ rowNumber: row.rowNumber, message: `供应中心编号和第 ${first} 行重复` });
        continue;
      }
      seen.set(record.supplyCenterCode, row.rowNumber);
      if (current) {
        updates.push({ rowNumber: row.rowNumber, id: current.id, previous: current, record });
      } else {
        creates.push({ rowNumber: row.rowNumber, record });
      }
    }
    const next = new Map(byCode);
    for (const item of [...updates, ...creates]) {
      next.set(item.record.supplyCenterCode, { ...next.get(item.record.supplyCenterCode), ...item.record } as CenterRow);
    }
    for (const item of [...updates, ...creates]) {
      try {
        this.assertParent(item.record.supplyCenterCode, item.record.parentSupplyCenterCode, next, new Map(), "id" in item ? String(item.id) : undefined);
      } catch (error) {
        issues.push({ rowNumber: item.rowNumber, message: errorText(error, "上级供应中心不合法") });
      }
    }
    if (issues.length > 0) {
      return { ok: false, issues };
    }
    await this.database.db.transaction(async (tx) => {
      const live = new Map((await this.activeRows(tx, user.tenantId)).map((row) => [row.supplyCenterCode, row]));
      for (const item of this.orderByParent(creates.map((entry) => entry.record))) {
        const parent = item.parentSupplyCenterCode ? live.get(item.parentSupplyCenterCode) : undefined;
        const [row] = await tx
          .insert(mdSupplyCenter)
          .values({
            ...item,
            supplyHierarchyPath: hierarchyPath(item.supplyCenterCode, parent?.supplyHierarchyPath ?? null),
            tenantId: user.tenantId,
            createdBy: user.sub,
            lastUpdatedBy: user.sub,
          })
          .returning();
        if (!row) {
          throw new BadRequestException("供应中心写入失败");
        }
        live.set(row.supplyCenterCode, row);
      }
      for (const item of this.orderByParent(updates.map((entry) => ({ ...entry, ...entry.record })))) {
        const before = live.get(item.record.supplyCenterCode) ?? item.previous;
        const parent = item.record.parentSupplyCenterCode ? live.get(item.record.parentSupplyCenterCode) : undefined;
        if (item.record.parentSupplyCenterCode && !parent) {
          throw new BadRequestException("上级供应中心不存在");
        }
        const nextPath = hierarchyPath(item.record.supplyCenterCode, parent?.supplyHierarchyPath ?? null);
        const [row] = await tx
          .update(mdSupplyCenter)
          .set({ ...item.record, supplyHierarchyPath: nextPath, lastUpdatedBy: user.sub, lastUpdateDate: new Date() })
          .where(and(eq(mdSupplyCenter.id, item.id), eq(mdSupplyCenter.tenantId, user.tenantId)))
          .returning();
        if (!row) {
          throw new NotFoundException("供应中心不存在");
        }
        if (before.supplyHierarchyPath && before.supplyHierarchyPath !== nextPath) {
          await tx
            .update(mdSupplyCenter)
            .set({
              supplyHierarchyPath: sql<string>`${nextPath} || substring(${mdSupplyCenter.supplyHierarchyPath} from ${before.supplyHierarchyPath.length + 1})`,
              lastUpdatedBy: user.sub,
              lastUpdateDate: new Date(),
            })
            .where(
              and(
                eq(mdSupplyCenter.tenantId, user.tenantId),
                eq(mdSupplyCenter.deleteFlag, false),
                ne(mdSupplyCenter.id, row.id),
                sql`${mdSupplyCenter.supplyHierarchyPath} like ${`${before.supplyHierarchyPath}/%`}`,
              ),
            );
        }
        for (const [code, current] of live) {
          if (before.supplyHierarchyPath && current.supplyHierarchyPath?.startsWith(`${before.supplyHierarchyPath}/`)) {
            live.set(code, {
              ...current,
              supplyHierarchyPath: `${nextPath}${current.supplyHierarchyPath.slice(before.supplyHierarchyPath.length)}`,
            });
          }
        }
        live.set(row.supplyCenterCode, row);
      }
    });
    return { ok: true, created: creates.length, updated: updates.length };
  }

  private normalize(input: SupplyCenterWrite) {
    const start = blank(input.effectiveStartDate);
    const end = blank(input.effectiveEndDate);
    if (start && end && start > end) {
      throw new BadRequestException("失效日期不能早于生效日期");
    }
    const code = text(input.supplyCenterCode);
    const parent = blank(input.parentSupplyCenterCode);
    if (parent && parent === code) {
      throw new BadRequestException("上级供应中心不能是自己");
    }
    return {
      supplyCenterCode: code,
      supplyCenterName: text(input.supplyCenterName),
      supplyCenterDesc: blank(input.supplyCenterDesc),
      parentSupplyCenterCode: parent,
      effectiveStartDate: start,
      effectiveEndDate: end,
    };
  }

  private assertBatchCodes(codes: string[]) {
    if (new Set(codes).size !== codes.length) {
      throw new BadRequestException("供应中心编号不能重复");
    }
  }

  private assertParent(
    code: string,
    parentCode: string | null,
    existing: Map<string, { id: number; parentSupplyCenterCode: string | null }>,
    pending: Map<string, { parentSupplyCenterCode: string | null; supplyCenterCode?: string }>,
    selfId?: string,
  ) {
    if (!parentCode) {
      return;
    }
    if (parentCode === code) {
      throw new BadRequestException("上级供应中心不能是自己");
    }
    const seen = new Set<string>([code]);
    let current: string | null = parentCode;
    while (current) {
      if (seen.has(current)) {
        throw new BadRequestException("上级供应中心不能形成循环");
      }
      seen.add(current);
      const next = pending.get(current);
      if (next) {
        current = next.parentSupplyCenterCode;
        continue;
      }
      const row = existing.get(current);
      if (!row || (selfId && String(row.id) === selfId)) {
        throw new BadRequestException("上级供应中心不存在");
      }
      current = row.parentSupplyCenterCode;
    }
  }

  private orderByParent<T extends { supplyCenterCode: string; parentSupplyCenterCode: string | null }>(records: T[]) {
    const pending = new Map(records.map((item) => [item.supplyCenterCode, item]));
    const ordered: T[] = [];
    const placed = new Set<string>();
    while (ordered.length < records.length) {
      const next = records.find((item) => {
        if (placed.has(item.supplyCenterCode)) {
          return false;
        }
        return !item.parentSupplyCenterCode || !pending.has(item.parentSupplyCenterCode) || placed.has(item.parentSupplyCenterCode);
      });
      if (!next) {
        throw new BadRequestException("上级供应中心不能形成循环");
      }
      placed.add(next.supplyCenterCode);
      ordered.push(next);
    }
    return ordered;
  }

  private async activeRows(db: CenterDb, tenantId: string) {
    return db
      .select()
      .from(mdSupplyCenter)
      .where(and(eq(mdSupplyCenter.tenantId, tenantId), eq(mdSupplyCenter.deleteFlag, false)));
  }

  private async findActive(db: CenterDb, id: string, tenantId: string) {
    const [found] = await db
      .select()
      .from(mdSupplyCenter)
      .where(and(eq(mdSupplyCenter.id, Number(id)), eq(mdSupplyCenter.tenantId, tenantId), eq(mdSupplyCenter.deleteFlag, false)))
      .limit(1);
    return found ?? null;
  }

  private rethrowWrite(error: unknown): never {
    if (error instanceof BadRequestException || error instanceof NotFoundException) {
      throw error;
    }
    if (isUniqueViolation(error)) {
      throw new BadRequestException("同一租户下，供应中心编号已存在");
    }
    throw error;
  }
}
