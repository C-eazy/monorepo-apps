import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, count, eq, inArray, notInArray } from "drizzle-orm";
import type { ClientSession } from "../../auth/auth.service";
import { assertDistinctIds } from "../../common/batch-write";
import { assertExportLimit, buildExportFile, readExportRequest } from "../../common/export-file";
import { errorText, importInput, zodMessages, type ImportIssue, type ImportOutcome, type ImportSheet } from "../../common/import-file";
import { buildListWhere, listFieldColumns, readPage, readUseFieldList, type ListFields } from "../../common/list-query";
import { DatabaseService } from "../../database/database.service";
import { mdMaterial, mdSupplyCenter, mdSupplyUnit } from "../../database/schema";
import { SUPPLY_UNIT_TYPES, SupplyUnitWriteSchema, type SupplyUnitPatch, type SupplyUnitWrite } from "./supply-units.schemas";

export const supplyUnitListFields = {
  supplyUnitCode: { type: "text", label: "计划工厂", column: mdSupplyUnit.supplyUnitCode },
  supplyUnitName: { type: "text", label: "计划工厂名称", column: mdSupplyUnit.supplyUnitName },
  supplyUnitAbbName: { type: "text", label: "计划工厂简称", column: mdSupplyUnit.supplyUnitAbbName },
  supplyUnitType: { type: "enum", label: "计划工厂类型", values: SUPPLY_UNIT_TYPES, column: mdSupplyUnit.supplyUnitType },
  productionCalendar: { type: "text", label: "生产日历号", column: mdSupplyUnit.productionCalendar },
  effectiveStartDate: { type: "date", label: "生效日期", column: mdSupplyUnit.effectiveStartDate },
  effectiveEndDate: { type: "date", label: "失效日期", column: mdSupplyUnit.effectiveEndDate },
  refUnitCode: { type: "text", label: "参考计划工厂", column: mdSupplyUnit.refUnitCode },
  supplyCenter: { type: "text", label: "供应中心", column: mdSupplyUnit.supplyCenter },
  demandArea: { type: "text", label: "需求区域", column: mdSupplyUnit.demandArea },
  erpCompanyCode: { type: "text", label: "ERP公司代码", column: mdSupplyUnit.erpCompanyCode },
  erpPlantCode: { type: "text", label: "ERP工厂代码", column: mdSupplyUnit.erpPlantCode },
  erpLocationCode: { type: "text", label: "ERP地点代码", column: mdSupplyUnit.erpLocationCode },
  masterDataFlag: { type: "boolean", label: "主数据单元标识", column: mdSupplyUnit.masterDataFlag },
  phaseOutFlag: { type: "boolean", label: "逐步中止标识", column: mdSupplyUnit.phaseOutFlag },
  supplierCode: { type: "text", label: "供应商编码", column: mdSupplyUnit.supplierCode },
  supplierName: { type: "text", label: "供应商名称", column: mdSupplyUnit.supplierName },
  supplierAddress: { type: "text", label: "供应商地址", column: mdSupplyUnit.supplierAddress },
  deleteFlag: { type: "boolean", label: "删除标识", column: mdSupplyUnit.deleteFlag },
  creationDate: { type: "datetime", label: "创建时间", column: mdSupplyUnit.creationDate },
  lastUpdateDate: { type: "datetime", label: "最近修改时间", column: mdSupplyUnit.lastUpdateDate },
} satisfies ListFields;

type UnitDb = Pick<DatabaseService["db"], "select" | "insert" | "update">;
type UnitRow = typeof mdSupplyUnit.$inferSelect;
type UnitRecord = ReturnType<SupplyUnitsService["normalize"]>;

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

@Injectable()
export class SupplyUnitsService {
  constructor(private readonly database: DatabaseService) {}

