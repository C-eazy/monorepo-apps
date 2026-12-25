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

- 左侧物料：布局、标题、按钮、搜索栏、表单、表格、甘特图、弹窗、页签、分栏等。拖入分栏会自动生成上下两个纵向面板。
- 中间画布：按 Spec 渲染，支持拖放和选中。
- 画布快捷键：选中组件后，`Ctrl/Cmd+C` 复制整棵子树，`Ctrl/Cmd+V` 粘贴并生成新 id，`Ctrl/Cmd+X` 剪切，`Ctrl/Cmd+D` 原地复制一份，`Ctrl/Cmd+Z` 撤销，`Ctrl/Cmd+Y` 或 `Ctrl/Cmd+Shift+Z` 重做，`Delete` 删除，`Ctrl/Cmd+S` 保存。页面根节点不能复制或删除。分栏的两个面板可以复制，不能单独剪切或删除。焦点在输入框里，或页面上已有文字选区时，这些键仍走浏览器原来的复制粘贴和撤销。事件流弹层打开时，快捷键作用在事件流节点上，触发节点不能复制或删除。
- 右侧检查器：属性、外观、事件。SearchBar、Table、Form 可以标成模板插槽。表格列配置可以按当前列表接口一次拉出全部返回字段，勾选后批量加入，再逐列改标题和展示。表格列和搜索栏字段都可以拖动手柄调整展示顺序。表格数据源里可以选上级表格并填写过滤条件，让这张表跟着上级当前行查询。分栏在检查器里改方向和默认比例；两个面板要一起保留，不能单独删掉。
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
