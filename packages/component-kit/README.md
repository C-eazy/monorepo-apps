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
| `Table` | 按表格规格渲染 VTable。行内编辑改过的单元格左上角显示红色角标。默认多选，改动的行和新增的行自动勾上。保存先校验有勾选行，再只提交勾选行里已修改的部分。保存优先走表格配置的新增、修改接口，没配时按列表地址去掉 `/query` 后分别 POST、PUT，成功后刷新列表。删除配了删除接口时提交已落库行，没配时只删本地行。点导出打开通用弹窗，可选字段。勾选行和当前页在浏览器生成文件后上传到我的导出，再本地下载。全部数据优先走配置的导出接口，没配时按列表地址拼 `/export`，等 SSE 通知后再下载。导入优先走配置的导入接口，没配时列表地址以 `/query` 结尾就拼 `/import`：用 `FormData` 上传 Excel 或 CSV，等 SSE 通知导入结果后刷新列表。两者都没有时读本地 CSV 插入表格。配了 `parentLink` 的子表等上级表格当前行确定后再查，点上级行会重查全部下级子表 |
| `SearchBar` | 搜索栏 |
| `Gantt` | 甘特图 |
| `Dialog` | 弹窗 |

`Split` 只负责布局，占满页面剩余高度，两块面板各自滚动。预览和发布页可以拖中间分隔条改比例，只影响当前打开，不写回页面规格。面板里的表格和树表高度跟着面板剩余空间走。

表单的值不会自己提交。事件里用「填充表单」写入行数据，用「校验表单」取出填好的数据，再接到「请求」。

选择类字段的远程选项走 `optionsSource`：`url`、`method`、`listKey`、`valueKey`、`labelKey`、`descriptionKey`、`searchKeys`、`params`。`params` 会随请求发出，可写 `useFieldList`、筛选条件和 `pageSize`。`searchKeys` 声明可搜索的请求参数。打开下拉时才请求远程选项。`Select` 搜索时把关键字写到与 `labelKey` 相同的参数，一次取出当前返回的列表，未写 `pageSize` 时按 100 条请求。`ResizeSelect` 会带上 `page`、`pageSize` 按页请求，每页 10 条，面板列表滚到底再加载下一页；名称搜索、描述搜索分别写到与 `labelKey`、`descriptionKey` 相同的参数。未填 `searchKeys` 时用 `labelKey`、`descriptionKey`。物料列表可配成 `["material","materialDesc"]`，接口按文本模糊匹配。

搜索栏和表单里的选择、双列用 `outputKey` 作为提交参数名。单选默认字段名，多选默认字段名加 `List`，例如字段名 `material` 多选时提交 `materialList`。表单回填仍按字段名取值。表格列继续用 `dataIndex` 读写行数据。

页面数据源和区域数据源按对象保存，`dataKey` 默认 `data`，请求不带分页。表格数据源按列表保存，带查询条件和分页。主从表用子表上的 `parentLink` 配置：上级表加载后默认当前行是第一行，树表取第一个根节点；点上级数据行会切换当前行并重查所有下级子表。当前行和勾选分开，当前行会高亮。子表新增行会带上当前上级条件。任一子表有未保存修改时，切换上级行或上级重查会先确认。事件函数里 `page.data` 是当前数据源的对象结果，`page.sources` 能读到每个数据源的 `data` 或 `records`。页面状态按名称读取，例如 `page.state.overview`。写入状态填名称 `overview`，写对象字段用 `overview.total`。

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
