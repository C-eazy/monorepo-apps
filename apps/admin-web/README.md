# admin-web

业务管理端。用 React + Vite 开发，开发地址是 `http://127.0.0.1:5173/`。

登录后按当前用户的权限码显示菜单。首页用组件库里的示例页面规格 `sampleProductPage`，通过 `SchemaPage` 渲染。权限管理页维护本租户的菜单、权限点、套餐、角色和用户授权。

浏览器请求走 `/api`，由 Vite 转到 `admin-api`（`http://127.0.0.1:4600`）。

## 启动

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

未登录时会跳到 Keycloak。`/api/auth/me` 返回当前用户、租户和权限码。

## 路由

| 路径 | 页面 | 需要的权限码 |
| --- | --- | --- |
| `/`、`/home` | 首页示例 | 登录即可 |
| `/menus` | 菜单管理 | `access.menu.read` |
| `/permissions` | 权限点配置 | `access.permission.read` |
| `/packages` | 租户套餐 | `access.package.read` |
| `/roles` | 角色管理 | `access.role.read` |
| `/users` | 用户授权 | `access.user.read` |

没有对应读权限时，菜单不显示，直接打开路径会提示没有权限。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/pages/` | 权限管理各页 |
| `src/api/` | 登录和 `/access` 请求 |
| `src/session.tsx` | 先确认登录再渲染后台 |
| `src/navigation.ts` | 路径路由和侧栏菜单 |

界面组件来自 `@ai-admin/component-kit`。整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
