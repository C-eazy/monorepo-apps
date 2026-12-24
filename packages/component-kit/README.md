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

选择类字段的远程选项走 `optionsSource`：`url`、`method`、`listKey`、`valueKey`、`labelKey`、`descriptionKey`、`searchKeys`、`params`。`params` 会随请求发出，可写 `useFieldList`、筛选条件和 `pageSize`。`searchKeys` 声明可搜索的请求参数。`Select` 搜索时把关键字写到与 `labelKey` 相同的参数，一次取出当前返回的列表，未写 `pageSize` 时按 100 条请求。`ResizeSelect` 会带上 `page`、`pageSize` 按页请求，每页 10 条，面板列表滚到底再加载下一页；名称搜索、描述搜索分别写到与 `labelKey`、`descriptionKey` 相同的参数。未填 `searchKeys` 时用 `labelKey`、`descriptionKey`。物料列表可配成 `["material","materialDesc"]`，接口按文本模糊匹配。

搜索栏和表单里的选择、双列用 `outputKey` 作为提交参数名。单选默认字段名，多选默认字段名加 `List`，例如字段名 `material` 多选时提交 `materialList`。表单回填仍按字段名取值。表格列继续用 `dataIndex` 读写行数据。

页面数据源和区域数据源按对象保存，`dataKey` 默认 `data`，请求不带分页。表格数据源按列表保存，带查询条件和分页。事件函数里 `page.data` 是当前数据源的对象结果，`page.sources` 能读到每个数据源的 `data` 或 `records`。页面状态按名称读取，例如 `page.state.overview`。写入状态填名称 `overview`，写对象字段用 `overview.total`。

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
