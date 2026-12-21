ALTER TABLE "studio"."pages" DROP CONSTRAINT "pages_template_id_page_templates_id_fk";
--> statement-breakpoint
ALTER TABLE "studio"."page_templates" ADD COLUMN "published_version" integer;--> statement-breakpoint
ALTER TABLE "studio"."pages" ADD CONSTRAINT "pages_template_id_page_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "studio"."page_templates"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."published_version" IS '已发布版本号。为空表示尚未发布，新建页面只能套用这个版本';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."template_id" IS '来源模板。为空表示空白页创建。删除模板时置空，页面内容保留';