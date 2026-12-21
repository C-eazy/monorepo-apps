CREATE SCHEMA "studio";
--> statement-breakpoint
CREATE TYPE "studio"."page_status" AS ENUM('draft', 'published');
--> statement-breakpoint
CREATE TABLE "studio"."pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(64) NOT NULL,
	"name" varchar(255) NOT NULL,
	"schema" jsonb NOT NULL,
	"status" "studio"."page_status" DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"published_version" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "studio"."page_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"schema" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "studio"."page_versions" ADD CONSTRAINT "page_versions_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "studio"."pages"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "page_version_unique" ON "studio"."page_versions" USING btree ("page_id","version");
--> statement-breakpoint
CREATE UNIQUE INDEX "pages_key_unique" ON "studio"."pages" USING btree ("key");
--> statement-breakpoint
COMMENT ON TABLE "studio"."pages" IS '当前正在使用的页面。一个页面一行，schema 保存整份页面配置';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."id" IS '页面 ID';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."key" IS '稳定标识。Studio 和后台按这个标识打开页面';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."name" IS '页面名称。取 schema 里第一个标题的文字，没有标题时用根节点 id';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."schema" IS '整份页面 schema，包含根节点、组件、数据源、状态和事件。保存的是最新草稿';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."status" IS '草稿或已发布。再次保存时，当前版本可以超前于已发布版本';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."version" IS '当前版本号，从 1 开始。每次保存加 1';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."published_version" IS '已发布版本号。为空表示尚未发布，后台读取该版本的快照';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."created_at" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."updated_at" IS '最近一次保存时间';
--> statement-breakpoint
COMMENT ON TABLE "studio"."page_versions" IS '页面历史快照。每次保存追加一行，回滚时把旧内容写成新版本，不覆盖已有快照';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_versions"."id" IS '快照 ID';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_versions"."page_id" IS '所属页面。删除页面时，快照一并删除';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_versions"."version" IS '快照版本号。同一页面内唯一';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_versions"."schema" IS '该版本的完整页面 schema';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_versions"."created_at" IS '这份快照写入的时间';
