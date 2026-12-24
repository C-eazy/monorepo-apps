---
name: nestjs-table-comments
description: Writes PostgreSQL table creation and migration SQL for the NestJS apps with required table and column comments. Use when creating or altering tables, writing Drizzle schema or drizzle/*.sql, adding columns, or when the user mentions 建表, 迁移, 表字段, or 注释.
---

# NestJS 建表注释

适用于 `admin-api`、`page-api`、`permission-api`、`client-permission-api`。表结构由各服务的 `src/database/schema.ts` 和 `drizzle/*.sql` 维护。

建表脚本里，表字段必须要有注释。

## 规则

- 每张新建表都要有 `COMMENT ON TABLE`
- 每个字段都要有 `COMMENT ON COLUMN`，包括主键、外键、默认字段、后加字段
- 注释用中文，写清含义、取值和空值代表什么
- `drizzle-kit generate` 不会生成注释，生成 SQL 后必须手补
- `schema.ts` 里对应字段旁保留同样含义的中文注释
- 已执行过的旧迁移不要改；缺注释时新增一份迁移补 `COMMENT ON`

服务和 schema：

| 服务 | schema | 迁移目录 |
| --- | --- | --- |
| `admin-api` | `biz` | `apps/admin-api/drizzle/` |
| `page-api` | `studio` | `apps/page-api/drizzle/` |
| `permission-api` | `iam` | `apps/permission-api/drizzle/` |
| `client-permission-api` | `access` | `apps/client-permission-api/drizzle/` |

## 步骤

1. 改对应服务的 `src/database/schema.ts`
2. 在该服务目录执行 `pnpm db:generate`
3. 打开新生成的 `drizzle/*.sql`，在建表或加字段语句后补注释
4. 运行检查：

```bash
node .cursor/skills/nestjs-table-comments/scripts/check-column-comments.mjs
```

5. 检查通过后再执行 `pnpm db:migrate`

## 写法

```sql
CREATE TABLE "biz"."md_material" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"material" varchar(60) NOT NULL,
	"creation_date" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
COMMENT ON TABLE "biz"."md_material" IS '物料主数据。按租户隔离';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."id" IS '物料 ID';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."material" IS '物料编码';
--> statement-breakpoint
COMMENT ON COLUMN "biz"."md_material"."creation_date" IS '创建时间';
```

后加字段：

```sql
ALTER TABLE "studio"."page_templates" ADD COLUMN "published_version" integer;
--> statement-breakpoint
COMMENT ON COLUMN "studio"."page_templates"."published_version" IS '已发布版本号。为空表示尚未发布，新建页面只能套用这个版本';
```

参考现有写法：`apps/page-api/drizzle/0000_studio_pages.sql`、`apps/permission-api/drizzle/0000_iam_init.sql`、`apps/client-permission-api/drizzle/0000_access_init.sql`。
