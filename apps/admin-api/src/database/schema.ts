import { sql } from "drizzle-orm";
import { bigserial, boolean, date, integer, pgSchema, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";

const biz = pgSchema("biz");

export const mdMaterial = biz.table(
  "md_material",
  {
    // 物料 ID
    id: bigserial("id", { mode: "number" }).primaryKey(),
    // 物料编码。以 MAT- 开头，同一租户和计划单元下唯一
    material: varchar("material", { length: 60 }).notNull(),
    // 物料描述
    materialDesc: varchar("material_desc", { length: 300 }).notNull(),
    // 物料英文描述。为空表示尚未填写英文描述
    materialDescEn: varchar("material_desc_en", { length: 600 }),
    // 计划单元编码。和物料编码、租户一起组成唯一约束
    supplyUnitCode: varchar("supply_unit_code", { length: 30 }).notNull(),
    // 物料类型。raw 表示原材料，semi 表示半成品，aux 表示辅料。默认 raw
    materialType: varchar("material_type", { length: 30 }).notNull().default("raw"),
    // 计划方法。mrp 表示物料需求计划，reorder 表示再订货。默认 mrp。取值为 reorder 时必须填写采购员
    planningMethod: varchar("planning_method", { length: 30 }).notNull().default("mrp"),
    // 采购员 ID。为空表示未指定采购员；计划方法为 reorder 时不能为空
    buyerId: varchar("buyer_id", { length: 60 }),
    // 计划员代码。为空表示未指定计划员
    plannerCode: varchar("planner_code", { length: 20 }),
    // 主计划计划员。为空表示未指定主计划计划员
    mpsPlannerCode: varchar("mps_planner_code", { length: 20 }),
    // 来源模式。1 表示生产，2 表示采购，3 表示分销。默认 2
    sourcingCode: integer("sourcing_code").notNull().default(2),
    // 状态。正常或停产。默认正常
    status: varchar("status", { length: 100 }).notNull().default("正常"),
    // 物料分组号。为空表示未分组
    materialGroupCode: varchar("material_group_code", { length: 100 }),
    // 物料大类。为空表示未分类
    materialCategoryLv1: varchar("material_category_lv1", { length: 50 }),
    // 物料中类。为空表示未分类
    materialCategoryLv2: varchar("material_category_lv2", { length: 50 }),
    // 物料小类。为空表示未分类
    materialCategoryLv3: varchar("material_category_lv3", { length: 50 }),
    // 物料细类。为空表示未分类
    materialCategoryLv4: varchar("material_category_lv4", { length: 50 }),
    // 产品类型。为空表示未指定
    productType: varchar("product_type", { length: 50 }),
    // 基本计量单位。为空表示未指定
    baseUnitOfMeasure: varchar("base_unit_of_measure", { length: 100 }),
    // 属性码。为空表示未指定
    attributeCode: varchar("attribute_code", { length: 200 }),
    // 关键物料标识。默认 true
    criticalFlag: boolean("critical_flag").notNull().default(true),
    // ABC 分类。为空表示未分类
    abcClass: varchar("abc_class", { length: 50 }),
    // 工厂级物料状态。为空表示未指定
    plantMaterialStatus: varchar("plant_material_status", { length: 20 }),
    // 租户 ID。查询和写入都按这个字段隔离
    tenantId: varchar("tenant_id", { length: 64 }).notNull(),
    // 创建人 ID。为空表示系统写入或未记录创建人
    createdBy: varchar("created_by", { length: 64 }),
    // 最近修改人 ID。为空表示尚未记录修改人
    lastUpdatedBy: varchar("last_updated_by", { length: 64 }),
    // 创建时间
    creationDate: timestamp("creation_date", { withTimezone: true }).defaultNow().notNull(),
    // 最近修改时间
    lastUpdateDate: timestamp("last_update_date", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("md_material_material_unit_tenant").on(table.material, table.supplyUnitCode, table.tenantId)],
);

export const mdSupplyCenter = biz.table(
  "md_supply_center",
  {
    // 供应中心 ID
    id: bigserial("id", { mode: "number" }).primaryKey(),
    // 供应中心编号。同一租户下，未删除的编号唯一
    supplyCenterCode: varchar("supply_center_code", { length: 20 }).notNull(),
    // 供应中心名称
    supplyCenterName: varchar("supply_center_name", { length: 100 }).notNull(),
    // 供应中心描述。为空表示未填写描述
    supplyCenterDesc: varchar("supply_center_desc", { length: 1000 }),
    // 上级供应中心编号。为空表示根节点
    parentSupplyCenterCode: varchar("parent_supply_center_code", { length: 20 }),
    // 供应层次路径。从根到当前节点，用 / 连接编号
    supplyHierarchyPath: varchar("supply_hierarchy_path", { length: 1000 }),
    // 生效日期。为空表示不限制开始日期
    effectiveStartDate: date("effective_start_date"),
    // 失效日期。为空表示尚未失效
    effectiveEndDate: date("effective_end_date"),
    // 删除标识。true 表示已删除，默认 false
    deleteFlag: boolean("delete_flag").notNull().default(false),
    // 租户 ID。查询和写入都按这个字段隔离
    tenantId: varchar("tenant_id", { length: 64 }).notNull(),
    // 创建人 ID。为空表示系统写入或未记录创建人
    createdBy: varchar("created_by", { length: 64 }),
    // 最近修改人 ID。为空表示尚未记录修改人
    lastUpdatedBy: varchar("last_updated_by", { length: 64 }),
    // 创建时间
    creationDate: timestamp("creation_date", { withTimezone: true }).defaultNow().notNull(),
    // 最近修改时间
    lastUpdateDate: timestamp("last_update_date", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("md_supply_center_code_tenant")
      .on(table.supplyCenterCode, table.tenantId)
      .where(sql`${table.deleteFlag} = false`),
  ],
);
