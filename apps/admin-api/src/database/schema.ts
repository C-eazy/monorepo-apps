import { sql } from "drizzle-orm";
import { bigserial, boolean, date, integer, pgSchema, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";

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

export const mdSupplyUnit = biz.table(
  "md_supply_unit",
  {
    // 计划工厂 ID
    id: bigserial("id", { mode: "number" }).primaryKey(),
    // 计划工厂编号。同一租户下，未删除的编号唯一
    supplyUnitCode: varchar("supply_unit_code", { length: 20 }).notNull(),
    // 计划工厂名称
    supplyUnitName: varchar("supply_unit_name", { length: 100 }).notNull(),
    // 计划工厂简称。为空表示未填写简称
    supplyUnitAbbName: varchar("supply_unit_abb_name", { length: 50 }),
    // 计划工厂类型。FGWH 成品仓库，RMCWH 原材料央仓，FGP 整机工厂，SPP 半成品工厂。为空表示未指定类型
    supplyUnitType: varchar("supply_unit_type", { length: 20 }),
    // 计划单元全局生产日历。为空表示未指定生产日历
    productionCalendar: varchar("production_calendar", { length: 50 }),
    // 生效日期
    effectiveStartDate: date("effective_start_date").notNull(),
    // 失效日期。为空表示尚未失效
    effectiveEndDate: date("effective_end_date"),
    // 参考计划工厂编号。为空表示没有参考计划工厂
    refUnitCode: varchar("ref_unit_code", { length: 20 }),
    // 供应中心编号。为空表示未指定供应中心
    supplyCenter: varchar("supply_center", { length: 20 }),
    // 需求区域。为空表示未指定需求区域
    demandArea: varchar("demand_area", { length: 50 }),
    // ERP 公司代码。为空表示未填写
    erpCompanyCode: varchar("erp_company_code", { length: 100 }),
    // ERP 工厂代码。为空表示未填写
    erpPlantCode: varchar("erp_plant_code", { length: 100 }),
    // ERP 地点代码。为空表示未填写
    erpLocationCode: varchar("erp_location_code", { length: 100 }),
    // 主数据单元标识。true 表示该单元只承载物料主数据、不运行业务。同一租户未删除数据里最多一个为 true。默认 false
    masterDataFlag: boolean("master_data_flag").notNull().default(false),
    // 逐步中止标识。true 表示逐步中止，false 表示未中止。为空表示尚未标记
    phaseOutFlag: boolean("phase_out_flag"),
    // 供应商编码。为空表示未指定供应商
    supplierCode: varchar("supplier_code", { length: 100 }),
    // 供应商名称。为空表示未填写供应商名称
    supplierName: varchar("supplier_name", { length: 200 }),
    // 供应商地址。为空表示未填写供应商地址
    supplierAddress: varchar("supplier_address", { length: 500 }),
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
    uniqueIndex("md_supply_unit_code_tenant")
      .on(table.supplyUnitCode, table.tenantId)
      .where(sql`${table.deleteFlag} = false`),
    uniqueIndex("md_supply_unit_master_tenant")
      .on(table.tenantId)
      .where(sql`${table.masterDataFlag} = true AND ${table.deleteFlag} = false`),
  ],
);

export const exportJob = biz.table("export_job", {
  // 导出任务 ID
  id: bigserial("id", { mode: "number" }).primaryKey(),
  // 租户 ID。查询和下载都按这个字段隔离
  tenantId: varchar("tenant_id", { length: 64 }).notNull(),
  // 提交人 ID。我的导出只返回当前登录人的任务
  createdBy: varchar("created_by", { length: 64 }).notNull(),
  // 提交人名称。为空表示会话里没有名称
  createdByName: varchar("created_by_name", { length: 100 }),
  // 业务资源。materials 物料，supplyCenters 供应中心，supplyUnits 计划工厂
  resource: varchar("resource", { length: 40 }).notNull(),
  // 菜单名称。列表里用来区分从哪个页面提交
  menuName: varchar("menu_name", { length: 100 }).notNull(),
  // 附件名称，含扩展名
  filename: varchar("filename", { length: 200 }).notNull(),
  // 文件类型。xlsx 或 csv
  fileType: varchar("file_type", { length: 10 }).notNull(),
  // 附件大小，单位字节。为空表示文件尚未生成
  fileSize: integer("file_size"),
  // 生成后的文件路径。为空表示文件尚未生成
  filePath: varchar("file_path", { length: 500 }),
  // 任务状态。pending 排队，running 运行中，success 成功，failed 失败
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  // 运行说明。失败时写原因，成功时写完成说明。为空表示尚未结束
  message: varchar("message", { length: 500 }),
  // 运行时长，单位毫秒。为空表示尚未结束
  durationMs: integer("duration_ms"),
  // 提交时的筛选和导出参数，JSON 文本
  requestBody: text("request_body").notNull(),
  // 开始运行时间。为空表示尚未开始
  startedAt: timestamp("started_at", { withTimezone: true }),
  // 结束时间。为空表示尚未结束
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  // 最近修改人 ID。为空表示尚未记录修改人
  lastUpdatedBy: varchar("last_updated_by", { length: 64 }),
  // 创建时间，也是提交时间
  creationDate: timestamp("creation_date", { withTimezone: true }).defaultNow().notNull(),
  // 最近修改时间
  lastUpdateDate: timestamp("last_update_date", { withTimezone: true }).defaultNow().notNull(),
});

export const importJob = biz.table("import_job", {
  // 导入任务 ID
  id: bigserial("id", { mode: "number" }).primaryKey(),
  // 租户 ID。查询和下载都按这个字段隔离
  tenantId: varchar("tenant_id", { length: 64 }).notNull(),
  // 提交人 ID。我的导入只返回当前登录人的任务
  createdBy: varchar("created_by", { length: 64 }).notNull(),
  // 提交人名称。为空表示会话里没有名称
  createdByName: varchar("created_by_name", { length: 100 }),
  // 业务资源。materials 物料，supplyCenters 供应中心，supplyUnits 计划工厂
  resource: varchar("resource", { length: 40 }).notNull(),
  // 菜单名称。列表里用来区分从哪个页面提交
  menuName: varchar("menu_name", { length: 100 }).notNull(),
  // 上传的文件名称，含扩展名
  filename: varchar("filename", { length: 200 }).notNull(),
  // 文件类型。xlsx 或 csv
  fileType: varchar("file_type", { length: 10 }).notNull(),
  // 上传文件大小，单位字节
  fileSize: integer("file_size").notNull(),
  // 上传文件的保存路径
  filePath: varchar("file_path", { length: 500 }).notNull(),
  // 任务状态。pending 排队，running 运行中，success 成功，failed 失败
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  // 运行说明。失败时写原因，成功时写新增和更新条数。为空表示尚未结束
  message: varchar("message", { length: 500 }),
  // 文件里的数据行数。为空表示尚未解析
  totalCount: integer("total_count"),
  // 新增条数。为空表示尚未写入
  createdCount: integer("created_count"),
  // 更新条数。为空表示尚未写入
  updatedCount: integer("updated_count"),
  // 校验失败的行数。为空表示尚未校验
  failedCount: integer("failed_count"),
  // 错误文件路径。为空表示没有错误文件
  errorFilePath: varchar("error_file_path", { length: 500 }),
  // 运行时长，单位毫秒。为空表示尚未结束
  durationMs: integer("duration_ms"),
  // 提交时的列和导入参数，JSON 文本
  requestBody: text("request_body").notNull(),
  // 开始运行时间。为空表示尚未开始
  startedAt: timestamp("started_at", { withTimezone: true }),
  // 结束时间。为空表示尚未结束
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  // 最近修改人 ID。为空表示尚未记录修改人
  lastUpdatedBy: varchar("last_updated_by", { length: 64 }),
  // 创建时间，也是提交时间
  creationDate: timestamp("creation_date", { withTimezone: true }).defaultNow().notNull(),
  // 最近修改时间
  lastUpdateDate: timestamp("last_update_date", { withTimezone: true }).defaultNow().notNull(),
});
