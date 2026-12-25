import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, count, eq, inArray, isNull, ne, notInArray, or } from "drizzle-orm";
import type { ClientSession } from "../../auth/auth.service";
import { assertDistinctIds } from "../../common/batch-write";
import { assertExportLimit, buildExportFile, readExportRequest } from "../../common/export-file";
import { errorText, importInput, zodMessages, type ImportIssue, type ImportOutcome, type ImportSheet } from "../../common/import-file";
import { buildListWhere, listFieldColumns, readPage, readUseFieldList, type ListFields } from "../../common/list-query";
import { DatabaseService } from "../../database/database.service";
import { mdMaterial } from "../../database/schema";
import { MaterialWriteSchema, type DuplicateMaterial, type MaterialPatch, type MaterialWrite } from "./materials.schemas";

export const materialListFields = {
  material: { type: "text", label: "物料编码", column: mdMaterial.material },
  materialDesc: { type: "text", label: "物料描述", column: mdMaterial.materialDesc },
  materialDescEn: { type: "text", label: "物料英文描述", column: mdMaterial.materialDescEn },
  supplyUnitCode: { type: "text", label: "计划单元", column: mdMaterial.supplyUnitCode },
  materialType: { type: "enum", label: "物料类型", values: ["raw", "semi", "aux"], column: mdMaterial.materialType },
  planningMethod: { type: "enum", label: "计划方法", values: ["mrp", "reorder"], column: mdMaterial.planningMethod },
  buyerId: { type: "text", label: "采购员编号", column: mdMaterial.buyerId },
  plannerCode: { type: "text", label: "计划员代码", column: mdMaterial.plannerCode },
  mpsPlannerCode: { type: "text", label: "主计划计划员", column: mdMaterial.mpsPlannerCode },
  sourcingCode: { type: "enum", label: "来源模式", values: ["1", "2", "3"], column: mdMaterial.sourcingCode },
  status: { type: "enum", label: "状态", values: ["正常", "停产"], column: mdMaterial.status },
  materialGroupCode: { type: "text", label: "物料分组号", column: mdMaterial.materialGroupCode },
  materialCategoryLv1: { type: "text", label: "物料大类", column: mdMaterial.materialCategoryLv1 },
  materialCategoryLv2: { type: "text", label: "物料中类", column: mdMaterial.materialCategoryLv2 },
  materialCategoryLv3: { type: "text", label: "物料小类", column: mdMaterial.materialCategoryLv3 },
  materialCategoryLv4: { type: "text", label: "物料细类", column: mdMaterial.materialCategoryLv4 },
  productType: { type: "text", label: "产品类型", column: mdMaterial.productType },
  baseUnitOfMeasure: { type: "text", label: "基本计量单位", column: mdMaterial.baseUnitOfMeasure },
  attributeCode: { type: "text", label: "属性码", column: mdMaterial.attributeCode },
  criticalFlag: { type: "boolean", label: "关键物料标识", column: mdMaterial.criticalFlag },
  abcClass: { type: "text", label: "ABC分类", column: mdMaterial.abcClass },
  plantMaterialStatus: { type: "text", label: "工厂级物料状态", column: mdMaterial.plantMaterialStatus },
  creationDate: { type: "datetime", label: "创建时间", column: mdMaterial.creationDate },
  lastUpdateDate: { type: "datetime", label: "最近修改时间", column: mdMaterial.lastUpdateDate },
} satisfies ListFields;

type MaterialDb = Pick<DatabaseService["db"], "select" | "insert" | "update" | "delete">;
type MaterialRecord = ReturnType<MaterialsService["normalize"]>;

function text(value: unknown) {
  return value == null ? "" : String(value).trim();
}

