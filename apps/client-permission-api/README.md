# client-permission-api

业务后台权限服务。NestJS + Drizzle，默认端口 `4500`。数据在 PostgreSQL 数据库 `ai_admin_access` 的 `access` schema。权限模块放在 `src/modules/access`。

管的是「登录业务后台之后能做什么」：按租户维护用户、角色、权限点、菜单、权限包，以及当前用户的菜单和鉴权。本服务自己不提供登录。`admin-web` 不直连它，由 `admin-api` 的 `/access` 代理过来，租户和操作人从登录会话里取。`admin-api` 做菜单和权限码检查时，也直接调用这里。

具体路径、请求体和字段以 `GET /docs` 为准。本文只写公共规则。

响应信封是 `{ code, msg, data, requestId, requestTime }`。成功时 `code` 为 `0`，失败时 `code` 与 HTTP 状态码一致。

## 启动

```bash
docker compose up -d
cp apps/client-permission-api/.env.example apps/client-permission-api/.env
pnpm --dir apps/client-permission-api db:migrate
pnpm dev:client-permission
```

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 监听源码，端口 `4500` |
| `pnpm build` | 编译到 `dist/` |
| `pnpm start` | 运行编译结果 |
| `pnpm typecheck` | 类型检查 |
| `pnpm db:generate` | 根据 schema 生成迁移 |
| `pnpm db:migrate` | 执行 `drizzle/` 里的迁移 |

健康检查：`GET /health`。会检查数据库。不健康时返回 `503`。接口文档在 `http://127.0.0.1:4500/docs`。

## 环境变量

见 `.env.example`。

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | `ai_admin_access` |
| `PORT` | 默认 `4500` |
| `ACCESS_BOOTSTRAP_SUB` | 启动时放进默认租户的 Keycloak 用户 |
| `ACCESS_BOOTSTRAP_NAME` | 引导管理员显示名 |
| `ACCESS_BOOTSTRAP_TENANT_ID` | 默认租户 ID |

引导管理员要生效，该租户需要已经绑定套餐。启动时会写入管理端自己的 `access.*` 权限点、权限配置菜单，以及默认租户里的权限管理员角色。

## 命名

- 接口路径每一段用驼峰：`userRoles`、`tenantId`。单段单词保持原样：`menus`、`roles`
- 请求和返回字段用驼峰
- 目录名、文件名用短横线
- 表名、字段名用下划线：`user_roles`、`tenant_packages`

## 数据

| 表 | 内容 |
| --- | --- |
| `subjects` | 用户 |
| `permissions` | 权限点 |
| `menus` | 目录、页面、按钮 |
| `packages` / `package_menus` | 套餐及其菜单 |
| `tenant_packages` | 租户绑定的套餐 |
| `roles` / `role_menus` | 租户角色及其菜单 |
| `user_roles` | 用户在某个租户下的角色 |

管理端权限码：

| 权限码 | 含义 |
| --- | --- |
| `access.menu.read` / `access.menu.write` | 菜单 |
| `access.permission.read` / `access.permission.write` | 权限点 |
| `access.package.read` / `access.package.write` | 套餐 |
| `access.role.read` / `access.role.write` | 角色 |
| `access.user.read` / `access.user.write` | 用户授权 |

这些权限点要挂在菜单上，并且出现在租户套餐和角色里，检查时才会通过。

## 租户

角色、用户授权、当前用户菜单都按租户隔离。角色列表和用户角色列表必须带 `tenantId`。

用户能进入哪些租户，由该用户在各租户下的角色决定。租户要先绑定套餐，套餐里的菜单才是这个租户能分配的上限。

`admin-api` 代理过来时，会把 `tenantId` 换成当前会话租户。本服务仍按请求里的租户读写，不要在这里猜登录人。

## 列表

用户、权限点、套餐、角色列表带 `page` 或 `pageSize` 时分页，返回 `{ items, total, page, pageSize }`。`page` 从 1 开始，`pageSize` 最大 100。不带分页参数时返回全部。

菜单是树，一次返回全部。

文本筛选按模糊匹配，例如账号、昵称、权限点名称、编码、url、套餐名、角色名。

## 鉴权

检查按用户、租户和权限码进行。也可以按接口地址检查。`code` 和 `url` 至少传一个。

当前用户在某租户的菜单和权限码，由角色、套餐和菜单共同决定。没有角色、租户未绑套餐、或菜单不在套餐内时，进不了对应页面。

本服务不校验调用方会话。只允许 `admin-api` 在内网访问，不要直接暴露给浏览器。

## 建表

改 `src/database/schema.ts`，在本目录执行 `pnpm db:generate`，再手补中文注释后执行 `pnpm db:migrate`。

- 每张新建表都要有 `COMMENT ON TABLE`
- 每个字段都要有 `COMMENT ON COLUMN`
- `schema.ts` 字段旁保留同样含义的中文注释
- 已执行过的旧迁移不要改

检查：

```bash
node .cursor/skills/nestjs-table-comments/scripts/check-column-comments.mjs
node .cursor/skills/nestjs-api-paths/scripts/check-api-paths.mjs
```

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
