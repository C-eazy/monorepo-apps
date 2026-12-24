import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const access = pgSchema("access");

export const menuType = access.enum("menu_type", ["directory", "page", "button"]);
export const recordStatus = access.enum("record_status", ["active", "disabled"]);

export const subjects = access.table(
  "subjects",
  {
    // 用户 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // Keycloak 用户标识
    sub: varchar("sub", { length: 64 }).notNull(),
    // 显示名。登录时从令牌刷新
    displayName: varchar("display_name", { length: 255 }).notNull().default(""),
    // 邮箱缓存。改邮箱以 Keycloak 为准
    email: varchar("email", { length: 255 }),
    // 创建时间
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // 最近一次登录刷新时间
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("subjects_sub_unique").on(table.sub)],
);

export const permissions = access.table(
  "permissions",
  {
    // 权限点 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 唯一编码，例如 wtb:scpMpsOverviewDetail.query
    code: varchar("code", { length: 128 }).notNull(),
    // 界面上的名称
    name: varchar("name", { length: 255 }).notNull(),
    // 业务接口地址。网关可按地址核对
    url: varchar("url", { length: 512 }),
    // 所属业务服务，例如作业台
    service: varchar("service", { length: 64 }).notNull().default(""),
    // 这个权限点允许做什么
    description: text("description").notNull().default(""),
    // 创建时间
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // 最近修改时间
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    // 创建人。对方被删除后置空
    createdBy: uuid("created_by").references(() => subjects.id, { onDelete: "set null" }),
    // 最后修改人。对方被删除后置空
    updatedBy: uuid("updated_by").references(() => subjects.id, { onDelete: "set null" }),
  },
  (table) => [uniqueIndex("permissions_code_unique").on(table.code)],
);

export const menus = access.table(
  "menus",
  {
    // 菜单 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 上级菜单。根目录为空。删除上级时，子菜单一并删除
    parentId: uuid("parent_id").references((): AnyPgColumn => menus.id, { onDelete: "cascade" }),
    // directory 目录，page 页面，button 按钮
    type: menuType("type").notNull(),
    // 菜单名称
    name: varchar("name", { length: 255 }).notNull(),
    // 图标名
    icon: varchar("icon", { length: 64 }).notNull().default(""),
    // 同级排序，小的在前
    sort: integer("sort").notNull().default(0),
    // 是否在导航里显示。不影响已经授给角色的权限点
    visible: boolean("visible").notNull().default(true),
    // 系统页面的路由，例如角色管理。Studio 发布的页面用页面 key
    route: varchar("route", { length: 255 }),
    // 已发布页面的 id。与 page-api 不做外键。同一个页面只挂一条菜单
    pageId: uuid("page_id"),
    // 权限标识。按钮必须有，页面可以有，目录没有
    permissionId: uuid("permission_id").references(() => permissions.id, { onDelete: "restrict" }),
    // 创建时间
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // 最近修改时间
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    // 创建人
    createdBy: uuid("created_by").references(() => subjects.id, { onDelete: "set null" }),
    // 最后修改人
    updatedBy: uuid("updated_by").references(() => subjects.id, { onDelete: "set null" }),
  },
  (table) => [
    index("menus_parent_sort").on(table.parentId, table.sort),
    uniqueIndex("menus_page_id_unique").on(table.pageId).where(sql`${table.pageId} is not null`),
    check(
      "menus_shape_check",
      sql`(
        (${table.type} = 'directory' and ${table.pageId} is null and ${table.permissionId} is null and ${table.route} is null)
        or (${table.type} = 'page' and (${table.pageId} is not null or ${table.route} is not null))
        or (${table.type} = 'button' and ${table.parentId} is not null and ${table.permissionId} is not null and ${table.pageId} is null and ${table.route} is null)
      )`,
    ),
  ],
);

export const packages = access.table(
  "packages",
  {
    // 套餐 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 套餐编号
    code: varchar("code", { length: 64 }).notNull(),
    // 套餐名称
    name: varchar("name", { length: 255 }).notNull(),
    // 套餐说明
    description: text("description").notNull().default(""),
    // active 可绑定；disabled 后该套餐下的权限检查拒绝
    status: recordStatus("status").notNull().default("active"),
    // 创建时间
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // 最近修改时间
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    // 创建人
    createdBy: uuid("created_by").references(() => subjects.id, { onDelete: "set null" }),
    // 最后修改人
    updatedBy: uuid("updated_by").references(() => subjects.id, { onDelete: "set null" }),
  },
  (table) => [uniqueIndex("packages_code_unique").on(table.code)],
);

export const packageMenus = access.table(
  "package_menus",
  {
    // 套餐。删除套餐时，包含关系一并删除
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    // 菜单。删除菜单时，包含关系一并删除
    menuId: uuid("menu_id")
      .notNull()
      .references(() => menus.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.packageId, table.menuId] })],
);

export const tenantPackages = access.table("tenant_packages", {
  // 租户 ID。来自租户名册，这里不做外键
  tenantId: uuid("tenant_id").primaryKey(),
  // 当前套餐。仍被租户使用时不能删除套餐
  packageId: uuid("package_id")
    .notNull()
    .references(() => packages.id, { onDelete: "restrict" }),
  // 绑定时间
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const roles = access.table(
  "roles",
  {
    // 角色 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 所属租户
    tenantId: uuid("tenant_id").notNull(),
    // 角色标识，在同一个租户内唯一，例如 super_admin
    code: varchar("code", { length: 64 }).notNull(),
    // 角色名称
    name: varchar("name", { length: 255 }).notNull(),
    // 是否内置。内置角色由租户开通时写入
    builtin: boolean("builtin").notNull().default(false),
    // 显示顺序，小的在前
    sort: integer("sort").notNull().default(0),
    // 备注
    description: text("description").notNull().default(""),
    // active 参与权限检查；disabled 后这个角色不再生效
    status: recordStatus("status").notNull().default("active"),
    // 创建时间
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // 最近修改时间
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    // 创建人
    createdBy: uuid("created_by").references(() => subjects.id, { onDelete: "set null" }),
    // 最后修改人
    updatedBy: uuid("updated_by").references(() => subjects.id, { onDelete: "set null" }),
  },
  (table) => [uniqueIndex("roles_tenant_code_unique").on(table.tenantId, table.code)],
);

export const roleMenus = access.table(
  "role_menus",
  {
    // 角色。删除角色时，勾选一并删除
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    // 菜单。删除菜单时，勾选一并删除
    menuId: uuid("menu_id")
      .notNull()
      .references(() => menus.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.roleId, table.menuId] })],
);

export const userRoles = access.table(
  "user_roles",
  {
    // 分配 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 租户。必须和角色上的租户相同
    tenantId: uuid("tenant_id").notNull(),
    // 成员。删除用户缓存时，分配一并删除
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    // 角色。删除角色时，分配一并删除
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    // 分配时间
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // 谁分配的
    createdBy: uuid("created_by").references(() => subjects.id, { onDelete: "set null" }),
  },
  (table) => [uniqueIndex("user_roles_unique").on(table.tenantId, table.subjectId, table.roleId)],
);
