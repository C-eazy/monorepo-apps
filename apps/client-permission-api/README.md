# client-permission-api

业务后台权限服务。NestJS + Drizzle，默认端口 `4500`。数据在 PostgreSQL 数据库 `ai_admin_access` 的 `access` schema。权限模块放在 `src/modules/access`。

管的是「登录业务后台之后能做什么」：按租户维护用户、角色、权限点、菜单、权限包，以及当前用户的菜单和鉴权。本服务自己不提供登录。`admin-web` 不直连它，由 `admin-api` 的 `/access` 代理过来，租户和操作人从登录会话里取。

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

健康检查：`GET /health`。会检查数据库。不健康时返回 `503`。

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

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/checks` | 检查用户在某租户是否有某权限码 |
| GET | `/users/profile/access` | 当前用户在某租户的菜单和权限码 |
| GET | `/users/profile/menus` | 当前用户在某租户可进入的菜单 |
| GET / PUT | `/subjects`、`/subjects/:sub` | 用户。列表带 `page` 或 `pageSize` 时返回 `{ items, total, page, pageSize }` |
| GET | `/subjects/:sub/tenants` | 用户所属租户 |
| GET / POST / PUT / DELETE | `/permissions` | 权限点。列表带 `page` 或 `pageSize` 时分页，名称、编码、url 可筛选 |
| GET / POST / PUT / DELETE | `/menus` | 菜单。树状结构，列表一次返回全部 |
| GET / POST / PUT / DELETE | `/packages` | 套餐。列表带 `page` 或 `pageSize` 时分页 |
| GET / PUT | `/packages/:id/menus` | 套餐菜单 |
| GET | `/tenants` | 已绑定套餐的租户 |
| GET / PUT | `/tenants/:tenantId/package` | 租户套餐 |
| GET / POST / PUT / DELETE | `/roles` | 角色，列表要带 `tenantId`。带 `page` 或 `pageSize` 时分页 |
| PUT | `/roles/:id/menus` | 角色菜单 |
| GET / POST / DELETE | `/userRoles` | 用户角色分配 |

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
