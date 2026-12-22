# admin-api

业务管理端网关。NestJS，默认端口 `4600`。

给 `admin-web` 做登录、回调、当前用户、菜单和退出。登录后按这个人已分配角色的租户进入。`/menus` 返回当前用户可进入的菜单。`/access` 先按权限码检查，再转到 `client-permission-api`，并把租户换成当前会话的租户。Keycloak 通知退出后，这里的会话立刻失效。

本服务没有自己的业务库。会话 Cookie 由 `@ai-admin/auth-kit` 密封。

响应信封是 `{ code, msg, data, requestId, requestTime }`。成功时 `code` 为 `0`，失败时 `code` 与 HTTP 状态码一致。

## 启动

```bash
docker compose up -d
cp apps/admin-api/.env.example apps/admin-api/.env
pnpm dev:client-permission
pnpm dev:admin-api
```

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 监听源码，端口 `4600` |
| `pnpm build` | 编译到 `dist/` |
| `pnpm start` | 运行编译结果 |
| `pnpm typecheck` | 类型检查 |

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
| `CLIENT_PERMISSION_API_URL` | 默认 `http://127.0.0.1:4500` |
| `DEFAULT_TENANT_ID` | 用户属于多个租户时优先进入的租户 |
| `SESSION_REVOKE_FILE` | 已退出会话的作废记录 |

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
