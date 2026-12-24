# admin-api

业务服务 API。NestJS，默认端口 `4600`。

给 `admin-web` 做登录、回调、当前用户、菜单和退出。登录后按这个人已分配角色的租户进入。`/menus` 返回当前用户可进入的菜单。`/access` 先按权限码检查，再转到 `client-permission-api`，并把租户换成当前会话的租户。业务接口按表手写，物料走 `/materials`，供应中心走 `/supplyCenters`。Keycloak 通知退出后，这里的会话立刻失效。

业务数据在 PostgreSQL 数据库 `ai_admin_biz` 的 `biz` schema。业务模块放在 `src/modules/`，物料在 `src/modules/materials`，供应中心在 `src/modules/supply-centers`。会话 Cookie 由 `@ai-admin/auth-kit` 密封。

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
| GET | `/users/accounts` | 需 `access.user.read`，仅平台账号管理员返回完整目录 |
| POST | `/users/members` | 按登录名登记已有账号，需 `access.user.write`，另行分配租户角色 |
| POST | `/users/accounts` | 创建平台账号，设置首次登录必须修改的临时密码，登记到管理端 |
| PATCH | `/users/accounts/:sub` | 全局启停，影响两个应用；停用时请求 Keycloak 注销 |

平台账号管理员必须同时具备 `access.user.write` 和 `ACCOUNT_ADMIN_SUBS` 白名单资格。白名单为逗号分隔的用户 sub，与 page-api 保持一致。生产配置 `DIRECTORY_CLIENT_ID` 和 `DIRECTORY_CLIENT_SECRET`，使用当前 realm 的专用服务账号，授予 realm-management 的 manage-users。仅本地开发可用 `KEYCLOAK_ADMIN_USERNAME`、`KEYCLOAK_ADMIN_PASSWORD`。账号接口只接受管理端会话。

### 菜单 `/menus`

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/menus` | 当前用户在本租户可进入的菜单 |

### 物料 `/materials`

按当前登录租户读写 `biz.md_material`。列表走 `POST /materials/query`，请求体里放分页和筛选条件。文本字段单选模糊匹配，同名加 `List` 的数组精确多选；时间字段用 `Start` 和 `End`。例如 `material`、`materialList`、`creationDateStart`、`creationDateEnd`。请求和返回字段都用驼峰。列表返回 `{ list, total, page, pageSize }`。新业务表用 `@ListQuery` 声明可搜字段即可复用同一套条件。搜索栏下拉要单独取一两个字段时，再加 `@UseFieldList`，请求体传 `useFieldList`，例如 `["material","materialDesc"]`，结果按这些字段去重。只传 `useFieldList` 时每页默认 100 条。

增删改默认按 `{ list }` 批量提交，一条也放在 `list` 里。`POST /materials` 的 `list` 是完整物料；`PUT /materials` 的每条必须带 `id`，其余字段只传要改的；`DELETE /materials` 的 `list` 是编号。一次最多 500 条，空列表拒绝，整批同一事务，有一条失败则整批回滚。成功返回 `{ list, total }`。新业务表用 `@BatchWrite` 和 `batchBodySchema` 复用同一套约定。

写入会检查编码格式、物料类型、计划方法，以及同一计划单元下编码是否重复。再订货计划必须填写采购员。列表还可按英文描述、计划员、来源模式、状态、分类、关键物料标识等字段筛选。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/materials/query` | 分页列表。带 `useFieldList` 时按指定字段去重，给下拉用 |
| GET | `/materials/overview` | 按物料类型汇总当前租户的数量 |
| GET | `/materials/:id` | 详情 |
| POST | `/materials` | 批量新增，请求体 `{ list: [物料] }` |
| POST | `/materials/:id/duplicate` | 复制一条物料，请求体是 `{ material, materialDesc? }` |
| PUT | `/materials` | 批量修改，请求体 `{ list: [{ id, ... }] }` |
| DELETE | `/materials` | 批量删除，请求体 `{ list: [编号] }` |

表结构由 `drizzle/` 迁移创建。启动时如果当前租户还没有物料，会写入几条示例数据，方便试用。

### 供应中心 `/supplyCenters`

按当前登录租户读写 `biz.md_supply_center`。列表走 `POST /supplyCenters/query`，约定与物料列表相同。默认只返回未删除数据；请求体带 `deleteFlag` 时可查已删除记录。日期字段用 `effectiveStartDateStart`、`effectiveStartDateEnd` 这种起止条件。层次路径按上级自动生成。删除只打删除标识，存在未删除下级时拒绝。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/supplyCenters/query` | 分页列表。带 `useFieldList` 时按指定字段去重 |
| GET | `/supplyCenters/:id` | 详情 |
| POST | `/supplyCenters` | 批量新增，请求体 `{ list: [供应中心] }` |
| PUT | `/supplyCenters` | 批量修改，请求体 `{ list: [{ id, ... }] }` |
| DELETE | `/supplyCenters` | 批量删除，请求体 `{ list: [编号] }` |

启动时如果当前租户还没有供应中心，会写入几条带上下级关系的示例数据。

### 接口目录 `/apis`

`GET /apis` 返回 Studio 可选的业务接口。目录从业务控制器的路由自动收集，控制器上用 `@BizApi("物料")` 标资源名。登录、菜单、权限这些平台接口不会出现在目录里。每条包含名称、方法、路径，以及页面规格里要写的 `url`（管理端地址，例如 `/api/materials/query`）。列表接口带 `@ListQuery` 时还会返回 `fields`，每项包含 `name`、`label`、`type`。带 `@UseFieldList` 时返回 `useFieldList: true`，Studio 搜索项可以据此配置返回字段和搜索字段。Studio 经 `page-api` 读取这份目录。

### 权限代理 `/access`

路径去掉 `/access` 后转发到 `client-permission-api`。查询参数和请求体里的 `tenantId`、路径里的 `tenants/current` 都会换成会话租户。写入时会带上当前用户的 `createdBySub`、`updatedBySub`。

| 路径前缀 | 读 | 写 |
| --- | --- | --- |
| `/permissions` | `access.permission.read` 或 `access.menu.write` | `access.permission.write` |
| `/menus` | `access.menu.read`、`access.role.read` 或 `access.role.write` | `access.menu.write` |
| `/packages`、`/tenants` | `access.package.read`、`access.role.read` 或 `access.role.write` | `access.package.write` |
| `/roles` | `access.role.read`、`access.user.read` 或 `access.user.write` | `access.role.write` |
| `/subjects`、`/userRoles` | `access.user.read` | `access.user.write` |

改角色或收回授权之前，会先确认这条数据属于当前租户。权限点、套餐、角色、用户列表带 `page` 或 `pageSize` 时按页返回；菜单树仍一次返回全部。

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
