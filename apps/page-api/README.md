# page-api

页面服务。NestJS + Drizzle，默认端口 `4300`。数据在 PostgreSQL 数据库 `ai_admin_page` 的 `studio` schema。页面和模板模块放在 `src/modules/pages`。

保存页面和模板的规格、版本、插槽。Studio 的登录、当前用户、退出也走这里。页面和模板的读写会向 `permission-api` 核对设计器权限点。`/iam` 先检查当前用户权限，再转发到 `permission-api`。`/apis` 和目录里的业务路径先检查页面读写权限，再转发到 `admin-api`。发布页面时会向 `client-permission-api` 挂菜单，并按所选租户写入套餐和角色。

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

健康检查：`GET /health`。会检查数据库、`permission-api` 和 Keycloak。不健康时返回 `503`。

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

## 数据

| 表 | 内容 |
| --- | --- |
| `pages` / `page_versions` | 页面草稿、发布版本和历史快照 |
| `page_templates` / `page_template_versions` | 模板、插槽和历史快照 |

启动时写入内置模板：`list-search`（查询列表）、`list-edit`（查询列表 + 编辑弹窗）、`detail`（详情）。内置模板如果还停在版本 1、从未被改过，会按代码里的最新内容刷新。

## 接口

除登录相关接口外，页面和模板接口都要求已登录，并按权限点检查。

### 登录 `/auth`

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/auth/login` | 跳转 Keycloak |
| GET | `/auth/callback` | 登录回调 |
| POST | `/auth/logout` | 退出 |
| POST | `/auth/backchannel-logout` | Keycloak 后台退出通知 |

### 当前用户 `/users`

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/users/profile` | 当前用户，以及是否能管理授权 |

### 页面 `/pages`

| 方法 | 路径 | 权限 |
| --- | --- | --- |
| GET | `/pages` | `page.read` |
| POST | `/pages` | `page.write`；从模板创建还要 `template.read` |
| GET | `/pages/byKey/:key` | `page.read` |
| GET | `/pages/:id` | `page.read` |
| PUT | `/pages/:id` | `page.write` |
| DELETE | `/pages/:id` | `page.delete` |
| GET | `/pages/:id/publishOptions` | `page.publish`。返回可挂的目录、已绑套餐的租户和当前挂载 |
| POST | `/pages/:id/publish` | `page.publish`。请求体 `{ parentId, menuName, tenantIds }`，发布后挂到管理端菜单 |
| GET | `/pages/:id/published` | `page.read` |
| GET | `/pages/:id/versions` | `page.read` |
| POST | `/pages/:id/versions/:version/restore` | `page.write` |

创建页面可以提交完整 Spec，也可以提交 `{ schema, key?, templateId?, slots? }`。

### 模板 `/pages/templates`

| 方法 | 路径 | 权限 |
| --- | --- | --- |
| GET | `/pages/templates` | `template.read` |
| POST | `/pages/templates` | `template.write` |
| GET | `/pages/templates/:id` | `template.read` |
| PUT | `/pages/templates/:id` | `template.write` |
| PUT | `/pages/templates/:id/meta` | `template.write` |
| DELETE | `/pages/templates/:id` | `template.write` |
| POST | `/pages/templates/:id/publish` | `template.write` |
| GET | `/pages/templates/:id/published` | `template.read` |
| GET | `/pages/templates/:id/versions` | `template.read` |
| POST | `/pages/templates/:id/versions/:version/restore` | `template.write` |

模板分类：`list`、`form`、`detail`。插槽目前可落在 SearchBar、Form、Table 上。

### 权限代理 `/iam`

`GET` 需要 `iam.read`，其他方法需要 `iam.grant`。路径去掉 `/iam` 后转发到 `permission-api`。写入时会带上当前用户的 `createdBySub`。

### 平台账号

`POST /users/members` 按 `{ username }` 登记已有账号，需 `iam.grant`。`GET /users/accounts` 需 `iam.read`，仅同时具备 `iam.grant` 且列入 `ACCOUNT_ADMIN_SUBS` 的管理员可读取完整目录、`POST /users/accounts` 新建账号、`PATCH /users/accounts/:sub` 全局启停。新账号使用临时密码，首次登录必须修改；登记后独立授权。全局停用触发 Keycloak 注销，两个应用依赖后台退出通知撤销会话。Studio 成员停用仅影响 Studio。

### 业务接口 `/apis`、`/materials`

`GET /apis` 需要 `page.read`，返回 `admin-api` 自动收集的业务接口目录。目录里的路径前缀，`GET` 和 `POST /query` 需要 `page.read`，其他方法需要 `page.write`，再原样转发到 `admin-api`，`DELETE` 的请求体也会带过去。页面规格里写的是管理端地址，例如 `/api/materials/query`，Studio 预览时由这里转到业务服务。

页面规格用 `@ai-admin/page-schema` 的 `SpecSchema` 校验。登录用 `@ai-admin/auth-kit`。整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
