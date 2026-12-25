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

## 启动后的地址

本机访问都走 `127.0.0.1`。`pnpm dev`、`pnpm dev:all` 和 `pnpm ops:apps` 占用同一组应用端口。

### 开发服务

`pnpm dev` 会启动下面这些。Storybook 只在 `pnpm dev:all` 或单独执行 `pnpm dev:storybook` 时起来。

| 服务 | 地址 | 说明 |
| --- | --- | --- |
| studio | http://127.0.0.1:5174 | 页面设计器 |
| admin-web | http://127.0.0.1:5173 | 业务管理端 |
| page-api | http://127.0.0.1:4300 | 页面服务。接口文档 `/docs`，健康检查 `/health` |
| permission-api | http://127.0.0.1:4400 | 设计器权限。接口文档 `/docs`，健康检查 `/health` |
| client-permission-api | http://127.0.0.1:4500 | 业务后台权限。接口文档 `/docs`，健康检查 `/health` |
| admin-api | http://127.0.0.1:4600 | 业务服务 API。接口文档 `/docs`，健康检查 `/health` |
| agent-api / Mastra | http://127.0.0.1:4111 | 页面生成服务，也用来看 Agent 调用链 |
| Storybook | http://127.0.0.1:6006 | 组件库文档。`pnpm dev` 默认不启动 |

四个 Nest 服务的 `GET /health` 会检查数据库和下游。不健康时返回 `503`。具体接口以各自 `/docs` 为准。

### 基础设施和监控

`pnpm dev` 和 `pnpm ops:up` 都会拉起这些 Docker 服务。

| 服务 | 地址 | 说明 |
| --- | --- | --- |
| PostgreSQL | `127.0.0.1:5432` | 本地数据库 |
| Keycloak | http://127.0.0.1:8080 | 登录。管理账号 `admin` / `admin` |
| Uptime Kuma | http://127.0.0.1:3001 | 健康看板。账号 `admin` / `adminadmin1` |
| Dozzle | http://127.0.0.1:9999 | 容器实时日志 |
| Grafana | http://127.0.0.1:3000 | 查 Loki 里的历史日志。账号 `admin` / `admin` |
| Loki | http://127.0.0.1:3100 | 日志存储。日常查询走 Grafana |
| Alloy | 无对外端口 | 采集容器和应用日志，写入 Loki |

### 开发控制台

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| process-compose | http://127.0.0.1:18080 | 启停服务、看实时日志。控制接口占用 `18080`，避免占用 Keycloak 的 `8080` |

## 怎么停

停开发服务时，在 process-compose 面板里退出即可。数据库和监控会继续留着。

如果要把 Docker 里的应用、基础设施和监控一起停掉：

```bash
pnpm ops:down
```
