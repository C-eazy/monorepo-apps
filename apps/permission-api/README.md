# permission-api

设计器权限服务。NestJS + Drizzle，默认端口 `4400`。数据在 PostgreSQL 数据库 `ai_admin_iam` 的 `iam` schema。权限模块放在 `src/modules/iam`。

管的是「谁能使用 Studio」：用户、内置角色、权限点、授权和鉴权。本服务自己不提供登录。Studio 不直连它，由 `page-api` 的 `/iam` 代理过来。`page-api` 做页面和模板鉴权时，也直接调用这里的检查接口。

具体路径、请求体和字段以 `GET /docs` 为准。本文只写公共规则。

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

健康检查：`GET /health`。会检查数据库。不健康时返回 `503`。接口文档在 `http://127.0.0.1:4400/docs`。

## 环境变量

见 `.env.example`。

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | `ai_admin_iam` |
| `PORT` | 默认 `4400` |
| `IAM_BOOTSTRAP_SUB` | 启动时把这个 Keycloak 用户授成平台 `admin`。留空则不自动授权 |
| `IAM_BOOTSTRAP_NAME` | 引导管理员的显示名 |

## 命名

- 接口路径每一段用驼峰。单段单词保持原样：`checks`、`subjects`、`grants`
- 请求和返回字段用驼峰
- 目录名、文件名用短横线
- 表名、字段名用下划线

## 内置权限

启动时写入权限点和角色。角色权限以这里为准，页面服务按这些权限点拦截。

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

## 鉴权

检查按用户 `sub` 和权限点进行。可以带资源类型和资源 ID，用来判断某一页或某个模板。

用户不存在、已停用、权限点不存在，或没有匹配授权时，结果为拒绝。用户被停用后，所有权限检查都会拒绝。

授权是「用户 + 角色」。收回授权按授权记录处理。写入用户时按 `sub` 登记或更新显示名和邮箱。

本服务不校验调用方会话。只允许 `page-api` 在内网访问，不要直接暴露给浏览器。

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
