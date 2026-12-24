CREATE UNIQUE INDEX "menus_page_id_unique" ON "access"."menus" USING btree ("page_id") WHERE "access"."menus"."page_id" is not null;
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."route" IS '系统页面的路由，例如角色管理。Studio 发布的页面用页面 key';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."page_id" IS '已发布页面的 id。与 page-api 不做外键。同一个页面只挂一条菜单';
