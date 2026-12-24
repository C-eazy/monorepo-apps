COMMENT ON TABLE "biz"."md_material" IS '物料主数据。按租户隔离，同一租户和计划单元下物料编码唯一';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."id" IS '物料 ID';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material" IS '物料编码。以 MAT- 开头，同一租户和计划单元下唯一';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material_desc" IS '物料描述';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."supply_unit_code" IS '计划单元编码。和物料编码、租户一起组成唯一约束';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material_type" IS '物料类型。raw 表示原材料，semi 表示半成品，aux 表示辅料。默认 raw';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."planning_method" IS '计划方法。mrp 表示物料需求计划，reorder 表示再订货。默认 mrp。取值为 reorder 时必须填写采购员';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."buyer_id" IS '采购员 ID。为空表示未指定采购员；计划方法为 reorder 时不能为空';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."tenant_id" IS '租户 ID。查询和写入都按这个字段隔离';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."created_by" IS '创建人 ID。为空表示系统写入或未记录创建人';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."last_updated_by" IS '最近修改人 ID。为空表示尚未记录修改人';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."creation_date" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."last_update_date" IS '最近修改时间';