function uniqueKey(material: string, supplyUnit: string) {
  return `${material}\0${supplyUnit}`;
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
export class MaterialsService {
  constructor(private readonly database: DatabaseService) {}

  async list(body: unknown, user: ClientSession) {
    const input = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const fieldNames = readUseFieldList(materialListFields, input);
    const where = and(eq(mdMaterial.tenantId, user.tenantId), buildListWhere(materialListFields, input));
    if (fieldNames) {
      return this.listDistinctFields(fieldNames, input, where);
    }
    const { page, pageSize, offset } = readPage(input);
    const [totalRow] = await this.database.db.select({ total: count() }).from(mdMaterial).where(where);
    const rows = await this.database.db
      .select()
      .from(mdMaterial)
      .where(where)
      .orderBy(mdMaterial.id)
      .limit(pageSize)
      .offset(offset);
    return { list: rows, total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  async countExport(body: unknown, user: ClientSession) {
    const { input, request } = readExportRequest(materialListFields, body);
    const where = and(eq(mdMaterial.tenantId, user.tenantId), buildListWhere(materialListFields, input));
    const [totalRow] = await this.database.db.select({ total: count() }).from(mdMaterial).where(where);
    assertExportLimit(Number(totalRow?.total ?? 0));
    return { request, where };
  }

  async exportFile(body: unknown, user: ClientSession) {
    const { request, where } = await this.countExport(body, user);
    const rows = await this.database.db.select().from(mdMaterial).where(where).orderBy(mdMaterial.id);
    return buildExportFile(rows as Record<string, unknown>[], request);
  }

  /** 搜索栏下拉只要部分字段时，按这些字段去重后再分页。 */
  private async listDistinctFields(
    fieldNames: string[],
    input: Record<string, unknown>,
    where: ReturnType<typeof and>,
  ) {
    const { page, pageSize, offset } = readPage(input, 100);
    const columns = listFieldColumns(materialListFields, fieldNames);
    const distinct = this.database.db.selectDistinct(columns).from(mdMaterial).where(where).as("material_fields");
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
    const row = await this.findRow(this.database.db, id, user);
    if (!row) {
      throw new NotFoundException("物料不存在");
    }
    return row;
  }

  async create(items: MaterialWrite[], user: ClientSession) {
    const records = items.map((item) => this.normalize(item));
    this.assertBatchUnique(records);
    return this.database.db.transaction(async (tx) => {
      for (const record of records) {
        await this.assertUnique(tx, record.material, record.supplyUnitCode, user.tenantId);
      }
      try {
        const created = await tx
          .insert(mdMaterial)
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

  async update(items: Array<MaterialPatch & { id: string }>, user: ClientSession) {
    const ids = items.map((item) => item.id);
    assertDistinctIds(ids);
    return this.database.db.transaction(async (tx) => {
      const currentRows = await tx
        .select()
        .from(mdMaterial)
        .where(and(eq(mdMaterial.tenantId, user.tenantId), inArray(mdMaterial.id, ids.map(Number))));
      const currentById = new Map(currentRows.map((row) => [String(row.id), row]));
      const records = items.map((item) => {
        const current = currentById.get(item.id);
        if (!current) {
          throw new NotFoundException("物料不存在");
        }
        return {
          id: item.id,
          ...this.normalize({
            material: item.material ?? current.material,
            materialDesc: item.materialDesc ?? current.materialDesc,
            materialDescEn: item.materialDescEn === undefined ? current.materialDescEn : item.materialDescEn,
            supplyUnitCode: item.supplyUnitCode ?? current.supplyUnitCode,
            materialType: (item.materialType ?? current.materialType) as MaterialWrite["materialType"],
            planningMethod: (item.planningMethod ?? current.planningMethod) as MaterialWrite["planningMethod"],
            buyerId: item.buyerId === undefined ? current.buyerId : item.buyerId,
            plannerCode: item.plannerCode === undefined ? current.plannerCode : item.plannerCode,
            mpsPlannerCode: item.mpsPlannerCode === undefined ? current.mpsPlannerCode : item.mpsPlannerCode,
            sourcingCode: (item.sourcingCode ?? current.sourcingCode) as MaterialWrite["sourcingCode"],
            status: (item.status ?? current.status) as MaterialWrite["status"],
            materialGroupCode: item.materialGroupCode === undefined ? current.materialGroupCode : item.materialGroupCode,
            materialCategoryLv1: item.materialCategoryLv1 === undefined ? current.materialCategoryLv1 : item.materialCategoryLv1,
            materialCategoryLv2: item.materialCategoryLv2 === undefined ? current.materialCategoryLv2 : item.materialCategoryLv2,
            materialCategoryLv3: item.materialCategoryLv3 === undefined ? current.materialCategoryLv3 : item.materialCategoryLv3,
            materialCategoryLv4: item.materialCategoryLv4 === undefined ? current.materialCategoryLv4 : item.materialCategoryLv4,
            productType: item.productType === undefined ? current.productType : item.productType,
            baseUnitOfMeasure: item.baseUnitOfMeasure === undefined ? current.baseUnitOfMeasure : item.baseUnitOfMeasure,
            attributeCode: item.attributeCode === undefined ? current.attributeCode : item.attributeCode,
            criticalFlag: item.criticalFlag ?? current.criticalFlag,
            abcClass: item.abcClass === undefined ? current.abcClass : item.abcClass,
            plantMaterialStatus: item.plantMaterialStatus === undefined ? current.plantMaterialStatus : item.plantMaterialStatus,
          }),
        };
      });
      this.assertBatchUnique(records);
      for (const record of records) {
        await this.assertUnique(tx, record.material, record.supplyUnitCode, user.tenantId, ids);
      }
      const updated = [];
      try {
        for (const record of records) {
          const { id, ...values } = record;
          const [row] = await tx
            .update(mdMaterial)
            .set({
              ...values,
              lastUpdatedBy: user.sub,
              lastUpdateDate: new Date(),
            })
            .where(and(eq(mdMaterial.id, Number(id)), eq(mdMaterial.tenantId, user.tenantId)))
            .returning();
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
      const deleted = await tx
        .delete(mdMaterial)
        .where(and(eq(mdMaterial.tenantId, user.tenantId), inArray(mdMaterial.id, ids.map(Number))))
        .returning({ id: mdMaterial.id });
      if (deleted.length !== ids.length) {
        throw new NotFoundException("物料不存在");
      }
      const order = new Map(ids.map((id, index) => [id, index]));
      deleted.sort((left, right) => (order.get(String(left.id)) ?? 0) - (order.get(String(right.id)) ?? 0));
      return { list: deleted, total: deleted.length };
    });
  }

  async overview(user: ClientSession) {
    const totals = await this.database.db
      .select({ materialType: mdMaterial.materialType, count: count() })
      .from(mdMaterial)
      .where(eq(mdMaterial.tenantId, user.tenantId))
      .groupBy(mdMaterial.materialType)
      .orderBy(mdMaterial.materialType);
    const [missingBuyer] = await this.database.db
      .select({ count: count() })
      .from(mdMaterial)
      .where(
        and(
          eq(mdMaterial.tenantId, user.tenantId),
          eq(mdMaterial.planningMethod, "reorder"),
          or(isNull(mdMaterial.buyerId), eq(mdMaterial.buyerId, "")),
        ),
      );
    return {
      total: totals.reduce((sum, row) => sum + Number(row.count), 0),
      byType: totals.map((row) => ({ materialType: row.materialType, count: Number(row.count) })),
      reorderMissingBuyer: Number(missingBuyer?.count ?? 0),
    };
  }

  async duplicate(id: string, input: DuplicateMaterial, user: ClientSession) {
    const current = await this.get(id, user);
    const created = await this.create(
      [
        {
          material: input.material,
          materialDesc: input.materialDesc ?? `${current.materialDesc} 副本`,
          materialDescEn: current.materialDescEn,
          supplyUnitCode: current.supplyUnitCode,
          materialType: current.materialType as MaterialWrite["materialType"],
          planningMethod: current.planningMethod as MaterialWrite["planningMethod"],
          buyerId: current.buyerId,
          plannerCode: current.plannerCode,
          mpsPlannerCode: current.mpsPlannerCode,
          sourcingCode: current.sourcingCode as MaterialWrite["sourcingCode"],
          status: current.status as MaterialWrite["status"],
          materialGroupCode: current.materialGroupCode,
          materialCategoryLv1: current.materialCategoryLv1,
          materialCategoryLv2: current.materialCategoryLv2,
          materialCategoryLv3: current.materialCategoryLv3,
          materialCategoryLv4: current.materialCategoryLv4,
          productType: current.productType,
          baseUnitOfMeasure: current.baseUnitOfMeasure,
          attributeCode: current.attributeCode,
          criticalFlag: current.criticalFlag,
          abcClass: current.abcClass,
          plantMaterialStatus: current.plantMaterialStatus,
        },
      ],
      user,
    );
    return created.list[0];
  }

  /** 整批导入：先逐行校验并收集全部错误，有错一行都不写；全部通过后在同一事务里按物料编码加计划单元新增或更新。 */
  async importRows(sheet: ImportSheet, user: ClientSession): Promise<ImportOutcome> {
    const existing = await this.database.db.select().from(mdMaterial).where(eq(mdMaterial.tenantId, user.tenantId));
    const byKey = new Map(existing.map((row) => [uniqueKey(row.material, row.supplyUnitCode), row]));
    const issues: ImportIssue[] = [];
    const seen = new Map<string, number>();
    const creates: Array<ReturnType<MaterialsService["normalize"]>> = [];
    const updates: Array<ReturnType<MaterialsService["normalize"]> & { id: number }> = [];
    for (const row of sheet.rows) {
      const material = (row.values.material ?? "").trim().toUpperCase();
      const unit = (row.values.supplyUnitCode ?? "").trim().toUpperCase();
      const current = material && unit ? byKey.get(uniqueKey(material, unit)) : undefined;
      const parsed = MaterialWriteSchema.safeParse(importInput(materialListFields, row, current, ["material", "supplyUnitCode"]));
      if (!parsed.success) {
        issues.push({ rowNumber: row.rowNumber, message: zodMessages(parsed.error.issues) });
        continue;
      }
      let record: ReturnType<MaterialsService["normalize"]>;
      try {
        record = this.normalize(parsed.data);
      } catch (error) {
        issues.push({ rowNumber: row.rowNumber, message: errorText(error, "数据不合法") });
        continue;
      }
      const key = uniqueKey(record.material, record.supplyUnitCode);
      const first = seen.get(key);
      if (first) {
        issues.push({ rowNumber: row.rowNumber, message: `物料编码和计划单元和第 ${first} 行重复` });
        continue;
      }
      seen.set(key, row.rowNumber);
      if (current) {
        updates.push({ ...record, id: current.id });
      } else {
        creates.push(record);
      }
    }
    if (issues.length > 0) {
      return { ok: false, issues };
    }
    await this.database.db.transaction(async (tx) => {
      for (const record of updates) {
        const { id, ...values } = record;
        await tx
          .update(mdMaterial)
          .set({ ...values, lastUpdatedBy: user.sub, lastUpdateDate: new Date() })
          .where(and(eq(mdMaterial.id, id), eq(mdMaterial.tenantId, user.tenantId)));
      }
      for (let start = 0; start < creates.length; start += 500) {
        await tx.insert(mdMaterial).values(
          creates.slice(start, start + 500).map((record) => ({
            ...record,
            tenantId: user.tenantId,
            createdBy: user.sub,
            lastUpdatedBy: user.sub,
          })),
        );
      }
    });
    return { ok: true, created: creates.length, updated: updates.length };
  }

  private normalize(input: MaterialWrite) {
    const material = text(input.material).toUpperCase();
    const supplyUnit = text(input.supplyUnitCode).toUpperCase();
    const buyerId = text(input.buyerId);
    if (input.planningMethod === "reorder" && !buyerId) {
      throw new BadRequestException("再订货计划必须填写采购员");
    }
    const sourcingCode = Number(input.sourcingCode ?? 2);
    return {
      material,
      materialDesc: text(input.materialDesc),
      materialDescEn: text(input.materialDescEn) || null,
      supplyUnitCode: supplyUnit,
      materialType: input.materialType,
      planningMethod: input.planningMethod,
      buyerId: buyerId || null,
      plannerCode: text(input.plannerCode) || null,
      mpsPlannerCode: text(input.mpsPlannerCode) || null,
      sourcingCode: sourcingCode === 1 || sourcingCode === 3 ? sourcingCode : 2,
      status: input.status ?? "正常",
      materialGroupCode: text(input.materialGroupCode) || null,
      materialCategoryLv1: text(input.materialCategoryLv1) || null,
      materialCategoryLv2: text(input.materialCategoryLv2) || null,
      materialCategoryLv3: text(input.materialCategoryLv3) || null,
      materialCategoryLv4: text(input.materialCategoryLv4) || null,
      productType: text(input.productType) || null,
      baseUnitOfMeasure: text(input.baseUnitOfMeasure) || null,
      attributeCode: text(input.attributeCode) || null,
      criticalFlag: input.criticalFlag ?? true,
      abcClass: text(input.abcClass) || null,
      plantMaterialStatus: text(input.plantMaterialStatus) || null,
    };
  }

  private assertBatchUnique(records: Array<Pick<MaterialRecord, "material" | "supplyUnitCode">>) {
    const seen = new Set<string>();
    for (const record of records) {
      const key = uniqueKey(record.material, record.supplyUnitCode);
      if (seen.has(key)) {
        throw new BadRequestException("同一计划单元下，物料编码已存在");
      }
      seen.add(key);
    }
  }

  private async assertUnique(
    db: MaterialDb,
    material: string,
    supplyUnit: string,
    tenantId: string,
    excludeIds: string[] = [],
  ) {
    const duplicated = await db
      .select({ id: mdMaterial.id })
      .from(mdMaterial)
      .where(
        and(
          eq(mdMaterial.tenantId, tenantId),
          eq(mdMaterial.material, material),
          eq(mdMaterial.supplyUnitCode, supplyUnit),
          excludeIds.length === 1
            ? ne(mdMaterial.id, Number(excludeIds[0]))
            : excludeIds.length > 1
              ? notInArray(mdMaterial.id, excludeIds.map(Number))
              : undefined,
        ),
      )
      .limit(1);
    if (duplicated[0]) {
      throw new BadRequestException("同一计划单元下，物料编码已存在");
    }
  }

  private async findRow(db: MaterialDb, id: string, user: ClientSession) {
    const [found] = await db
      .select()
      .from(mdMaterial)
      .where(and(eq(mdMaterial.id, Number(id)), eq(mdMaterial.tenantId, user.tenantId)))
      .limit(1);
    return found ?? null;
  }

  private rethrowWrite(error: unknown): never {
    if (isUniqueViolation(error)) {
      throw new BadRequestException("同一计划单元下，物料编码已存在");
    }
    throw error;
  }
}
