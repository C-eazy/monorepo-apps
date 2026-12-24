# page-api

页面服务。NestJS + Drizzle，默认端口 `4300`。数据在 PostgreSQL 数据库 `ai_admin_page` 的 `studio` schema。页面和模板模块放在 `src/modules/pages`。

保存页面和模板的规格、版本、插槽。Studio 的登录、当前用户、退出也走这里。页面和模板的读写会向 `permission-api` 核对设计器权限点。`/iam` 先检查当前用户权限，再转发到 `permission-api`。`/apis` 和目录里的业务路径先检查页面读写权限，再转发到 `admin-api`。发布页面时会向 `client-permission-api` 挂菜单，并按所选租户写入套餐和角色。

具体路径、请求体和字段以 `GET /docs` 为准。本文只写公共规则。

响应信封是 `{ code, msg, data, requestId, requestTime }`。成功时 `code` 为 `0`，失败时 `code` 与 HTTP 状态码一致。

## 启动

```bash
docker compose up -d
cp apps/page-api/.env.example apps/page-api/.env
pnpm --dir apps/page-api db:migrate
pnpm dev:permission
pnpm dev:page
```

根目录 `pnpm dev:page` 等价于本包的 `pnpm dev`（`nest start --watch`）。

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 监听源码，端口 `4300` |
| `pnpm build` | 编译到 `dist/` |
| `pnpm start` | 运行编译结果 |
| `pnpm typecheck` | 类型检查 |
| `pnpm db:generate` | 根据 schema 生成迁移 |
| `pnpm db:migrate` | 执行 `drizzle/` 里的迁移 |

健康检查：`GET /health`。会检查数据库、`permission-api` 和 Keycloak。不健康时返回 `503`。接口文档在 `http://127.0.0.1:4300/docs`。

## 环境变量

见 `.env.example`。

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | `ai_admin_page` |
| `PORT` | 默认 `4300` |
| `OIDC_*`、`APP_URL` | Keycloak 客户端 `studio`，回调写 Studio 地址 |
| `OIDC_INTERNAL_ISSUER` | 容器内部访问 Keycloak。本机开发可留空 |
| `SESSION_SECRET`、`SESSION_COOKIE` | 会话 Cookie。上线前换成随机串 |
| `PERMISSION_API_URL` | 默认 `http://127.0.0.1:4400` |
| `ADMIN_API_URL` | 默认 `http://127.0.0.1:4600`。Studio 选接口和预览业务数据转到这里 |
| `CLIENT_PERMISSION_API_URL` | 默认 `http://127.0.0.1:4500`。发布页面时挂菜单、套餐和租户角色 |
| `DEFAULT_TENANT_ID` | 发布对话框里标成默认租户 |
| `STUDIO_PROXY_TOKEN` | 转发给 `admin-api` 时带上的内部口令，两边要一致 |
| `ACCOUNT_ADMIN_SUBS` | 两端统一配置的平台账号管理员 sub，逗号分隔，留空禁止全局管理 |
| `DIRECTORY_CLIENT_ID`、`DIRECTORY_CLIENT_SECRET` | Keycloak 当前 realm 专用服务账号，需要 realm-management 的 manage-users；本地开发可用 `KEYCLOAK_ADMIN_USERNAME`、`KEYCLOAK_ADMIN_PASSWORD` |
| `SESSION_REVOKE_FILE` | 已退出会话的作废记录 |

## 命名

- 接口路径每一段用驼峰：`byKey`、`publishOptions`、`userRoles`。单段单词保持原样：`pages`、`templates`
- 请求和返回字段用驼峰
- 目录名、文件名用短横线
- 表名、字段名用下划线：`page_versions`、`published_version`
- Keycloak 回调 `backchannel-logout` 保持协议原路径

Studio 调用时写成 `/api/pages`。管理端读取已发布页面写成 `/page-api/runtime/pages`。

## 响应

JSON 接口统一信封。SSE 和文件流按原样转发，已经发出响应头之后不要再套 JSON 信封。

页面规格用 `@ai-admin/page-schema` 的 `SpecSchema` 校验。登录用 `@ai-admin/auth-kit`。

## 登录和权限

除登录、回调、健康检查、运行时已发布页面外，接口都要 Studio 会话。

页面和模板按设计器权限点检查，并且可以落到具体页面或模板：

| 权限点 | 用途 |
| --- | --- |
| `page.read` | 查看页面草稿和已发布内容 |
| `page.write` | 新建、保存、恢复页面 |
| `page.publish` | 发布页面 |
| `page.delete` | 删除页面 |
| `template.read` | 查看模板。从模板建页也要这项 |
| `template.write` | 保存、发布、恢复、删除模板 |
| `iam.read` | 查看授权和成员 |
| `iam.grant` | 登记成员、授予或收回角色 |

列表只返回当前用户有对应读权限的记录。

## 页面和模板

页面有草稿版本和已发布版本。保存草稿会升版本并留下快照。恢复历史版本会写成新的草稿版本。运行时只读已发布版本。

创建页面可以提交完整 Spec，也可以提交 `{ schema, key?, templateId?, slots? }`。从模板创建时，用已发布模板填插槽。

模板分类：`list`、`form`、`detail`。插槽目前可落在 SearchBar、Form、Table 上。新建页面只能套用已发布模板。

启动时写入内置模板：`list-search`（查询列表）、`list-edit`（查询列表 + 编辑弹窗）、`detail`（详情）。内置模板如果还停在版本 1、从未被改过，会按代码里的最新内容刷新。

| 表 | 内容 |
| --- | --- |
| `pages` / `page_versions` | 页面草稿、发布版本和历史快照 |
| `page_templates` / `page_template_versions` | 模板、插槽和历史快照 |

## 发布

发布需要 `page.publish`。请求体是 `{ parentId, menuName, tenantIds }`。页面本身不带租户；发布后挂到管理端菜单，并按所选租户写入套餐和角色。页面路由用页面 `key`，写成 `/{key}`。

## 运行时

`/runtime/pages` 给管理端读已发布页面，不校验 Studio 会话，也不返回草稿。

## 代理

`/iam` 去掉前缀后转发到 `permission-api`。`GET` 需要 `iam.read`，其他方法需要 `iam.grant`。写入时带上当前用户的 `createdBySub`。

`GET /apis` 需要 `page.read`，返回 `admin-api` 自动收集的业务接口目录。目录里的路径转到 `admin-api`，并带上 `x-studio-proxy`、`x-studio-sub`。`GET`、`POST .../query`、`POST .../export` 和 `POST .../upload` 需要 `page.read`，其他写操作需要 `page.write`。`DELETE` 的请求体也会带过去。SSE、附件上传和文件下载按原样转发。页面规格里写的是管理端地址，例如 `/api/materials/query`，Studio 预览时由这里转到业务服务。

没有对应本地路由、也不在业务目录里的请求返回 404。

## 平台账号

登记已有账号需要 `iam.grant`。查看完整账号目录、新建账号、全局启停，必须同时具备 `iam.grant` 和 `ACCOUNT_ADMIN_SUBS` 白名单资格。新账号使用临时密码，首次登录必须修改。全局停用触发 Keycloak 注销，两个应用依赖后台退出通知撤销会话。Studio 成员停用只影响 Studio。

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
