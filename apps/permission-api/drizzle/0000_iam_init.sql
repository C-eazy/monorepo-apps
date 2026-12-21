CREATE SCHEMA "iam";
--> statement-breakpoint
CREATE TYPE "iam"."subject_status" AS ENUM('active', 'disabled');--> statement-breakpoint
CREATE TABLE "iam"."grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"resource_type" varchar(32) NOT NULL,
	"resource_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "grants_resource_type_check" CHECK ("iam"."grants"."resource_type" in ('platform', 'page', 'template')),
	CONSTRAINT "grants_platform_has_no_resource" CHECK ("iam"."grants"."resource_type" <> 'platform' or "iam"."grants"."resource_id" is null)
);
--> statement-breakpoint
CREATE TABLE "iam"."permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(64) NOT NULL,
	"name" varchar(255) NOT NULL,
	"resource_type" varchar(32) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	CONSTRAINT "permissions_resource_type_check" CHECK ("iam"."permissions"."resource_type" in ('page', 'template', 'agent', 'iam'))
);
--> statement-breakpoint
CREATE TABLE "iam"."role_permissions" (
	"role_id" uuid NOT NULL,
	"permission_id" uuid NOT NULL,
	CONSTRAINT "role_permissions_role_id_permission_id_pk" PRIMARY KEY("role_id","permission_id")
);
--> statement-breakpoint
CREATE TABLE "iam"."roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(64) NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"builtin" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "iam"."subjects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sub" varchar(64) NOT NULL,
	"display_name" varchar(255) DEFAULT '' NOT NULL,
	"email" varchar(255),
	"status" "iam"."subject_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "iam"."grants" ADD CONSTRAINT "grants_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "iam"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iam"."grants" ADD CONSTRAINT "grants_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "iam"."roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iam"."grants" ADD CONSTRAINT "grants_created_by_subjects_id_fk" FOREIGN KEY ("created_by") REFERENCES "iam"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iam"."role_permissions" ADD CONSTRAINT "role_permissions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "iam"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iam"."role_permissions" ADD CONSTRAINT "role_permissions_permission_id_permissions_id_fk" FOREIGN KEY ("permission_id") REFERENCES "iam"."permissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "grants_global_unique" ON "iam"."grants" USING btree ("subject_id","role_id","resource_type") WHERE "iam"."grants"."resource_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "grants_resource_unique" ON "iam"."grants" USING btree ("subject_id","role_id","resource_type","resource_id") WHERE "iam"."grants"."resource_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "permissions_key_unique" ON "iam"."permissions" USING btree ("key");--> statement-breakpoint
CREATE UNIQUE INDEX "roles_key_unique" ON "iam"."roles" USING btree ("key");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_sub_unique" ON "iam"."subjects" USING btree ("sub");
--> statement-breakpoint
COMMENT ON TABLE "iam"."subjects" IS '平台用户。只缓存 Keycloak 的用户标识，不存密码';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."subjects"."id" IS '用户 ID';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."subjects"."sub" IS 'Keycloak 用户标识。第一次登录写入';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."subjects"."display_name" IS '显示名。登录时从令牌刷新';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."subjects"."email" IS '邮箱缓存。改邮箱以 Keycloak 为准';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."subjects"."status" IS 'active 可访问；disabled 后所有权限检查拒绝';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."subjects"."created_at" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."subjects"."updated_at" IS '最近一次登录刷新时间';
--> statement-breakpoint
COMMENT ON TABLE "iam"."roles" IS '角色。内置 viewer、editor、publisher、admin';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."roles"."id" IS '角色 ID';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."roles"."key" IS '稳定标识，例如 editor';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."roles"."name" IS '界面上的角色名';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."roles"."description" IS '这个角色负责什么';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."roles"."builtin" IS '内置角色为 true，不能删除';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."roles"."created_at" IS '创建时间';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."roles"."updated_at" IS '修改时间';
--> statement-breakpoint
COMMENT ON TABLE "iam"."permissions" IS '动作。角色通过 role_permissions 引用这些动作';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."permissions"."id" IS '权限 ID';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."permissions"."key" IS '动作标识，例如 page.write、agent.generate';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."permissions"."name" IS '界面上的权限名';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."permissions"."resource_type" IS '动作所属类型：page、template、agent、iam';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."permissions"."description" IS '这个动作允许改什么';
--> statement-breakpoint
COMMENT ON TABLE "iam"."role_permissions" IS '角色拥有的动作';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."role_permissions"."role_id" IS '角色。删除角色时，关联一起删除';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."role_permissions"."permission_id" IS '动作。删除动作时，关联一起删除';
--> statement-breakpoint
COMMENT ON TABLE "iam"."grants" IS '把角色授给某人。资源为空表示这一类全部，platform 表示整个平台';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."grants"."id" IS '授权 ID';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."grants"."subject_id" IS '被授权的人。删除用户时，授权一起删除';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."grants"."role_id" IS '授出的角色。角色还被引用时不能删除';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."grants"."resource_type" IS 'platform、page 或 template';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."grants"."resource_id" IS '页面或模板 ID。为空表示该类型下的全部资源';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."grants"."created_at" IS '授权时间';
--> statement-breakpoint
COMMENT ON COLUMN "iam"."grants"."created_by" IS '谁授的。对方被删除后置空';