# admin-api

业务服务 API。NestJS，默认端口 `4600`。

给 `admin-web` 做登录、当前用户、菜单和退出。登录后按这个人已分配角色的租户进入。`/access` 先按权限码检查，再转到 `client-permission-api`，租户换成当前会话的租户。业务数据按表手写模块，放在 `src/modules/`。`/apis` 从带 `@BizApi` 的控制器收集业务接口，供 Studio 选择。Keycloak 通知退出后，这里的会话立刻失效。

具体路径、请求体和字段以 `GET /docs` 和 `GET /apis` 为准。本文只写公共规则。

业务数据在 PostgreSQL 数据库 `ai_admin_biz` 的 `biz` schema。会话 Cookie 由 `@ai-admin/auth-kit` 密封。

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

`admin-web` 通过 Vite 把 `/api` 代理到本服务，所以开发时浏览器只访问 `5173`。接口文档在 `http://127.0.0.1:4600/docs`。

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
| `DEFAULT_TENANT_ID` | 用户属于多个租户时优先进入的租户。Studio 预览业务接口也用这个租户 |
| `SESSION_REVOKE_FILE` | 已退出会话的作废记录 |
| `STUDIO_PROXY_TOKEN` | `page-api` 转发 Studio 预览业务接口时使用，需与 page-api 一致 |
| `ACCOUNT_ADMIN_SUBS` | 平台账号管理员 sub，逗号分隔，与 page-api 保持一致 |

## 命名

- 接口路径每一段用驼峰：`supplyCenters`、`userRoles`、`exportJobs`。单段单词保持原样：`materials`、`query`
- 请求和返回字段用驼峰
- 目录名、文件名用短横线：`src/modules/supply-centers/`
- 表名、字段名用下划线：`md_supply_center`、`creation_date`
- Keycloak 回调 `backchannel-logout` 保持协议原路径

管理端和 Studio 调用时写成 `/api/supplyCenters/query`。

## 响应

JSON 接口统一信封：`{ code, msg, data, requestId, requestTime }`。成功时 `code` 为 `0`，失败时 `code` 与 HTTP 状态码一致。

日期时间按 `Asia/Shanghai` 格式化成 `YYYY-MM-DD HH:mm:ss`。

文件下载和 SSE 用 `@SkipEnvelope()`，直接写响应。已经发出响应头之后，不要再套一层 JSON 信封。

## 登录和租户

除登录、回调、健康检查外，接口都要登录。会话里必须有 `tenantId`。用户没有任何租户时拒绝进入。

业务读写一律按当前会话的 `tenantId` 隔离。导出任务再按 `createdBy` 隔离，只能看、下自己的任务。

`page-api` 转发 Studio 预览时带 `x-studio-proxy` 和 `x-studio-sub`。口令与 `STUDIO_PROXY_TOKEN` 一致时，按 `DEFAULT_TENANT_ID` 进入。账号管理这类接口标成仅会话，不接受这条内部转发。

平台账号管理员必须同时具备 `access.user.write` 和 `ACCOUNT_ADMIN_SUBS` 白名单资格。

## 列表查询

列表走 `POST .../query`，分页和筛选放在请求体。返回 `{ list, total, page, pageSize }`。`page` 从 1 开始，`pageSize` 最大 100。

用 `@ListQuery(字段目录)` 声明可搜字段，再用 `buildListWhere` 生成条件：

- 文本：单选 `material` 模糊匹配；多选 `materialList` 精确匹配
- 枚举、布尔：精确匹配。布尔只接受 `true` / `false`
- 日期、时间：`creationDateStart`、`creationDateEnd` 这种起止条件

搜索栏下拉要单独取字段时，再加 `@UseFieldList`。请求体传 `useFieldList`，例如 `["material","materialDesc"]`，结果按这些字段去重。只传 `useFieldList` 时每页默认 100 条。

## 批量写入

增删改默认按 `{ list }` 提交，一条也放在 `list` 里。用 `@BatchWrite` 和 `batchBodySchema`。

- `POST`：`list` 是完整记录
- `PUT`：每条必须带 `id`，其余字段只传要改的
- `DELETE`：`list` 是编号

一次最多 500 条。空列表拒绝。编号不能重复。整批同一事务，有一条失败则整批回滚。成功返回 `{ list, total }`。

## 导出

全量导出由业务资源提供 `POST .../export`，请求体沿用当前列表筛选，可再带 `columns`、`fileType`、`filename`、`menuName`。接口只提交异步任务，写入 `biz.export_job`。超过 20000 条时拒绝。

勾选行和当前页在浏览器生成文件后，上传到导出任务，同样写入当前人的记录。登录后前端连接 SSE；任务成功后再按任务 ID 下载文件。

导出文件名在原名后追加 `_年月日时分秒`，例如 `导出数据_20261224171848.xlsx`。已经带 14 位时间戳的名字保持原样。文件落在 `data/exports/{tenantId}/`。

新增可全量导出的业务资源时，实现 `countExport` 和 `exportFile`，并登记到导出任务的资源表。

## 导入

导入由业务资源提供 `POST .../import`，用 `multipart/form-data` 上传：`file` 是 `.xlsx` 或 `.csv`，上限 20MB；`columns` 是表格列的 JSON，后端按表头文字或字段名匹配列；`menuName` 是页面名称。接口只提交异步任务，写入 `biz.import_job`。单次最多 5000 行。

后台逐行校验并收集全部错误。有一行失败就整批不写，任务记为失败，并生成错误文件，列出原行号、原因和原数据。全部通过后在同一事务里按资源的唯一键新增或更新：文件里没出现的列，更新时保持原值。成功和失败都通过 SSE 推送给提交人。

导入任务和导出任务一样按 `createdBy` 隔离。原文件和错误文件落在 `data/imports/{tenantId}/`。

新增可导入的业务资源时，实现 `importRows`，并登记到导入任务的资源表。

## 接口目录

业务控制器加 `@BizApi("资源中文名")`。`GET /apis` 自动收集这些控制器上的路由，登录、菜单、权限这些平台接口不进目录。

每条包含名称、方法、路径，以及页面规格里要写的 `url`（例如 `/api/materials/query`）。带 `@ListQuery` 时返回 `fields`。带 `@UseFieldList` 时返回 `useFieldList: true`。导出接口的 `kind` 为 `export`。

Studio 经 `page-api` 读取这份目录。新增业务接口后，确认 `/apis` 能扫到即可，不必再往本文补路径表。

## 权限代理

`/access` 去掉前缀后转发到 `client-permission-api`。先按路径检查权限码，再把查询参数、请求体里的 `tenantId`，以及路径里的 `tenants/current` 换成会话租户。写入时带上当前用户的 `createdBySub`、`updatedBySub`。

改角色或收回授权之前，先确认这条数据属于当前租户。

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

## 新增业务模块

1. 在 `src/database/schema.ts` 加表，生成并补全迁移注释
2. 在 `src/modules/` 下按短横线建目录，控制器路径用驼峰
3. 控制器加 `@BizApi`、`@ApiTags`、`@ApiCookieAuth`
4. 列表和导出加 `@ListQuery`；需要下拉时再加 `@UseFieldList`
5. 增删改走 `{ list }`，加 `@BatchWrite`
6. 服务层按 `user.tenantId` 过滤
7. 在 `app.module.ts` 注册模块
8. 需要全量导出时，接到导出任务
9. 需要导入时，接到导入任务

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
