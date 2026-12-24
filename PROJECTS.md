# 项目说明

`ai-admin-agent-studio` 是一个 pnpm 单体仓库，用来搭建「用 AI 生成管理后台页面，再在运行时渲染出来」的整条链路。页面长什么样由一份共享的页面规格（Spec）描述；设计器负责编辑和发布，管理端负责按规格渲染，权限拆成「谁能进设计器」和「业务后台里谁能看哪些菜单」。

本地依赖由根目录 `docker-compose.yml` 提供：PostgreSQL（`5432`）和 Keycloak（`8080`）。同一份 Compose 还会拉起健康看板和日志面板。启动步骤和常用地址见根目录 [`README.md`](./README.md)。

## 怎么串起来

```text
studio (5174) ── /api ──► page-api (4300) ──► permission-api (4400)
                              │
agent-api ── 生成 Spec ──────┘
                              │
                    读写页面 / 模板（PostgreSQL）

admin-web (5173) ── /api ──► admin-api (4600) ──► client-permission-api (4500)
                 ── /page-api ──► page-api (4300)
                              │
                    登录走 Keycloak（auth-kit）

两边都用 component-kit 的 json-render 组件，把 page-schema 里的 Spec 画成页面。
```

根目录常用命令：

| 命令 | 启动 |
| --- | --- |
| `pnpm dev` | 开发控制台：基础设施 + 设计器链路 + 管理端链路 + Agent |
| `pnpm dev:all` | 上面这些，再加上 Storybook |
| `pnpm dev:headless` | 与 `pnpm dev` 相同，但不打开终端面板 |
| `pnpm ops:up` | 只启动 Docker 基础设施和监控 |
| `pnpm ops:apps` | 把应用编译后放进 Docker，做本地部署 |
| `pnpm ops:down` | 停掉 Compose 里的应用和基础设施 |
| `pnpm ops:kuma` | 给 Uptime Kuma 写入默认监控项 |
| `pnpm dev:studio` | 页面设计器 |
| `pnpm dev:web` | 业务管理端 |
| `pnpm dev:page` | 页面服务 |
| `pnpm dev:agent` | 页面生成 Agent |
| `pnpm dev:permission` | 设计器权限 |
| `pnpm dev:client-permission` | 业务后台权限 |
| `pnpm dev:admin-api` | 业务服务 API |
| `pnpm dev:storybook` | 组件库文档 |

开发时先停掉已经单独开着的 `dev:*` 任务，再执行 `pnpm dev`。控制台里可以按服务看状态、健康和日志，停止时按依赖倒序退出。

监控入口：

| 地址 | 作用 |
| --- | --- |
| `http://127.0.0.1:3001` | Uptime Kuma 健康看板。本地账号 `admin` / `adminadmin1` |
| `http://127.0.0.1:9999` | Dozzle，看容器实时日志 |
| `http://127.0.0.1:3000` | Grafana，查 Loki 里的历史日志。账号 `admin` / `admin` |
| `http://127.0.0.1:4111` | Mastra，看 Agent 自己的调用链 |

四个 Nest 服务的 `GET /health` 会检查数据库和下游。不健康时返回 `503`。接口文档在各自的 `/docs`：

| 服务 | 文档 |
| --- | --- |
| page-api | http://127.0.0.1:4300/docs |
| permission-api | http://127.0.0.1:4400/docs |
| client-permission-api | http://127.0.0.1:4500/docs |
| admin-api | http://127.0.0.1:4600/docs |

本地部署和应用开发不要同时占用同一组端口。部署前先停掉 `pnpm dev`。`agent-api` 仍在本机用 `pnpm dev:agent` 启动，观测继续走 Mastra 页面。

## 应用 `apps/`

### `studio`

页面设计器，React + Vite，开发端口 `5174`。

用来创建、编辑、预览和发布管理页面，以及维护页面模板。发布时选择管理端目录、菜单名称和可见租户，页面本身不带租户。编辑器里可以拖放组件、改属性、给按钮和单元格接线（事件流），也可以从模板填插槽生成新页面。配置页面数据源时，从 `admin-api` 暴露的业务接口里选择。有权限的人可以在这里给设计器用户分配角色。请求经 `/api` 转到 `page-api`。

### `admin-web`

业务管理端，React + Vite，开发端口 `5173`。

