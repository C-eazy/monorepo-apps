import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { and, count, eq, ilike, isNull, ne, or, type SQL } from "drizzle-orm";
import type { ClientSession } from "../../auth/auth.service";
import { DatabaseService } from "../../database/database.service";
import { mdMaterial } from "../../database/schema";
import type { DuplicateMaterial, MaterialPatch, MaterialWrite } from "./materials.schemas";

const searchColumns = {
  material: mdMaterial.material,
  materialDesc: mdMaterial.materialDesc,
  supplyUnitCode: mdMaterial.supplyUnitCode,
  materialType: mdMaterial.materialType,
  planningMethod: mdMaterial.planningMethod,
  buyerId: mdMaterial.buyerId,
} as const;

function text(value: unknown) {
  return value == null ? "" : String(value).trim();
}

function readPage(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize ?? 10) || 10));
  return { pageSize, offset: (page - 1) * pageSize };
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

  async list(query: Record<string, unknown>, user: ClientSession) {
    const { pageSize, offset } = readPage(query);
    const where = this.buildWhere(query, user);
    const [totalRow] = await this.database.db.select({ total: count() }).from(mdMaterial).where(where);
    const rows = await this.database.db
      .select()
      .from(mdMaterial)
      .where(where)
      .orderBy(mdMaterial.id)
      .limit(pageSize)
      .offset(offset);
    return { list: rows, total: Number(totalRow?.total ?? 0) };
  }

  async get(id: string, user: ClientSession) {
    const row = await this.findRow(id, user);
    if (!row) {
      throw new NotFoundException("物料不存在");
    }
    return row;
  }

  async create(input: MaterialWrite, user: ClientSession) {
    const record = this.normalize(input);
    await this.assertUnique(record.material, record.supplyUnitCode, user.tenantId);
    try {
      const [created] = await this.database.db
        .insert(mdMaterial)
        .values({
          material: record.material,
          materialDesc: record.materialDesc,
          supplyUnitCode: record.supplyUnitCode,
          materialType: record.materialType,
          planningMethod: record.planningMethod,
          buyerId: record.buyerId,
          tenantId: user.tenantId,
          createdBy: user.sub,
          lastUpdatedBy: user.sub,
        })
        .returning();
      return created;
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async update(id: string, input: MaterialPatch, user: ClientSession) {
    const current = await this.get(id, user);
    const record = this.normalize({
      material: input.material ?? current.material,
      materialDesc: input.materialDesc ?? current.materialDesc,
      supplyUnitCode: input.supplyUnitCode ?? current.supplyUnitCode,
      materialType: (input.materialType ?? current.materialType) as MaterialWrite["materialType"],
      planningMethod: (input.planningMethod ?? current.planningMethod) as MaterialWrite["planningMethod"],
      buyerId: input.buyerId === undefined ? current.buyerId : input.buyerId,
    });
    await this.assertUnique(record.material, record.supplyUnitCode, user.tenantId, id);
    try {
      const [updated] = await this.database.db
        .update(mdMaterial)
        .set({
          material: record.material,
          materialDesc: record.materialDesc,
          supplyUnitCode: record.supplyUnitCode,
          materialType: record.materialType,
          planningMethod: record.planningMethod,
          buyerId: record.buyerId,
          lastUpdatedBy: user.sub,
          lastUpdateDate: new Date(),
        })
        .where(and(eq(mdMaterial.id, Number(id)), eq(mdMaterial.tenantId, user.tenantId)))
        .returning();
      return updated;
    } catch (error) {
      this.rethrowWrite(error);
    }
  }

  async remove(id: string, user: ClientSession) {
    const [deleted] = await this.database.db
      .delete(mdMaterial)
      .where(and(eq(mdMaterial.id, Number(id)), eq(mdMaterial.tenantId, user.tenantId)))
      .returning({ id: mdMaterial.id });
    if (!deleted) {
      throw new NotFoundException("物料不存在");
    }
    return { id: deleted.id };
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
    return this.create(
      {
        material: input.material,
        materialDesc: input.materialDesc ?? `${current.materialDesc} 副本`,
        supplyUnitCode: current.supplyUnitCode,
        materialType: current.materialType as MaterialWrite["materialType"],
        planningMethod: current.planningMethod as MaterialWrite["planningMethod"],
        buyerId: current.buyerId,
      },
      user,
    );
  }

  private normalize(input: MaterialWrite) {
    const material = text(input.material).toUpperCase();
    const supplyUnit = text(input.supplyUnitCode).toUpperCase();
    const buyerId = text(input.buyerId);
    if (input.planningMethod === "reorder" && !buyerId) {
      throw new BadRequestException("再订货计划必须填写采购员");
    }
    return {
      material,
      materialDesc: text(input.materialDesc),
      supplyUnitCode: supplyUnit,
      materialType: input.materialType,
      planningMethod: input.planningMethod,
      buyerId: buyerId || null,
    };
  }

  private async assertUnique(material: string, supplyUnit: string, tenantId: string, excludeId?: string) {
    const duplicated = await this.database.db
      .select({ id: mdMaterial.id })
      .from(mdMaterial)
      .where(
        and(
          eq(mdMaterial.tenantId, tenantId),
          eq(mdMaterial.material, material),
          eq(mdMaterial.supplyUnitCode, supplyUnit),
          excludeId ? ne(mdMaterial.id, Number(excludeId)) : undefined,
        ),
      )
      .limit(1);
    if (duplicated[0]) {
      throw new BadRequestException("同一计划单元下，物料编码已存在");
    }
  }

  private async findRow(id: string, user: ClientSession) {
    const [found] = await this.database.db
      .select()
      .from(mdMaterial)
      .where(and(eq(mdMaterial.id, Number(id)), eq(mdMaterial.tenantId, user.tenantId)))
      .limit(1);
    return found ?? null;
  }

  private buildWhere(query: Record<string, unknown>, user: ClientSession) {
    const conditions: SQL[] = [eq(mdMaterial.tenantId, user.tenantId)];
    for (const [queryKey, column] of Object.entries(searchColumns)) {
      const value = text(query[queryKey]);
      if (!value) {
        continue;
      }
      conditions.push(ilike(column, `%${value}%`));
    }
    return and(...conditions);
  }

  private rethrowWrite(error: unknown): never {
    if (isUniqueViolation(error)) {
      throw new BadRequestException("同一计划单元下，物料编码已存在");
    }
    throw error;
  }
}
