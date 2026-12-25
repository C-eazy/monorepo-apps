CREATE TABLE "biz"."import_job" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" varchar(64) NOT NULL,
	"created_by" varchar(64) NOT NULL,
	"created_by_name" varchar(100),
	"resource" varchar(40) NOT NULL,
	"menu_name" varchar(100) NOT NULL,
	"filename" varchar(200) NOT NULL,
	"file_type" varchar(10) NOT NULL,
	"file_size" integer NOT NULL,
	"file_path" varchar(500) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"message" varchar(500),
	"total_count" integer,
	"created_count" integer,
	"updated_count" integer,
	"failed_count" integer,
	"error_file_path" varchar(500),
	"duration_ms" integer,
	"request_body" text NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"last_updated_by" varchar(64),
	"creation_date" timestamp with time zone DEFAULT now() NOT NULL,
	"last_update_date" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
COMMENT ON TABLE "biz"."import_job" IS '异步导入任务。按租户和提交人隔离，整批校验通过后写入业务表';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."id" IS '导入任务 ID';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."tenant_id" IS '租户 ID。查询和下载都按这个字段隔离';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."created_by" IS '提交人 ID。我的导入只返回当前登录人的任务';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."created_by_name" IS '提交人名称。为空表示会话里没有名称';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."resource" IS '业务资源。materials 物料，supplyCenters 供应中心，supplyUnits 计划工厂';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."menu_name" IS '菜单名称。列表里用来区分从哪个页面提交';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."filename" IS '上传的文件名称，含扩展名';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."file_type" IS '文件类型。xlsx 或 csv';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."file_size" IS '上传文件大小，单位字节';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."file_path" IS '上传文件的保存路径';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."status" IS '任务状态。pending 排队，running 运行中，success 成功，failed 失败';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."message" IS '运行说明。失败时写原因，成功时写新增和更新条数。为空表示尚未结束';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."total_count" IS '文件里的数据行数。为空表示尚未解析';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."created_count" IS '新增条数。为空表示尚未写入';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."updated_count" IS '更新条数。为空表示尚未写入';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."failed_count" IS '校验失败的行数。为空表示尚未校验';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."error_file_path" IS '错误文件路径。为空表示没有错误文件';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."duration_ms" IS '运行时长，单位毫秒。为空表示尚未结束';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."request_body" IS '提交时的列和导入参数，JSON 文本';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."started_at" IS '开始运行时间。为空表示尚未开始';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."finished_at" IS '结束时间。为空表示尚未结束';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."last_updated_by" IS '最近修改人 ID。为空表示尚未记录修改人';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."creation_date" IS '创建时间，也是提交时间';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."import_job"."last_update_date" IS '最近修改时间';
