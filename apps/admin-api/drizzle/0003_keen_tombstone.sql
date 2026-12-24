CREATE TABLE "biz"."md_supply_center" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"supply_center_code" varchar(20) NOT NULL,
	"supply_center_name" varchar(100) NOT NULL,
	"supply_center_desc" varchar(1000),
	"parent_supply_center_code" varchar(20),
	"supply_hierarchy_path" varchar(1000),
	"effective_start_date" date,
	"effective_end_date" date,
	"delete_flag" boolean DEFAULT false NOT NULL,
	"tenant_id" varchar(64) NOT NULL,
	"created_by" varchar(64),
	"last_updated_by" varchar(64),
	"creation_date" timestamp with time zone DEFAULT now() NOT NULL,
	"last_update_date" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "md_supply_center_code_tenant" ON "biz"."md_supply_center" USING btree ("supply_center_code","tenant_id") WHERE "biz"."md_supply_center"."delete_flag" = false;--> statement-breakpoint
COMMENT ON TABLE "biz"."md_supply_center" IS '供应中心。按租户隔离，删除只打删除标识';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."id" IS '供应中心 ID';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."supply_center_code" IS '供应中心编号。同一租户下，未删除的编号唯一';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."supply_center_name" IS '供应中心名称';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."supply_center_desc" IS '供应中心描述。为空表示未填写描述';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."parent_supply_center_code" IS '上级供应中心编号。为空表示根节点';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."supply_hierarchy_path" IS '供应层次路径。从根到当前节点，用 / 连接编号。为空表示尚未生成路径';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."effective_start_date" IS '生效日期。为空表示不限制开始日期';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."effective_end_date" IS '失效日期。为空表示尚未失效';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."delete_flag" IS '删除标识。true 表示已删除，默认 false';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."tenant_id" IS '租户 ID。查询和写入都按这个字段隔离';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."created_by" IS '创建人 ID。为空表示系统写入或未记录创建人';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."last_updated_by" IS '最近修改人 ID。为空表示尚未记录修改人';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."creation_date" IS '创建时间';--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_supply_center"."last_update_date" IS '最近修改时间';
