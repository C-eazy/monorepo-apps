import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const iam = pgSchema("iam");

export const subjectStatus = iam.enum("subject_status", ["active", "disabled"]);

export const subjects = iam.table(
  "subjects",
  {
    // 用户 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // Keycloak 用户标识。第一次登录写入
    sub: varchar("sub", { length: 64 }).notNull(),
    // 显示名。登录时从令牌刷新
    displayName: varchar("display_name", { length: 255 }).notNull().default(""),
    // 邮箱缓存。改邮箱以 Keycloak 为准
    email: varchar("email", { length: 255 }),
    // active 可访问；disabled 后所有权限检查拒绝
    status: subjectStatus("status").notNull().default("active"),
    // 创建时间
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // 最近一次登录刷新时间
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("subjects_sub_unique").on(table.sub)],
);

export const roles = iam.table(
  "roles",
  {
    // 角色 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 稳定标识，例如 editor
    key: varchar("key", { length: 64 }).notNull(),
    // 界面上的角色名
    name: varchar("name", { length: 255 }).notNull(),
    // 这个角色负责什么
    description: text("description").notNull().default(""),
    // 内置角色为 true，不能删除
    builtin: boolean("builtin").notNull().default(false),
    // 创建时间
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // 修改时间
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("roles_key_unique").on(table.key)],
);

export const permissions = iam.table(
  "permissions",
  {
    // 权限 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 动作标识，例如 page.write、agent.generate
    key: varchar("key", { length: 64 }).notNull(),
    // 界面上的权限名
    name: varchar("name", { length: 255 }).notNull(),
    // 动作所属类型：page、template、agent、iam
    resourceType: varchar("resource_type", { length: 32 }).notNull(),
    // 这个动作允许改什么
    description: text("description").notNull().default(""),
  },
  (table) => [
    uniqueIndex("permissions_key_unique").on(table.key),
    check("permissions_resource_type_check", sql`${table.resourceType} in ('page', 'template', 'agent', 'iam')`),
  ],
);

export const rolePermissions = iam.table(
  "role_permissions",
  {
    // 角色。删除角色时，关联一起删除
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    // 动作。删除动作时，关联一起删除
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.roleId, table.permissionId] })],
);

export const grants = iam.table(
  "grants",
  {
    // 授权 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 被授权的人。删除用户时，授权一起删除
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    // 授出的角色。角色还被引用时不能删除
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    // platform、page 或 template
    resourceType: varchar("resource_type", { length: 32 }).notNull(),
    // 页面或模板 ID。为空表示该类型下的全部资源
    resourceId: uuid("resource_id"),
    // 授权时间
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // 谁授的。对方被删除后置空
    createdBy: uuid("created_by").references(() => subjects.id, { onDelete: "set null" }),
  },
  (table) => [
    uniqueIndex("grants_global_unique").on(table.subjectId, table.roleId, table.resourceType).where(sql`${table.resourceId} is null`),
    uniqueIndex("grants_resource_unique")
      .on(table.subjectId, table.roleId, table.resourceType, table.resourceId)
      .where(sql`${table.resourceId} is not null`),
    check("grants_resource_type_check", sql`${table.resourceType} in ('platform', 'page', 'template')`),
    check("grants_platform_has_no_resource", sql`${table.resourceType} <> 'platform' or ${table.resourceId} is null`),
  ],
);
