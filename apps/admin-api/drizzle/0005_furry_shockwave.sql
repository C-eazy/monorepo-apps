CREATE TABLE "biz"."export_job" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" varchar(64) NOT NULL,
	"created_by" varchar(64) NOT NULL,
	"created_by_name" varchar(100),
	"resource" varchar(40) NOT NULL,
	"menu_name" varchar(100) NOT NULL,
	"filename" varchar(200) NOT NULL,
	"file_type" varchar(10) NOT NULL,
	"file_size" integer,
	"file_path" varchar(500),
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"message" varchar(500),
	"duration_ms" integer,
	"request_body" text NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"last_updated_by" varchar(64),
	"creation_date" timestamp with time zone DEFAULT now() NOT NULL,
	"last_update_date" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
COMMENT ON TABLE "biz"."export_job" IS '异步导出任务。按租户和提交人隔离，文件生成后供当前人下载';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."id" IS '导出任务 ID';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."tenant_id" IS '租户 ID。查询和下载都按这个字段隔离';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."created_by" IS '提交人 ID。我的导出只返回当前登录人的任务';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."created_by_name" IS '提交人名称。为空表示会话里没有名称';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."resource" IS '业务资源。materials 物料，supplyCenters 供应中心，supplyUnits 计划工厂';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."menu_name" IS '菜单名称。列表里用来区分从哪个页面提交';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."filename" IS '附件名称，含扩展名';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."file_type" IS '文件类型。xlsx 或 csv';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."file_size" IS '附件大小，单位字节。为空表示文件尚未生成';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."file_path" IS '生成后的文件路径。为空表示文件尚未生成';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."status" IS '任务状态。pending 排队，running 运行中，success 成功，failed 失败';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."message" IS '运行说明。失败时写原因，成功时写完成说明。为空表示尚未结束';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."duration_ms" IS '运行时长，单位毫秒。为空表示尚未结束';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."request_body" IS '提交时的筛选和导出参数，JSON 文本';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."started_at" IS '开始运行时间。为空表示尚未开始';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."finished_at" IS '结束时间。为空表示尚未结束';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."last_updated_by" IS '最近修改人 ID。为空表示尚未记录修改人';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."creation_date" IS '创建时间，也是提交时间';--> statement-breakpoint
COMMENT ON COLUMN "biz"."export_job"."last_update_date" IS '最近修改时间';
