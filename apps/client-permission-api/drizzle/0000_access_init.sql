CREATE SCHEMA "access";
--> statement-breakpoint
CREATE TYPE "access"."menu_type" AS ENUM('directory', 'page', 'button');--> statement-breakpoint
CREATE TYPE "access"."record_status" AS ENUM('active', 'disabled');--> statement-breakpoint
CREATE TABLE "access"."menus" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_id" uuid,
	"type" "access"."menu_type" NOT NULL,
	"name" varchar(255) NOT NULL,
	"icon" varchar(64) DEFAULT '' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"visible" boolean DEFAULT true NOT NULL,
	"route" varchar(255),
	"page_id" uuid,
	"permission_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "menus_shape_check" CHECK ((
        ("access"."menus"."type" = 'directory' and "access"."menus"."page_id" is null and "access"."menus"."permission_id" is null and "access"."menus"."route" is null)
        or ("access"."menus"."type" = 'page' and ("access"."menus"."page_id" is not null or "access"."menus"."route" is not null))
        or ("access"."menus"."type" = 'button' and "access"."menus"."parent_id" is not null and "access"."menus"."permission_id" is not null and "access"."menus"."page_id" is null and "access"."menus"."route" is null)
      ))
);
--> statement-breakpoint
CREATE TABLE "access"."package_menus" (
	"package_id" uuid NOT NULL,
	"menu_id" uuid NOT NULL,
	CONSTRAINT "package_menus_package_id_menu_id_pk" PRIMARY KEY("package_id","menu_id")
);
--> statement-breakpoint
CREATE TABLE "access"."packages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(64) NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"status" "access"."record_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "access"."permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(128) NOT NULL,
	"name" varchar(255) NOT NULL,
	"url" varchar(512),
	"service" varchar(64) DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "access"."role_menus" (
	"role_id" uuid NOT NULL,
	"menu_id" uuid NOT NULL,
	CONSTRAINT "role_menus_role_id_menu_id_pk" PRIMARY KEY("role_id","menu_id")
);
--> statement-breakpoint
CREATE TABLE "access"."roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"code" varchar(64) NOT NULL,
	"name" varchar(255) NOT NULL,
	"builtin" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"status" "access"."record_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "access"."subjects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sub" varchar(64) NOT NULL,
	"display_name" varchar(255) DEFAULT '' NOT NULL,
	"email" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "access"."tenant_packages" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"package_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "access"."user_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid
);
--> statement-breakpoint
ALTER TABLE "access"."menus" ADD CONSTRAINT "menus_parent_id_menus_id_fk" FOREIGN KEY ("parent_id") REFERENCES "access"."menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."menus" ADD CONSTRAINT "menus_permission_id_permissions_id_fk" FOREIGN KEY ("permission_id") REFERENCES "access"."permissions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."menus" ADD CONSTRAINT "menus_created_by_subjects_id_fk" FOREIGN KEY ("created_by") REFERENCES "access"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."menus" ADD CONSTRAINT "menus_updated_by_subjects_id_fk" FOREIGN KEY ("updated_by") REFERENCES "access"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."package_menus" ADD CONSTRAINT "package_menus_package_id_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "access"."packages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."package_menus" ADD CONSTRAINT "package_menus_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "access"."menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."packages" ADD CONSTRAINT "packages_created_by_subjects_id_fk" FOREIGN KEY ("created_by") REFERENCES "access"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."packages" ADD CONSTRAINT "packages_updated_by_subjects_id_fk" FOREIGN KEY ("updated_by") REFERENCES "access"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."permissions" ADD CONSTRAINT "permissions_created_by_subjects_id_fk" FOREIGN KEY ("created_by") REFERENCES "access"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."permissions" ADD CONSTRAINT "permissions_updated_by_subjects_id_fk" FOREIGN KEY ("updated_by") REFERENCES "access"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."role_menus" ADD CONSTRAINT "role_menus_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "access"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."role_menus" ADD CONSTRAINT "role_menus_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "access"."menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."roles" ADD CONSTRAINT "roles_created_by_subjects_id_fk" FOREIGN KEY ("created_by") REFERENCES "access"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."roles" ADD CONSTRAINT "roles_updated_by_subjects_id_fk" FOREIGN KEY ("updated_by") REFERENCES "access"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."tenant_packages" ADD CONSTRAINT "tenant_packages_package_id_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "access"."packages"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."user_roles" ADD CONSTRAINT "user_roles_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "access"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."user_roles" ADD CONSTRAINT "user_roles_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "access"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."user_roles" ADD CONSTRAINT "user_roles_created_by_subjects_id_fk" FOREIGN KEY ("created_by") REFERENCES "access"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "menus_parent_sort" ON "access"."menus" USING btree ("parent_id","sort");--> statement-breakpoint
CREATE UNIQUE INDEX "packages_code_unique" ON "access"."packages" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "permissions_code_unique" ON "access"."permissions" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "roles_tenant_code_unique" ON "access"."roles" USING btree ("tenant_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_sub_unique" ON "access"."subjects" USING btree ("sub");--> statement-breakpoint
CREATE UNIQUE INDEX "user_roles_unique" ON "access"."user_roles" USING btree ("tenant_id","subject_id","role_id");
--> statement-breakpoint
COMMENT ON TABLE "access"."subjects" IS '客户端用户缓存。不存密码，成员是否生效以租户名册为准';
--> statement-breakpoint
COMMENT ON COLUMN "access"."subjects"."id" IS '用户 ID';
--> statement-breakpoint
COMMENT ON COLUMN "access"."subjects"."sub" IS 'Keycloak 用户标识';
--> statement-breakpoint
COMMENT ON COLUMN "access"."subjects"."display_name" IS '显示名。登录时从令牌刷新';
--> statement-breakpoint
COMMENT ON COLUMN "access"."subjects"."email" IS '邮箱缓存。改邮箱以 Keycloak 为准';
--> statement-breakpoint
COMMENT ON COLUMN "access"."subjects"."created_at" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."subjects"."updated_at" IS '最近一次登录刷新时间';
--> statement-breakpoint
COMMENT ON TABLE "access"."permissions" IS '权限点。编码对应菜单上的权限标识，也对应业务接口';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."id" IS '权限点 ID';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."code" IS '唯一编码，例如 wtb:scpMpsOverviewDetail.query';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."name" IS '界面上的名称';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."url" IS '业务接口地址。网关可按地址核对';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."service" IS '所属业务服务，例如作业台';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."description" IS '这个权限点允许做什么';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."created_at" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."updated_at" IS '最近修改时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."created_by" IS '创建人。对方被删除后置空';
--> statement-breakpoint
COMMENT ON COLUMN "access"."permissions"."updated_by" IS '最后修改人。对方被删除后置空';
--> statement-breakpoint
COMMENT ON TABLE "access"."menus" IS '客户端菜单。目录只分组，页面指向系统路由或已发布页面，按钮指向权限点';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."id" IS '菜单 ID';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."parent_id" IS '上级菜单。根目录为空。删除上级时，子菜单一并删除';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."type" IS 'directory 目录，page 页面，button 按钮';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."name" IS '菜单名称';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."icon" IS '图标名';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."sort" IS '同级排序，小的在前';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."visible" IS '是否在导航里显示。不影响已经授给角色的权限点';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."route" IS '系统页面的路由，例如角色管理。Studio 发布的页面不填这个';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."page_id" IS '已发布页面的 id。与 page-api 不做外键';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."permission_id" IS '权限标识。按钮必须有，页面可以有，目录没有';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."created_at" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."updated_at" IS '最近修改时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."created_by" IS '创建人。对方被删除后置空';
--> statement-breakpoint
COMMENT ON COLUMN "access"."menus"."updated_by" IS '最后修改人。对方被删除后置空';
--> statement-breakpoint
COMMENT ON TABLE "access"."packages" IS '租户套餐。一套可分配给租户的菜单组合';
--> statement-breakpoint
COMMENT ON COLUMN "access"."packages"."id" IS '套餐 ID';
--> statement-breakpoint
COMMENT ON COLUMN "access"."packages"."code" IS '套餐编号';
--> statement-breakpoint
COMMENT ON COLUMN "access"."packages"."name" IS '套餐名称';
--> statement-breakpoint
COMMENT ON COLUMN "access"."packages"."description" IS '套餐说明';
--> statement-breakpoint
COMMENT ON COLUMN "access"."packages"."status" IS 'active 可绑定；disabled 后该套餐下的权限检查拒绝';
--> statement-breakpoint
COMMENT ON COLUMN "access"."packages"."created_at" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."packages"."updated_at" IS '最近修改时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."packages"."created_by" IS '创建人。对方被删除后置空';
--> statement-breakpoint
COMMENT ON COLUMN "access"."packages"."updated_by" IS '最后修改人。对方被删除后置空';
--> statement-breakpoint
COMMENT ON TABLE "access"."package_menus" IS '套餐包含的菜单。目录、页面、按钮都按勾选结果各记一行';
--> statement-breakpoint
COMMENT ON COLUMN "access"."package_menus"."package_id" IS '套餐。删除套餐时，包含关系一并删除';
--> statement-breakpoint
COMMENT ON COLUMN "access"."package_menus"."menu_id" IS '菜单。删除菜单时，包含关系一并删除';
--> statement-breakpoint
COMMENT ON TABLE "access"."tenant_packages" IS '租户当前使用的套餐。一个租户一行';
--> statement-breakpoint
COMMENT ON COLUMN "access"."tenant_packages"."tenant_id" IS '租户 ID。来自租户名册，这里不做外键';
--> statement-breakpoint
COMMENT ON COLUMN "access"."tenant_packages"."package_id" IS '当前套餐。仍被租户使用时不能删除套餐';
--> statement-breakpoint
COMMENT ON COLUMN "access"."tenant_packages"."created_at" IS '绑定时间';
--> statement-breakpoint
COMMENT ON TABLE "access"."roles" IS '租户内角色。builtin 区分内置角色和自定义角色';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."id" IS '角色 ID';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."tenant_id" IS '所属租户';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."code" IS '角色标识，在同一个租户内唯一，例如 super_admin';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."name" IS '角色名称';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."builtin" IS '是否内置。内置角色由租户开通时写入';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."sort" IS '显示顺序，小的在前';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."description" IS '备注';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."status" IS 'active 参与权限检查；disabled 后这个角色不再生效';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."created_at" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."updated_at" IS '最近修改时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."created_by" IS '创建人。对方被删除后置空';
--> statement-breakpoint
COMMENT ON COLUMN "access"."roles"."updated_by" IS '最后修改人。对方被删除后置空';
--> statement-breakpoint
COMMENT ON TABLE "access"."role_menus" IS '角色勾选的菜单。保存时必须落在该租户套餐范围内';
--> statement-breakpoint
COMMENT ON COLUMN "access"."role_menus"."role_id" IS '角色。删除角色时，勾选一并删除';
--> statement-breakpoint
COMMENT ON COLUMN "access"."role_menus"."menu_id" IS '菜单。删除菜单时，勾选一并删除';
--> statement-breakpoint
COMMENT ON TABLE "access"."user_roles" IS '租户成员与角色的关系。角色的 tenant_id 必须和这里的 tenant_id 相同';
--> statement-breakpoint
COMMENT ON COLUMN "access"."user_roles"."id" IS '分配 ID';
--> statement-breakpoint
COMMENT ON COLUMN "access"."user_roles"."tenant_id" IS '租户。必须和角色上的租户相同';
--> statement-breakpoint
COMMENT ON COLUMN "access"."user_roles"."subject_id" IS '成员。删除用户缓存时，分配一并删除';
--> statement-breakpoint
COMMENT ON COLUMN "access"."user_roles"."role_id" IS '角色。删除角色时，分配一并删除';
--> statement-breakpoint
COMMENT ON COLUMN "access"."user_roles"."created_at" IS '分配时间';
--> statement-breakpoint
COMMENT ON COLUMN "access"."user_roles"."created_by" IS '谁分配的。对方被删除后置空';