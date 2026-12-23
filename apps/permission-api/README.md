# permission-api

设计器权限服务。NestJS + Drizzle，默认端口 `4400`。数据在 PostgreSQL 数据库 `ai_admin_iam` 的 `iam` schema。权限模块放在 `src/modules/iam`。

管的是「谁能使用 Studio」：用户、内置角色、权限点、授权和鉴权。本服务自己不提供登录。Studio 不直连它，由 `page-api` 的 `/iam` 代理过来。

响应信封是 `{ code, msg, data, requestId, requestTime }`。成功时 `code` 为 `0`，失败时 `code` 与 HTTP 状态码一致。

## 启动

```bash
docker compose up -d
cp apps/permission-api/.env.example apps/permission-api/.env
pnpm --dir apps/permission-api db:migrate
pnpm dev:permission
```

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 监听源码，端口 `4400` |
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
| `DATABASE_URL` | `ai_admin_iam` |
| `PORT` | 默认 `4400` |
| `IAM_BOOTSTRAP_SUB` | 启动时把这个 Keycloak 用户授成平台 `admin`。留空则不自动授权 |
| `IAM_BOOTSTRAP_NAME` | 引导管理员的显示名 |

## 内置权限

启动时写入权限点和角色。

| 权限点 | 含义 |
| --- | --- |
| `page.read` | 查看页面 |
| `page.write` | 编辑页面 |
| `page.publish` | 发布页面 |
| `page.delete` | 删除页面 |
| `template.read` | 查看模板 |
| `template.write` | 保存和发布模板 |
| `agent.generate` | 调用生成 |
| `iam.read` | 查看授权 |
| `iam.grant` | 授予或收回角色 |

| 角色 | 权限 |
| --- | --- |
| `viewer` | 查看页面和模板 |
| `editor` | 查看、编辑页面，调用生成 |
| `publisher` | 编辑者权限，加上发布页面和编辑模板 |
| `admin` | 全部权限，含删除页面和管理授权 |

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/checks` | 检查某个用户是否有某个权限 |
| POST | `/checks/batch` | 批量检查 |
| GET | `/subjects` | 用户列表 |
| GET | `/subjects/:sub` | 单个用户 |
| PUT | `/subjects/:sub` | 写入或更新用户 |
| PATCH | `/subjects/:sub` | 启用或停用用户 |
| GET | `/roles` | 角色列表 |
| GET | `/permissions` | 权限点列表 |
| GET | `/grants` | 授权列表，可用 `?sub=` 过滤 |
| POST | `/grants` | 授予角色 |
| DELETE | `/grants/:id` | 收回授权 |

用户被停用后，所有权限检查都会拒绝。整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
