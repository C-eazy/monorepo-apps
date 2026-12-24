# studio

页面设计器。用 React + Vite 开发，开发地址是 `http://127.0.0.1:5174/`。

在这里创建、编辑、预览和发布管理页面，并维护页面模板。发布页面时选择管理端目录、菜单名称和可见租户。编辑器可以拖放组件、改属性、给按钮和单元格接线（事件流），也可以从模板填插槽生成新页面。配置数据源、选项接口和请求节点时，从 `admin-api` 暴露的业务接口里选择。有 `iam.read` 的人可以打开「权限管理」，按 Keycloak 登录名登记成员，再给 Studio 用户分配角色。

浏览器请求走 `/api`，由 Vite 转到 `page-api`（`http://127.0.0.1:4300`）。

## 启动

先在仓库根目录启动本地依赖和页面服务：

```bash
pnpm dev
```

也可以继续分开启动：

```bash
docker compose up -d
pnpm dev:page
pnpm dev:permission
pnpm dev:studio
```

本包命令：

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 开发服务器，端口 `5174` |
| `pnpm build` | 类型检查并打包 |
| `pnpm preview` | 预览打包结果 |

登录走 Keycloak。未登录时会跳到登录页。

## 路由

| 路径 | 页面 |
| --- | --- |
| `/pages` | 页面列表 |
| `/pages/:id` | 页面编辑器 |
| `/templates` | 模板列表 |
| `/templates/:id` | 模板编辑器 |
| `/access` | 设计器权限管理（需要 `iam.read`） |
| `/preview/:id` | 已发布页面预览 |
| `/draft/:id` | 当前草稿预览（含未保存内容） |

## 编辑器

- 左侧物料：布局、标题、按钮、搜索栏、表单、表格、甘特图、弹窗、页签等。
- 中间画布：按 Spec 渲染，支持拖放和选中。
- 右侧检查器：属性、外观、事件。SearchBar、Table、Form 可以标成模板插槽。表格列配置可以按当前列表接口一次拉出全部返回字段，勾选后批量加入，再逐列改标题和展示。表格列和搜索栏字段都可以拖动手柄调整展示顺序。
- 草稿预览把当前内容写入 `localStorage` 的 `studio-preview:<id>`，再打开 `/draft/:id`。

页面规格来自 `@ai-admin/page-schema`，画布渲染来自 `@ai-admin/component-kit`。设计器外壳使用 Tailwind。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/pages/` | 列表、预览、权限管理 |
| `src/editor/` | 画布、物料、检查器、事件流 |
| `src/api/` | 调用 `/api` 的页面、模板、登录、权限接口 |
| `src/navigation/route.ts` | 路径路由 |

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
