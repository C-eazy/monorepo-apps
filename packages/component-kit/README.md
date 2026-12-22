# @ai-admin/component-kit

React 组件库。把 `@ai-admin/page-schema` 里的 Spec 渲染成页面，并提供管理端外壳、表格、表单、甘特图等物料。

`studio` 的画布和 `admin-web` 的运行时都用它。界面控件用 Ant Design，表格用 VTable 的 `ListTable`。需要 React 19。

包入口是 `src/index.ts`，直接以 TypeScript 源码被工作区引用。

## 命令

```bash
pnpm --dir packages/component-kit typecheck
pnpm dev:storybook
```

| 命令 | 作用 |
| --- | --- |
| `pnpm typecheck` | 类型检查 |
| `pnpm storybook` | Storybook，地址 `http://127.0.0.1:6006/` |
| `pnpm build-storybook` | 打包 Storybook |

根目录 `pnpm dev:storybook` 会启动同一套 Storybook。

## 页面运行时

| 导出 | 作用 |
| --- | --- |
| `JsonRenderPage` | 用 json-render 按现行 Spec 渲染整页 |
| `SchemaPage` | `JsonRenderPage` 的原有入口，同样按 Spec 渲染整页 |
| `PageRuntime` | 事件流、弹窗、表单的运行时 |
| `Form` | 按表单规格渲染字段 |
| `Table` | 按表格规格渲染 VTable |
| `SearchBar` | 搜索栏 |
| `Gantt` | 甘特图 |
| `Dialog` | 弹窗 |

表单的值不会自己提交。事件里用「填充表单」写入行数据，用「校验表单」取出填好的数据，再接到「请求」。

选择类字段的远程选项走 `optionsSource`，由 `loadRemoteOptions` 请求。

## 管理端物料

| 导出 | 作用 |
| --- | --- |
| `AdminShell` | 管理端外壳：侧栏、顶栏、页签、退出 |
| `TablePanel` | 带操作列的表格面板 |
| `CheckTree` | 勾选树，权限页用来选菜单 |
| `ComponentKitProvider` | Ant Design 中文和 App 上下文 |
| `SessionLoading` | 登录检查中的占位 |

字段组件：`Input`、`TextArea`、`Number`、`Switch`、`Select`、`ResizeSelect`、`Date`。

示例数据在 `src/fixtures/product-page.ts`，包括 `sampleProductPage`。`admin-web` 首页用它演示渲染。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/components/page/` | Spec 渲染、数据、事件流、表单状态 |
| `src/components/table/` | VTable 表格 |
| `src/components/form/` | 表单 |
| `src/components/layout/` | 布局和 `AdminShell` |
| `src/components/*.stories.tsx` | Storybook 用例 |

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
