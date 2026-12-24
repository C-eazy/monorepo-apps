# ai-admin-agent-studio

本地开发、监控入口和常用地址。更完整的项目说明见 [`PROJECTS.md`](./PROJECTS.md)。

## 怎么启动

在仓库根目录执行：

```bash
pnpm dev
```

它会先确认 Docker 里的 PostgreSQL、Keycloak 和监控已经起来，再打开 process-compose 面板，按依赖启动这些服务：

- `permission-api` → `page-api` → `studio`
- `client-permission-api` → `admin-api` → `admin-web`
- `agent-api`

如果还要 Storybook：

```bash
pnpm dev:all
```

只想起基础设施和监控：

```bash
pnpm ops:up
```

本地部署（先停掉 `pnpm dev`）：

```bash
pnpm ops:apps
```

## 看状态和日志

| 地址 | 用途 |
| --- | --- |
| process-compose 面板 | 启停服务、看实时日志。控制接口在 `18080`，避免占用 Keycloak 的 `8080` |
| http://127.0.0.1:3001 | 健康看板，账号 `admin` / `adminadmin1` |
| http://127.0.0.1:9999 | 容器日志 |
| http://127.0.0.1:3000 | 历史日志，账号 `admin` / `admin` |
| http://127.0.0.1:5174 | Studio |
| http://127.0.0.1:5173 | 管理端 |
| http://127.0.0.1:4300/docs | page-api 接口文档 |
| http://127.0.0.1:4400/docs | permission-api 接口文档 |
| http://127.0.0.1:4500/docs | client-permission-api 接口文档 |
| http://127.0.0.1:4600/docs | admin-api 接口文档 |
| http://127.0.0.1:4111 | Mastra，看 Agent 调用链 |
| http://127.0.0.1:8080 | Keycloak |

## 怎么停

停开发服务时，在 process-compose 面板里退出即可。数据库和监控会继续留着。

如果要把 Docker 里的应用、基础设施和监控一起停掉：

```bash
pnpm ops:down
```