登录后按角色菜单进入页面。当前用户走 `/users/profile`，侧栏和页面路由走 `/menus`，地址由 React Router 管理。菜单绑定了已发布规格时，用 `JsonRenderPage` 渲染 page-api 返回的现行 Spec。同时提供本租户的权限管理：用户、角色、权限点、菜单、权限包。登录、权限和业务数据请求经 `/api` 转到 `admin-api`，已发布页面经 `/page-api` 转到 `page-api`。

### `page-api`

页面服务，NestJS，默认端口 `4300`，数据在 PostgreSQL。

保存页面和模板的规格、版本、插槽。Studio 的登录、当前用户、退出也走这里，会话基于 Keycloak。页面和模板的读写会按设计器权限点检查。`/iam` 会先核对当前用户有没有设计器权限，再转发到 `permission-api`。`/apis` 和目录里的业务路径会先核对页面读写权限，再转发到 `admin-api`，供 Studio 选接口和预览。`/runtime/pages` 只返回已发布页面，供管理端渲染。Keycloak 通知退出后，这里的会话立刻失效。公共规则见 [`apps/page-api/README.md`](./apps/page-api/README.md)，接口文档在 `/docs`。

### `agent-api`

页面生成服务，基于 [Mastra](https://mastra.ai)，`mastra dev` 默认在 `4111`。

`pageDesignerAgent` 根据自然语言需求和组件目录生成页面 Spec，校验不通过会自动修。仓库里还留着 Mastra 模板自带的通用 Agent（本地工作区、记忆、定时任务）。运行时数据存在 PostgreSQL 的 `mastra_runtime` schema。公共规则见 [`apps/agent-api/README.md`](./apps/agent-api/README.md)。

### `permission-api`

设计器权限服务，NestJS，默认端口 `4400`，数据在 PostgreSQL 的 `iam` schema。

管的是「谁能使用 Studio」：用户、内置角色（查看者、编辑者、发布者、管理员）、页面 / 模板 / 生成 / 授权这几类权限点，以及授权和鉴权。Studio 不直连它，由 `page-api` 代理。公共规则见 [`apps/permission-api/README.md`](./apps/permission-api/README.md)，接口文档在 `/docs`。

### `client-permission-api`

业务后台权限服务，NestJS，默认端口 `4500`，数据在 PostgreSQL 的 `access` schema。

管的是「登录业务后台之后能做什么」：按租户维护用户、角色、权限点、菜单、权限包，以及当前用户的菜单和鉴权。`admin-web` 不直连它，由 `admin-api` 代理，租户和操作人从登录会话里取。公共规则见 [`apps/client-permission-api/README.md`](./apps/client-permission-api/README.md)，接口文档在 `/docs`。

### `admin-api`

业务服务 API，NestJS，默认端口 `4600`。数据在 PostgreSQL 的 `ai_admin_biz`。

给 `admin-web` 做登录、当前用户、菜单和退出。登录后按这个人已分配角色的租户进入。`/access` 先按权限点检查，再转到 `client-permission-api`，并把租户换成当前会话的租户。业务模块按表手写，列表、批量写入和异步导出遵循同一套约定。`/apis` 从业务控制器收集接口，供 Studio 选择。Keycloak 通知退出后，这里的会话立刻失效。公共规则见 [`apps/admin-api/README.md`](./apps/admin-api/README.md)，接口文档在 `/docs`。

## 共享包 `packages/`

### `@ai-admin/page-schema`

页面规格的单一来源。用 Zod 定义组件树（布局、表格、表单、搜索栏、甘特图、弹窗、页签等）、数据源和事件流，并导出组件目录和 JSON Schema。`studio`、`admin-web`、`page-api`、`agent-api` 都依赖它，保证设计、存储、生成、渲染用的是同一份结构。

### `@ai-admin/component-kit`

React 组件库。把 Spec 渲染成页面（`SchemaPage`），并提供管理端外壳、表格、表单、甘特图等物料。`studio` 的画布和 `admin-web` 的运行时都用它。Storybook 在 `6006`，用来单独看组件。

### `@ai-admin/auth-kit`

登录共用逻辑。封装 Keycloak（OIDC）登录流程、会话密封和 Cookie。`page-api` 和 `admin-api` 用它，避免两套登录各写一份。