  async list(body: unknown, user: ClientSession) {
    const input = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const fieldNames = readUseFieldList(supplyUnitListFields, input);
    const hideDeleted = input.deleteFlag == null || input.deleteFlag === "";
    const where = and(
      eq(mdSupplyUnit.tenantId, user.tenantId),
      hideDeleted ? eq(mdSupplyUnit.deleteFlag, false) : undefined,
      buildListWhere(supplyUnitListFields, input),
    );
    if (fieldNames) {
      return this.listDistinctFields(fieldNames, input, where);
    }
    const { page, pageSize, offset } = readPage(input);
    const [totalRow] = await this.database.db.select({ total: count() }).from(mdSupplyUnit).where(where);
    const rows = await this.database.db
      .select()
      .from(mdSupplyUnit)
      .where(where)
      .orderBy(mdSupplyUnit.supplyUnitCode, mdSupplyUnit.id)
      .limit(pageSize)
      .offset(offset);
    return { list: rows, total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  async countExport(body: unknown, user: ClientSession) {
    const { input, request } = readExportRequest(supplyUnitListFields, body);
    const hideDeleted = input.deleteFlag == null || input.deleteFlag === "";
    const where = and(
      eq(mdSupplyUnit.tenantId, user.tenantId),
      hideDeleted ? eq(mdSupplyUnit.deleteFlag, false) : undefined,
      buildListWhere(supplyUnitListFields, input),
    );
    const [totalRow] = await this.database.db.select({ total: count() }).from(mdSupplyUnit).where(where);
    assertExportLimit(Number(totalRow?.total ?? 0));
    return { request, where };
  }

  async exportFile(body: unknown, user: ClientSession) {
    const { request, where } = await this.countExport(body, user);
    const rows = await this.database.db
      .select()
      .from(mdSupplyUnit)
      .where(where)
      .orderBy(mdSupplyUnit.supplyUnitCode, mdSupplyUnit.id);
    return buildExportFile(rows as Record<string, unknown>[], request);
  }

  private async listDistinctFields(fieldNames: string[], input: Record<string, unknown>, where: ReturnType<typeof and>) {
    const { page, pageSize, offset } = readPage(input, 100);
    const columns = listFieldColumns(supplyUnitListFields, fieldNames);
    const distinct = this.database.db.selectDistinct(columns).from(mdSupplyUnit).where(where).as("supply_unit_fields");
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
      throw new NotFoundException("计划工厂不存在");
    }
    return row;
  }

  async create(items: SupplyUnitWrite[], user: ClientSession) {
    const records = items.map((item) => this.normalize(item));
    this.assertBatchCodes(records.map((item) => item.supplyUnitCode));
    this.assertBatchMaster(records);
    return this.database.db.transaction(async (tx) => {
      const existing = await this.activeRows(tx, user.tenantId);
      const byCode = new Map(existing.map((row) => [row.supplyUnitCode, row]));
      const pending = new Set(records.map((item) => item.supplyUnitCode));
      for (const record of records) {
        await this.assertRefs(tx, record, user.tenantId, byCode, pending);
      }
      if (records.some((item) => item.masterDataFlag) && existing.some((row) => row.masterDataFlag)) {
        throw new BadRequestException("同一租户只能有一个主数据单元");
      }
      try {
        const created = await tx
          .insert(mdSupplyUnit)
          .values(
            records.map((record) => ({
              ...record,
              tenantId: user.tenantId,
              createdBy: user.sub,
              lastUpdatedBy: user.sub,
            })),
          )
          .returning();
        return { list: created, total: created.length };
      } catch (error) {
        this.rethrowWrite(error);
      }
    });
  }

  async update(items: Array<SupplyUnitPatch & { id: string }>, user: ClientSession) {
    const ids = items.map((item) => item.id);
    assertDistinctIds(ids);
    return this.database.db.transaction(async (tx) => {
      const currentRows = await tx
        .select()
        .from(mdSupplyUnit)
        .where(and(eq(mdSupplyUnit.tenantId, user.tenantId), eq(mdSupplyUnit.deleteFlag, false), inArray(mdSupplyUnit.id, ids.map(Number))));
      const currentById = new Map(currentRows.map((row) => [String(row.id), row]));
      const nextRecords = items.map((item) => {
        const current = currentById.get(item.id);
        if (!current) {
          throw new NotFoundException("计划工厂不存在");
        }
        return {
          id: item.id,
          previous: current,
          ...this.normalize({
            supplyUnitCode: item.supplyUnitCode ?? current.supplyUnitCode,
            supplyUnitName: item.supplyUnitName ?? current.supplyUnitName,
            supplyUnitAbbName: item.supplyUnitAbbName === undefined ? current.supplyUnitAbbName : item.supplyUnitAbbName,
            supplyUnitType: item.supplyUnitType === undefined ? current.supplyUnitType : item.supplyUnitType,
            productionCalendar: item.productionCalendar === undefined ? current.productionCalendar : item.productionCalendar,
            effectiveStartDate: item.effectiveStartDate ?? current.effectiveStartDate,
            effectiveEndDate: item.effectiveEndDate === undefined ? current.effectiveEndDate : item.effectiveEndDate,
            refUnitCode: item.refUnitCode === undefined ? current.refUnitCode : item.refUnitCode,
            supplyCenter: item.supplyCenter === undefined ? current.supplyCenter : item.supplyCenter,
            demandArea: item.demandArea === undefined ? current.demandArea : item.demandArea,
            erpCompanyCode: item.erpCompanyCode === undefined ? current.erpCompanyCode : item.erpCompanyCode,
            erpPlantCode: item.erpPlantCode === undefined ? current.erpPlantCode : item.erpPlantCode,
            erpLocationCode: item.erpLocationCode === undefined ? current.erpLocationCode : item.erpLocationCode,
            masterDataFlag: item.masterDataFlag ?? current.masterDataFlag,
            phaseOutFlag: item.phaseOutFlag === undefined ? current.phaseOutFlag : item.phaseOutFlag,
            supplierCode: item.supplierCode === undefined ? current.supplierCode : item.supplierCode,
            supplierName: item.supplierName === undefined ? current.supplierName : item.supplierName,
            supplierAddress: item.supplierAddress === undefined ? current.supplierAddress : item.supplierAddress,
          }),
        };
      });
      this.assertBatchCodes(nextRecords.map((item) => item.supplyUnitCode));
      this.assertBatchMaster(nextRecords);
      const active = await this.activeRows(tx, user.tenantId);
      const byCode = new Map(active.map((row) => [row.supplyUnitCode, row]));
      const pending = new Set(nextRecords.map((item) => item.supplyUnitCode));
      for (const record of nextRecords) {
        const occupied = [...byCode.values()].find((row) => row.supplyUnitCode === record.supplyUnitCode);
        if (occupied && String(occupied.id) !== record.id) {
          throw new BadRequestException("同一租户下，计划工厂编号已存在");
        }
        await this.assertRefs(tx, record, user.tenantId, byCode, pending, record.id);
      }
      const master = nextRecords.find((item) => item.masterDataFlag);
      if (master) {
        const occupied = active.find((row) => row.masterDataFlag && String(row.id) !== master.id);
        if (occupied && !ids.includes(String(occupied.id))) {
          throw new BadRequestException("同一租户只能有一个主数据单元");
        }
        if (occupied && nextRecords.some((item) => item.id === String(occupied.id) && item.masterDataFlag)) {
          throw new BadRequestException("同一租户只能有一个主数据单元");
        }
      }
      const updated: UnitRow[] = [];
      try {
        for (const record of nextRecords) {
          const { id, previous, ...values } = record;
          const [row] = await tx
            .update(mdSupplyUnit)
            .set({
              ...values,
              lastUpdatedBy: user.sub,
              lastUpdateDate: new Date(),
            })
            .where(and(eq(mdSupplyUnit.id, Number(id)), eq(mdSupplyUnit.tenantId, user.tenantId)))
            .returning();
          if (!row) {
            throw new NotFoundException("计划工厂不存在");
          }
          if (previous.supplyUnitCode !== record.supplyUnitCode) {
            await tx
              .update(mdSupplyUnit)
              .set({
                refUnitCode: record.supplyUnitCode,
                lastUpdatedBy: user.sub,
                lastUpdateDate: new Date(),
              })
              .where(
                and(
                  eq(mdSupplyUnit.tenantId, user.tenantId),
                  eq(mdSupplyUnit.deleteFlag, false),
                  eq(mdSupplyUnit.refUnitCode, previous.supplyUnitCode),
                ),
              );
            await tx
              .update(mdMaterial)
              .set({
                supplyUnitCode: record.supplyUnitCode,
                lastUpdatedBy: user.sub,
                lastUpdateDate: new Date(),
              })
              .where(and(eq(mdMaterial.tenantId, user.tenantId), eq(mdMaterial.supplyUnitCode, previous.supplyUnitCode)));
          }
          if (previous.supplyUnitCode !== record.supplyUnitCode) {
            byCode.delete(previous.supplyUnitCode);
          }
          byCode.set(row.supplyUnitCode, row);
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
        .from(mdSupplyUnit)
        .where(and(eq(mdSupplyUnit.tenantId, user.tenantId), eq(mdSupplyUnit.deleteFlag, false), inArray(mdSupplyUnit.id, ids.map(Number))));
      if (rows.length !== ids.length) {
        throw new NotFoundException("计划工厂不存在");
      }
      const removing = rows.map((row) => row.supplyUnitCode);
      const referenced = await tx
        .select({ id: mdSupplyUnit.id })
        .from(mdSupplyUnit)
        .where(
          and(
            eq(mdSupplyUnit.tenantId, user.tenantId),
            eq(mdSupplyUnit.deleteFlag, false),
            inArray(mdSupplyUnit.refUnitCode, removing),
            notInArray(mdSupplyUnit.id, ids.map(Number)),
          ),
        )
        .limit(1);
      if (referenced[0]) {
        throw new BadRequestException("请先解除其他计划工厂的参考关系");
      }
      const materials = await tx
        .select({ id: mdMaterial.id })
        .from(mdMaterial)
        .where(and(eq(mdMaterial.tenantId, user.tenantId), inArray(mdMaterial.supplyUnitCode, removing)))
        .limit(1);
      if (materials[0]) {
        throw new BadRequestException("计划工厂仍被物料使用，不能删除");
      }
      const deleted = await tx
        .update(mdSupplyUnit)
        .set({ deleteFlag: true, lastUpdatedBy: user.sub, lastUpdateDate: new Date() })
        .where(and(eq(mdSupplyUnit.tenantId, user.tenantId), inArray(mdSupplyUnit.id, ids.map(Number))))
        .returning({ id: mdSupplyUnit.id });
      const order = new Map(ids.map((id, index) => [id, index]));
      deleted.sort((left, right) => (order.get(String(left.id)) ?? 0) - (order.get(String(right.id)) ?? 0));
      return { list: deleted, total: deleted.length };
    });
  }

  /** 整批导入：先逐行校验并收集全部错误，有错一行都不写；全部通过后在同一事务里按编号新增或更新。 */
  async importRows(sheet: ImportSheet, user: ClientSession): Promise<ImportOutcome> {
    const existing = await this.activeRows(this.database.db, user.tenantId);
    const byCode = new Map(existing.map((row) => [row.supplyUnitCode, row]));
    const issues: ImportIssue[] = [];
    const seen = new Map<string, number>();
    const creates: Array<{ rowNumber: number; record: ReturnType<SupplyUnitsService["normalize"]> }> = [];
    const updates: Array<{ rowNumber: number; id: number; record: ReturnType<SupplyUnitsService["normalize"]> }> = [];
    for (const row of sheet.rows) {
      const code = (row.values.supplyUnitCode ?? "").trim();
      const current = code ? byCode.get(code) : undefined;
      const parsed = SupplyUnitWriteSchema.safeParse(importInput(supplyUnitListFields, row, current, ["supplyUnitCode"]));
      if (!parsed.success) {
        issues.push({ rowNumber: row.rowNumber, message: zodMessages(parsed.error.issues) });
        continue;
      }
      let record: ReturnType<SupplyUnitsService["normalize"]>;
      try {
        record = this.normalize(parsed.data);
      } catch (error) {
        issues.push({ rowNumber: row.rowNumber, message: errorText(error, "数据不合法") });
        continue;
      }
      const first = seen.get(record.supplyUnitCode);
      if (first) {
        issues.push({ rowNumber: row.rowNumber, message: `计划工厂编号和第 ${first} 行重复` });
        continue;
      }
      seen.set(record.supplyUnitCode, row.rowNumber);
      if (current) {
        updates.push({ rowNumber: row.rowNumber, id: current.id, record });
      } else {
        creates.push({ rowNumber: row.rowNumber, record });
      }
    }
    const live = new Map(byCode);
    for (const item of [...updates, ...creates]) {
      live.set(item.record.supplyUnitCode, { ...(live.get(item.record.supplyUnitCode) ?? {}), ...item.record } as UnitRow);
    }
    const pending = new Set(live.keys());
    for (const item of [...updates, ...creates]) {
      try {
        await this.assertRefs(this.database.db, item.record as UnitRecord, user.tenantId, live, pending, "id" in item ? String(item.id) : undefined);
      } catch (error) {
        issues.push({ rowNumber: item.rowNumber, message: errorText(error, "关联数据不合法") });
      }
    }
    const masters = [...live.values()].filter((row) => row.masterDataFlag);
    if (masters.length > 1) {
      const masterCodes = new Set(masters.map((row) => row.supplyUnitCode));
      for (const item of [...updates, ...creates]) {
        if (item.record.masterDataFlag && masterCodes.has(item.record.supplyUnitCode)) {
          issues.push({ rowNumber: item.rowNumber, message: "同一租户只能有一个主数据单元" });
        }
      }
    }
    if (issues.length > 0) {
      return { ok: false, issues };
    }
    await this.database.db.transaction(async (tx) => {
      for (const item of updates) {
        await tx
          .update(mdSupplyUnit)
          .set({ ...item.record, lastUpdatedBy: user.sub, lastUpdateDate: new Date() })
          .where(and(eq(mdSupplyUnit.id, item.id), eq(mdSupplyUnit.tenantId, user.tenantId)));
      }
      for (let start = 0; start < creates.length; start += 500) {
        await tx.insert(mdSupplyUnit).values(
          creates.slice(start, start + 500).map((item) => ({
            ...item.record,
            tenantId: user.tenantId,
            createdBy: user.sub,
            lastUpdatedBy: user.sub,
          })),
        );
      }
    });
    return { ok: true, created: creates.length, updated: updates.length };
  }

  private normalize(input: {
    supplyUnitCode: string;
    supplyUnitName: string;
    supplyUnitAbbName?: string | null;
    supplyUnitType?: string | null;
    productionCalendar?: string | null;
    effectiveStartDate: string;
    effectiveEndDate?: string | null;
    refUnitCode?: string | null;
    supplyCenter?: string | null;
    demandArea?: string | null;
    erpCompanyCode?: string | null;
    erpPlantCode?: string | null;
    erpLocationCode?: string | null;
    masterDataFlag?: boolean;
    phaseOutFlag?: boolean | null;
    supplierCode?: string | null;
    supplierName?: string | null;
    supplierAddress?: string | null;
  }) {
    const start = text(input.effectiveStartDate);
    const end = blank(input.effectiveEndDate);
    if (end && start > end) {
      throw new BadRequestException("失效日期不能早于生效日期");
    }
    const code = text(input.supplyUnitCode);
    const ref = blank(input.refUnitCode);
    if (ref && ref === code) {
      throw new BadRequestException("参考计划工厂不能是自己");
    }
    const type = blank(input.supplyUnitType);
    if (type && !SUPPLY_UNIT_TYPES.includes(type as (typeof SUPPLY_UNIT_TYPES)[number])) {
      throw new BadRequestException("计划工厂类型只能是 FGWH、RMCWH、FGP 或 SPP");
    }
    return {
      supplyUnitCode: code,
      supplyUnitName: text(input.supplyUnitName),
      supplyUnitAbbName: blank(input.supplyUnitAbbName),
      supplyUnitType: type,
      productionCalendar: blank(input.productionCalendar),
      effectiveStartDate: start,
      effectiveEndDate: end,
      refUnitCode: ref,
      supplyCenter: blank(input.supplyCenter),
      demandArea: blank(input.demandArea),
      erpCompanyCode: blank(input.erpCompanyCode),
      erpPlantCode: blank(input.erpPlantCode),
      erpLocationCode: blank(input.erpLocationCode),
      masterDataFlag: input.masterDataFlag ?? false,
      phaseOutFlag: input.phaseOutFlag ?? null,
      supplierCode: blank(input.supplierCode),
      supplierName: blank(input.supplierName),
      supplierAddress: blank(input.supplierAddress),
    };
  }

  private assertBatchCodes(codes: string[]) {
    if (new Set(codes).size !== codes.length) {
      throw new BadRequestException("计划工厂编号不能重复");
    }
  }

  private assertBatchMaster(records: Array<{ masterDataFlag: boolean }>) {
    if (records.filter((item) => item.masterDataFlag).length > 1) {
      throw new BadRequestException("同一租户只能有一个主数据单元");
    }
  }

  private async assertRefs(
    db: UnitDb,
    record: UnitRecord,
    tenantId: string,
    existing: Map<string, UnitRow>,
    pending: Set<string>,
    selfId?: string,
  ) {
    if (record.refUnitCode) {
      const found = existing.get(record.refUnitCode);
      if ((!found || (selfId && String(found.id) === selfId)) && !pending.has(record.refUnitCode)) {
        throw new BadRequestException("参考计划工厂不存在");
      }
    }
    if (record.supplyCenter) {
      const [center] = await db
        .select({ id: mdSupplyCenter.id })
        .from(mdSupplyCenter)
        .where(
          and(
            eq(mdSupplyCenter.tenantId, tenantId),
            eq(mdSupplyCenter.deleteFlag, false),
            eq(mdSupplyCenter.supplyCenterCode, record.supplyCenter),
          ),
        )
        .limit(1);
      if (!center) {
        throw new BadRequestException("供应中心不存在");
      }
    }
  }

  private async activeRows(db: UnitDb, tenantId: string) {
    return db
      .select()
      .from(mdSupplyUnit)
      .where(and(eq(mdSupplyUnit.tenantId, tenantId), eq(mdSupplyUnit.deleteFlag, false)));
  }

  private async findActive(db: UnitDb, id: string, tenantId: string) {
    const [found] = await db
      .select()
      .from(mdSupplyUnit)
      .where(and(eq(mdSupplyUnit.id, Number(id)), eq(mdSupplyUnit.tenantId, tenantId), eq(mdSupplyUnit.deleteFlag, false)))
      .limit(1);
    return found ?? null;
  }

  private rethrowWrite(error: unknown): never {
    if (error instanceof BadRequestException || error instanceof NotFoundException) {
      throw error;
    }
    if (isUniqueViolation(error)) {
      throw new BadRequestException("同一租户下，计划工厂编号已存在，或主数据单元已被占用");
    }
    throw error;
  }
}
