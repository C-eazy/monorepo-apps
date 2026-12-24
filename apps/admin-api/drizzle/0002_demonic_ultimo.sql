ALTER TABLE "biz"."md_material" ADD COLUMN "material_desc_en" varchar(600);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "planner_code" varchar(20);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "mps_planner_code" varchar(20);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "sourcing_code" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "status" varchar(100) DEFAULT '正常' NOT NULL;--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "material_group_code" varchar(100);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "material_category_lv1" varchar(50);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "material_category_lv2" varchar(50);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "material_category_lv3" varchar(50);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "material_category_lv4" varchar(50);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "product_type" varchar(50);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "base_unit_of_measure" varchar(100);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "attribute_code" varchar(200);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "critical_flag" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "abc_class" varchar(50);--> statement-breakpoint
ALTER TABLE "biz"."md_material" ADD COLUMN "plant_material_status" varchar(20);--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material_desc_en" IS '物料英文描述。为空表示尚未填写英文描述';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."planner_code" IS '计划员代码。为空表示未指定计划员';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."mps_planner_code" IS '主计划计划员。为空表示未指定主计划计划员';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."sourcing_code" IS '来源模式。1 表示生产，2 表示采购，3 表示分销。默认 2';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."status" IS '状态。正常或停产。默认正常';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material_group_code" IS '物料分组号。为空表示未分组';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material_category_lv1" IS '物料大类。为空表示未分类';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material_category_lv2" IS '物料中类。为空表示未分类';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material_category_lv3" IS '物料小类。为空表示未分类';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material_category_lv4" IS '物料细类。为空表示未分类';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."product_type" IS '产品类型。为空表示未指定';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."base_unit_of_measure" IS '基本计量单位。为空表示未指定';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."attribute_code" IS '属性码。为空表示未指定';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."critical_flag" IS '关键物料标识。默认 true';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."abc_class" IS 'ABC 分类。为空表示未分类';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."plant_material_status" IS '工厂级物料状态。为空表示未指定';--> statement-breakpoint
UPDATE "biz"."md_material"
SET
  "material_desc_en" = CASE "material"
    WHEN 'MAT-1001' THEN 'Aluminum housing'
    WHEN 'MAT-1002' THEN 'Control board'
    WHEN 'MAT-2001' THEN 'Packing carton'
    ELSE "material_desc"
  END,
  "planner_code" = CASE "supply_unit_code"
    WHEN 'PU-01' THEN 'PL-01'
    WHEN 'PU-02' THEN 'PL-02'
    ELSE 'PL-03'
  END,
  "mps_planner_code" = CASE "supply_unit_code"
    WHEN 'PU-01' THEN 'MPS-01'
    WHEN 'PU-02' THEN 'MPS-02'
    ELSE 'MPS-03'
  END,
  "sourcing_code" = CASE "material_type"
    WHEN 'semi' THEN 1
    WHEN 'aux' THEN 2
    ELSE 2
  END,
  "status" = CASE WHEN "id" % 11 = 0 THEN '停产' ELSE '正常' END,
  "material_group_code" = CASE "material_type"
    WHEN 'semi' THEN 'MG-SEMI'
    WHEN 'aux' THEN 'MG-AUX'
    ELSE 'MG-RAW'
  END,
  "material_category_lv1" = CASE "material_type"
    WHEN 'semi' THEN '电子件'
    WHEN 'aux' THEN '包装物'
    ELSE '结构件'
  END,
  "material_category_lv2" = CASE "material_type"
    WHEN 'semi' THEN '电路板'
    WHEN 'aux' THEN '纸箱'
    ELSE '壳体'
  END,
  "material_category_lv3" = CASE "material_type"
    WHEN 'semi' THEN '控制板'
    WHEN 'aux' THEN '外箱'
    ELSE '铝合金'
  END,
  "material_category_lv4" = CASE "material_type"
    WHEN 'semi' THEN '主板'
    WHEN 'aux' THEN '标准箱'
    ELSE '外壳'
  END,
  "product_type" = CASE "material_type"
    WHEN 'semi' THEN '半成品'
    WHEN 'aux' THEN '辅料'
    ELSE '原材料'
  END,
  "base_unit_of_measure" = 'PCS',
  "attribute_code" = CASE "material_type"
    WHEN 'semi' THEN 'ATTR-SEMI'
    WHEN 'aux' THEN 'ATTR-AUX'
    ELSE 'ATTR-RAW'
  END,
  "critical_flag" = CASE WHEN "material_type" = 'aux' THEN false ELSE true END,
  "abc_class" = CASE "material_type"
    WHEN 'semi' THEN 'A'
    WHEN 'aux' THEN 'C'
    ELSE 'B'
  END,
  "plant_material_status" = CASE WHEN "id" % 11 = 0 THEN 'INACTIVE' ELSE 'ACTIVE' END;--> statement-breakpoint
UPDATE "biz"."md_material"
SET
  "material_desc_en" = 'Aluminum housing',
  "abc_class" = 'A'
WHERE "material" IN ('MAT-1001', 'MAT-3002', 'MAT-3004');--> statement-breakpoint
UPDATE "biz"."md_material"
SET
  "material_desc_en" = 'Control board',
  "abc_class" = 'A'
WHERE "material" = 'MAT-1002';--> statement-breakpoint
UPDATE "biz"."md_material"
SET
  "material_desc_en" = 'Packing carton',
  "abc_class" = 'C',
  "critical_flag" = false
WHERE "material" = 'MAT-2001';
