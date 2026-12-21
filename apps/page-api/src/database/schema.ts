import type { Spec } from "@ai-admin/page-schema";
import {
  integer,
  jsonb,
  pgSchema,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  boolean,
  text,
} from "drizzle-orm/pg-core";

export const studio = pgSchema("studio");

export const pageStatus = studio.enum("page_status", ["draft", "published"]);

export type TemplateSlot = {
  // 槽位标识。套用模板后按这个 key 找到对应组件，例如 search、list
  key: string;
  // 模板 schema 里的组件 id。套用时会换成新页面的组件 id
  nodeId: string;
  // 新建页面向导里展示的名称
  label: string;
};

export const pageTemplates = studio.table(
  "page_templates",
  {
    // 模板 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 稳定标识。内置模板按这个标识跳过重复写入，例如 list-search
    key: varchar("key", { length: 64 }).notNull(),
    // 模板名称。新建页面时下拉里显示这个名字
    name: varchar("name", { length: 255 }).notNull(),
    // 模板说明。说明这块模板适合什么页面
    description: text("description").notNull().default(""),
    // 模板分类。当前用 list，后面可以加 form、detail
    category: varchar("category", { length: 32 }).notNull(),
    // 整份模板 schema。结构和页面一样，包含根节点、组件、数据源和事件
    schema: jsonb("schema").$type<Spec>().notNull(),
    // 可替换槽位。只记录 key、组件 id 和展示名，不另建槽位表
    slots: jsonb("slots").$type<TemplateSlot[]>().notNull().default([]),
    // 是否内置。内置模板由代码写入，已存在同 key 时不再覆盖
    builtin: boolean("builtin").notNull().default(false),
    // 草稿或已发布。新建页面只能选用已发布模板
    status: pageStatus("status").notNull().default("draft"),
    // 当前模板版本号，从 1 开始。每次保存模板加 1
    version: integer("version").notNull().default(1),
    // 已发布版本号。为空表示尚未发布，新建页面只能套用这个版本
    publishedVersion: integer("published_version"),
    // 创建时间
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    // 最近一次保存模板的时间
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("page_templates_key_unique").on(table.key)],
);

export const pageTemplateVersions = studio.table(
  "page_template_versions",
  {
    // 模板快照 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 所属模板。删除模板时，快照一并删除
    templateId: uuid("template_id")
      .notNull()
      .references(() => pageTemplates.id, { onDelete: "cascade" }),
    // 快照版本号。同一模板内唯一
    version: integer("version").notNull(),
    // 该版本的完整模板 schema。已套用的页面记的是这个版本，之后改模板不会改旧页面
    schema: jsonb("schema").$type<Spec>().notNull(),
    // 该版本的槽位。和 schema 一起冻结
    slots: jsonb("slots").$type<TemplateSlot[]>().notNull().default([]),
    // 这份快照写入的时间
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("page_template_version_unique").on(
      table.templateId,
      table.version,
    ),
  ],
);

export const pages = studio.table(
  "pages",
  {
    // 页面 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 稳定标识。Studio 和后台按这个标识打开页面
    key: varchar("key", { length: 64 }).notNull(),
    // 页面名称。取 schema 里第一个标题的文字，没有标题时用根节点 id
    name: varchar("name", { length: 255 }).notNull(),
    // 整份页面 schema，包含根节点、组件、数据源、状态和事件。保存的是最新草稿
    schema: jsonb("schema").$type<Spec>().notNull(),
    // 草稿或已发布。再次保存时，当前版本可以超前于已发布版本
    status: pageStatus("status").notNull().default("draft"),
    // 当前版本号，从 1 开始。每次保存加 1
    version: integer("version").notNull().default(1),
    // 已发布版本号。为空表示尚未发布，后台读取该版本的快照
    publishedVersion: integer("published_version"),
    // 创建时间
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    // 最近一次保存时间
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    // 来源模板。为空表示空白页创建。删除模板时置空，页面内容保留
    templateId: uuid("template_id").references(() => pageTemplates.id, { onDelete: "set null" }),
    // 套用时的模板版本号。为空表示不是从模板创建的
    templateVersion: integer("template_version"),
  },
  (table) => [uniqueIndex("pages_key_unique").on(table.key)],
);

export const pageVersions = studio.table(
  "page_versions",
  {
    // 快照 ID
    id: uuid("id").defaultRandom().primaryKey(),
    // 所属页面。删除页面时，快照一并删除
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    // 快照版本号。同一页面内唯一
    version: integer("version").notNull(),
    // 该版本的完整页面 schema
    schema: jsonb("schema").$type<Spec>().notNull(),
    // 这份快照写入的时间
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("page_version_unique").on(table.pageId, table.version),
  ],
);
