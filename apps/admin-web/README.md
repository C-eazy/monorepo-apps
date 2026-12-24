# admin-web

业务管理端。用 React + Vite 开发，开发地址是 `http://127.0.0.1:5173/`。

登录后按当前用户角色里的菜单显示侧栏。`/api/users/profile` 返回当前用户、租户和权限码。侧栏和页面路由来自 `/api/menus`。首页只作入口。菜单绑定了已发布页面时，打开该菜单会从 page-api 读取规格，交给 `JsonRenderPage` 渲染。权限管理页维护本租户的菜单、权限点、套餐、角色和用户授权。

浏览器请求里，登录、权限和业务数据走 `/api`，由 Vite 转到 `admin-api`（`http://127.0.0.1:4600`）；已发布页面走 `/page-api`，转到 `page-api`（`http://127.0.0.1:4300`）。

## 启动

```bash
pnpm dev
```

也可以继续分开启动：

```bash
docker compose up -d
pnpm dev:client-permission
pnpm dev:admin-api
pnpm dev:web
```

本包命令：

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 开发服务器，端口 `5173` |
| `pnpm build` | 类型检查并打包 |
| `pnpm lint` | ESLint |
| `pnpm preview` | 预览打包结果 |

未登录时会跳到 Keycloak。`/api/users/profile` 返回当前用户、租户和权限码。`/api/menus` 返回当前用户可进入的菜单。

## 路由

| 路径 | 页面 | 需要的权限码 |
| --- | --- | --- |
| `/`、`/home` | 首页 | 登录即可 |
| `/exports` | 我的导出。查询当前人的导出任务，成功后每条附件都可以下载 | 登录即可 |
| 菜单上的 `route` | 按当前用户菜单动态注册。系统页打开对应管理页，绑定了已发布页面的菜单交给 `JsonRenderPage` | 角色包含该菜单 |

没有对应菜单时，直接打开路径会提示没有权限。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/pages/` | 权限管理各页 |
| `src/api/` | 登录和 `/access` 请求 |
| `src/session.tsx` | 先确认登录再渲染后台 |
| `src/navigation.ts` | 侧栏菜单和页面路径 |
| `src/App.tsx` | React Router 路由，按当前用户菜单动态注册页面 |

界面组件来自 `@ai-admin/component-kit`。整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
