# 项目说明

`ai-admin-agent-studio` 是一个 pnpm 单体仓库，用来搭建「用 AI 生成管理后台页面，再在运行时渲染出来」的整条链路。页面长什么样由一份共享的页面规格（Spec）描述；设计器负责编辑和发布，管理端负责按规格渲染，权限拆成「谁能进设计器」和「业务后台里谁能看哪些菜单」。

本地依赖由根目录 `docker-compose.yml` 提供：PostgreSQL（`5432`）和 Keycloak（`8080`）。

## 怎么串起来

```text
studio (5174) ── /api ──► page-api (4300) ──► permission-api (4400)
                              │
agent-api ── 生成 Spec ──────┘
                              │
                    读写页面 / 模板（PostgreSQL）

admin-web (5173) ── /api ──► admin-api (4600) ──► client-permission-api (4500)
                              │
                    登录走 Keycloak（auth-kit）

两边都用 component-kit 把 page-schema 里的 Spec 画成页面。
```

根目录常用命令：

| 命令 | 启动 |
| --- | --- |
| `pnpm dev:studio` | 页面设计器 |
| `pnpm dev:web` | 业务管理端 |
| `pnpm dev:page` | 页面服务 |
| `pnpm dev:agent` | 页面生成 Agent |
| `pnpm dev:permission` | 设计器权限 |
| `pnpm dev:client-permission` | 业务后台权限 |
| `pnpm dev:admin-api` | 管理端网关 |
| `pnpm dev:storybook` | 组件库文档 |

## 应用 `apps/`

### `studio`

页面设计器，React + Vite，开发端口 `5174`。

用来创建、编辑、预览和发布管理页面，以及维护页面模板。编辑器里可以拖放组件、改属性、给按钮和单元格接线（事件流），也可以从模板填插槽生成新页面。有权限的人可以在这里给设计器用户分配角色。请求经 `/api` 转到 `page-api`。

### `admin-web`

业务管理端，React + Vite，开发端口 `5173`。

登录后按页面规格渲染真正的后台页面，同时提供本租户的权限管理：用户、角色、权限点、菜单、权限包。请求经 `/api` 转到 `admin-api`。首页目前用组件库里的示例页面规格演示渲染效果。

### `page-api`

页面服务，NestJS，默认端口 `4300`，数据在 PostgreSQL。

保存页面和模板的规格、版本、插槽。Studio 的登录、当前用户、退出也走这里，会话基于 Keycloak。页面和模板的读写会按设计器权限点检查。`/iam` 会先核对当前用户有没有设计器权限，再转发到 `permission-api`。Keycloak 通知退出后，这里的会话立刻失效。

### `agent-api`

页面生成服务，基于 [Mastra](https://mastra.ai)，`mastra dev` 默认在 `4111`。

`pageDesignerAgent` 根据自然语言需求和组件目录生成页面 Spec，校验不通过会自动修，对外提供 `POST /pages/generate`。仓库里还留着 Mastra 模板自带的通用 Agent（本地工作区、记忆、定时任务）。运行时数据存在 PostgreSQL 的 `mastra_runtime` schema。

### `permission-api`

设计器权限服务，NestJS，默认端口 `4400`，数据在 PostgreSQL 的 `iam` schema。

管的是「谁能使用 Studio」：用户、内置角色（查看者、编辑者、发布者、管理员）、页面 / 模板 / 生成 / 授权这几类权限点，以及授权和鉴权。Studio 不直连它，由 `page-api` 代理。

### `client-permission-api`

业务后台权限服务，NestJS，默认端口 `4500`，数据在 PostgreSQL 的 `access` schema。

管的是「登录业务后台之后能做什么」：按租户维护用户、角色、权限点、菜单、权限包，以及当前用户的菜单和鉴权。`admin-web` 不直连它，由 `admin-api` 代理，租户和操作人从登录会话里取。

### `admin-api`

业务管理端网关，NestJS，默认端口 `4600`。

给 `admin-web` 做登录、回调、当前用户和退出。登录后按这个人已分配角色的租户进入；`/access` 先按权限点检查，再转到 `client-permission-api`，并把租户换成当前会话的租户。Keycloak 通知退出后，这里的会话立刻失效。

## 共享包 `packages/`

### `@ai-admin/page-schema`

页面规格的单一来源。用 Zod 定义组件树（布局、表格、表单、搜索栏、甘特图、弹窗、页签等）、数据源和事件流，并导出组件目录和 JSON Schema。`studio`、`admin-web`、`page-api`、`agent-api` 都依赖它，保证设计、存储、生成、渲染用的是同一份结构。

### `@ai-admin/component-kit`

React 组件库。把 Spec 渲染成页面（`SchemaPage`），并提供管理端外壳、表格、表单、甘特图等物料。`studio` 的画布和 `admin-web` 的运行时都用它。Storybook 在 `6006`，用来单独看组件。

### `@ai-admin/auth-kit`

登录共用逻辑。封装 Keycloak（OIDC）登录流程、会话密封和 Cookie。`page-api` 和 `admin-api` 用它，避免两套登录各写一份。
