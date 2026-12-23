# admin-api

业务服务 API。NestJS，默认端口 `4600`。

给 `admin-web` 做登录、回调、当前用户、菜单和退出。登录后按这个人已分配角色的租户进入。`/menus` 返回当前用户可进入的菜单。`/access` 先按权限码检查，再转到 `client-permission-api`，并把租户换成当前会话的租户。业务接口按表手写，物料走 `/materials`。Keycloak 通知退出后，这里的会话立刻失效。

业务数据在 PostgreSQL 数据库 `ai_admin_biz` 的 `biz` schema。业务模块放在 `src/modules/`，物料在 `src/modules/materials`。会话 Cookie 由 `@ai-admin/auth-kit` 密封。

响应信封是 `{ code, msg, data, requestId, requestTime }`。成功时 `code` 为 `0`，失败时 `code` 与 HTTP 状态码一致。

## 启动

```bash
docker compose up -d
cp apps/admin-api/.env.example apps/admin-api/.env
pnpm --dir apps/admin-api db:migrate
pnpm dev:client-permission
pnpm dev:admin-api
```

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 监听源码，端口 `4600` |
| `pnpm build` | 编译到 `dist/` |
| `pnpm start` | 运行编译结果 |
| `pnpm typecheck` | 类型检查 |
| `pnpm db:generate` | 根据 schema 生成迁移 |
| `pnpm db:migrate` | 执行 `drizzle/` 里的迁移 |

健康检查：`GET /health`。会检查 `client-permission-api` 和 Keycloak。不健康时返回 `503`。

`admin-web` 通过 Vite 把 `/api` 代理到本服务，所以开发时浏览器只访问 `5173`。

## 环境变量

见 `.env.example`。

| 变量 | 说明 |
| --- | --- |
| `PORT` | 默认 `4600` |
| `OIDC_*`、`APP_URL` | Keycloak 客户端 `admin-web`，回调写管理端地址 |
| `OIDC_INTERNAL_ISSUER` | 容器内部访问 Keycloak。本机开发可留空 |
| `SESSION_SECRET`、`SESSION_COOKIE` | 会话 Cookie。不要和 Studio 共用同一串密钥 |
| `DATABASE_URL` | `ai_admin_biz` |
| `CLIENT_PERMISSION_API_URL` | 默认 `http://127.0.0.1:4500` |
| `DEFAULT_TENANT_ID` | 用户属于多个租户时优先进入的租户 |
| `SESSION_REVOKE_FILE` | 已退出会话的作废记录 |
| `STUDIO_PROXY_TOKEN` | `page-api` 转发 Studio 预览业务接口时使用，需与 page-api 一致 |

## 接口

### 登录 `/auth`

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/auth/login` | 跳转 Keycloak |
| GET | `/auth/callback` | 登录回调，并选定租户 |
| POST | `/auth/logout` | 退出 |
| POST | `/auth/backchannel-logout` | Keycloak 后台退出通知 |

登录成功后，会话里会写入 `tenantId`。用户没有任何租户时拒绝进入。

### 当前用户 `/users`

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/users/profile` | 当前用户、租户和权限码 |

### 菜单 `/menus`

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/menus` | 当前用户在本租户可进入的菜单 |

### 物料 `/materials`

按当前登录租户读写 `biz.md_material`。列表查询参数是 `page`、`pageSize`，以及 `material`、`materialDesc`、`supplyUnitCode`、`materialType`、`planningMethod`、`buyerId`。请求和返回字段都用驼峰。列表返回 `{ list, total }`。

写入会检查编码格式、物料类型、计划方法，以及同一计划单元下编码是否重复。再订货计划必须填写采购员。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/materials` | 分页列表 |
| GET | `/materials/overview` | 按物料类型汇总当前租户的数量 |
| GET | `/materials/:id` | 详情 |
| POST | `/materials` | 新增 |
| POST | `/materials/:id/duplicate` | 复制一条物料，请求体是 `{ material, materialDesc? }` |
| PUT | `/materials/:id` | 修改 |
| DELETE | `/materials/:id` | 删除 |

表结构由 `drizzle/` 迁移创建。启动时如果当前租户还没有物料，会写入几条示例数据，方便试用。

### 接口目录 `/apis`

`GET /apis` 返回 Studio 可选的业务接口。目录从业务控制器的路由自动收集，控制器上用 `@BizApi("物料")` 标资源名。登录、菜单、权限这些平台接口不会出现在目录里。每条包含名称、方法、路径，以及页面规格里要写的 `url`（管理端地址，例如 `/api/materials`）。Studio 经 `page-api` 读取这份目录。

### 权限代理 `/access`

路径去掉 `/access` 后转发到 `client-permission-api`。查询参数和请求体里的 `tenantId`、路径里的 `tenants/current` 都会换成会话租户。写入时会带上当前用户的 `createdBySub`、`updatedBySub`。

| 路径前缀 | 读 | 写 |
| --- | --- | --- |
| `/permissions` | `access.permission.read` 或 `access.menu.write` | `access.permission.write` |
| `/menus` | `access.menu.read`、`access.role.read` 或 `access.role.write` | `access.menu.write` |
| `/packages`、`/tenants` | `access.package.read`、`access.role.read` 或 `access.role.write` | `access.package.write` |
| `/roles` | `access.role.read`、`access.user.read` 或 `access.user.write` | `access.role.write` |
| `/subjects`、`/user-roles` | `access.user.read` | `access.user.write` |

改角色或收回授权之前，会先确认这条数据属于当前租户。

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
