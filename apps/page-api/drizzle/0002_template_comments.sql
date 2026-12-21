ALTER TABLE "studio"."page_templates" ALTER COLUMN "updated_at" SET NOT NULL;
--> statement-breakpoint
COMMENT ON TABLE "studio"."page_templates" IS '页面模板。一套可套用的页面 schema，套用后页面独立保存，不再跟随模板变化';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."id" IS '模板 ID';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."key" IS '稳定标识。内置模板按这个标识跳过重复写入，例如 list-search';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."name" IS '模板名称。新建页面时下拉里显示这个名字';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."description" IS '模板说明。说明这块模板适合什么页面';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."category" IS '模板分类。当前用 list，后面可以加 form、detail';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."schema" IS '整份模板 schema。结构和页面一样，包含根节点、组件、数据源和事件';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."slots" IS '可替换槽位。jsonb 数组，每项含 key、nodeId、label，不另建槽位表';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."builtin" IS '是否内置。内置模板由代码写入，已存在同 key 时不再覆盖';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."status" IS '草稿或已发布。新建页面只能选用已发布模板';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."version" IS '当前模板版本号，从 1 开始。每次保存模板加 1';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."created_at" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."updated_at" IS '最近一次保存模板的时间';
--> statement-breakpoint
COMMENT ON TABLE "studio"."page_template_versions" IS '模板历史快照。每次保存模板追加一行，已套用页面记录的是当时的版本号';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_template_versions"."id" IS '模板快照 ID';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_template_versions"."template_id" IS '所属模板。删除模板时，快照一并删除';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_template_versions"."version" IS '快照版本号。同一模板内唯一';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_template_versions"."schema" IS '该版本的完整模板 schema。已套用的页面记的是这个版本，之后改模板不会改旧页面';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_template_versions"."slots" IS '该版本的槽位。和 schema 一起冻结';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_template_versions"."created_at" IS '这份快照写入的时间';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."template_id" IS '来源模板。为空表示空白页创建。只作记录，之后改模板不会回写这个页面';
--> statement-breakpoint
COMMENT ON COLUMN "studio"."pages"."template_version" IS '套用时的模板版本号。为空表示不是从模板创建的';