CREATE TABLE "biz"."md_supply_unit" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"supply_unit_code" varchar(20) NOT NULL,
	"supply_unit_name" varchar(100) NOT NULL,
	"supply_unit_abb_name" varchar(50),
	"supply_unit_type" varchar(20),
	"production_calendar" varchar(50),
	"effective_start_date" date NOT NULL,
	"effective_end_date" date,
	"ref_unit_code" varchar(20),
	"supply_center" varchar(20),
	"demand_area" varchar(50),
	"erp_company_code" varchar(100),
	"erp_plant_code" varchar(100),
	"erp_location_code" varchar(100),
	"master_data_flag" boolean DEFAULT false NOT NULL,
	"phase_out_flag" boolean,
	"supplier_code" varchar(100),
	"supplier_name" varchar(200),
	"supplier_address" varchar(500),
	"delete_flag" boolean DEFAULT false NOT NULL,
	"tenant_id" varchar(64) NOT NULL,
	"created_by" varchar(64),
	"last_updated_by" varchar(64),
	"creation_date" timestamp with time zone DEFAULT now() NOT NULL,
	"last_update_date" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "md_supply_unit_code_tenant" ON "biz"."md_supply_unit" USING btree ("supply_unit_code","tenant_id") WHERE "biz"."md_supply_unit"."delete_flag" = false;--> statement-breakpoint
CREATE UNIQUE INDEX "md_supply_unit_master_tenant" ON "biz"."md_supply_unit" USING btree ("tenant_id") WHERE "biz"."md_supply_unit"."master_data_flag" = true AND "biz"."md_supply_unit"."delete_flag" = false;--> statement-breakpoint
COMMENT ON TABLE "biz"."md_supply_unit" IS '计划工厂。按租户隔离，删除只打删除标识';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."id" IS '计划工厂 ID';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."supply_unit_code" IS '计划工厂编号。同一租户下，未删除的编号唯一';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."supply_unit_name" IS '计划工厂名称';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."supply_unit_abb_name" IS '计划工厂简称。为空表示未填写简称';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."supply_unit_type" IS '计划工厂类型。FGWH 成品仓库，RMCWH 原材料央仓，FGP 整机工厂，SPP 半成品工厂。为空表示未指定类型';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."production_calendar" IS '计划单元全局生产日历。为空表示未指定生产日历';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."effective_start_date" IS '生效日期';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."effective_end_date" IS '失效日期。为空表示尚未失效';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."ref_unit_code" IS '参考计划工厂编号。为空表示没有参考计划工厂';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."supply_center" IS '供应中心编号。为空表示未指定供应中心';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."demand_area" IS '需求区域。为空表示未指定需求区域';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."erp_company_code" IS 'ERP 公司代码。为空表示未填写';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."erp_plant_code" IS 'ERP 工厂代码。为空表示未填写';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."erp_location_code" IS 'ERP 地点代码。为空表示未填写';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."master_data_flag" IS '主数据单元标识。true 表示该单元只承载物料主数据、不运行业务。同一租户未删除数据里最多一个为 true。默认 false';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."phase_out_flag" IS '逐步中止标识。true 表示逐步中止，false 表示未中止。为空表示尚未标记';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."supplier_code" IS '供应商编码。为空表示未指定供应商';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."supplier_name" IS '供应商名称。为空表示未填写供应商名称';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."supplier_address" IS '供应商地址。为空表示未填写供应商地址';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."delete_flag" IS '删除标识。true 表示已删除，默认 false';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."tenant_id" IS '租户 ID。查询和写入都按这个字段隔离';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."created_by" IS '创建人 ID。为空表示系统写入或未记录创建人';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."last_updated_by" IS '最近修改人 ID。为空表示尚未记录修改人';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."creation_date" IS '创建时间';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_unit"."last_update_date" IS '最近修改时间';