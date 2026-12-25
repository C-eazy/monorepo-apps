# @ai-admin/page-schema

页面规格的单一来源。用 Zod 定义组件树、数据源、页面状态和事件流，并导出组件目录和 JSON Schema。

`studio`、`admin-web`、`page-api`、`agent-api`、`component-kit` 都依赖它，保证设计、存储、生成、渲染用的是同一份结构。

包入口是 `src/index.ts`，直接以 TypeScript 源码被工作区引用。

## 命令

在仓库根目录：

```bash
pnpm --dir packages/page-schema typecheck
pnpm --dir packages/page-schema catalog
```

| 命令 | 作用 |
| --- | --- |
| `pnpm typecheck` | 类型检查 |
| `pnpm catalog` | 根据当前目录生成 `catalog.json` |

当前目录版本：`catalogDocument.version` 为 `2.56.0`。

## Spec

一份页面规格的形状是：

```ts
{
  root: string;
  elements: Record<string, SpecElement>;
  source?: PageSource;
  state?: Record<string, unknown>;
  events?: Record<string, EventFlow>;
  bindings?: EventBinding[];
}
```

`root` 必须是 `elements` 里的节点 id。每个节点的 `id` 必须和 `elements` 的 key 相同。布局节点的 `children` 只放子节点 id。

用 `SpecSchema` 解析。搜索栏、表单、表格列上的远程选项配置是 `optionsSource`（`url`、`method`、`listKey`、`valueKey`、`labelKey`、`descriptionKey`、`searchKeys`、`params`）。`params` 是静态请求参数，`POST` 进请求体，`GET` 进查询串。接口支持 `useFieldList` 时，可在 `params.useFieldList` 里指定返回字段并去重。`searchKeys` 是可搜索的请求参数名，例如 `["material","materialDesc"]`。普通选择把关键字写到与 `labelKey` 相同的那一项；双列的名称搜索、描述搜索分别写到与 `labelKey`、`descriptionKey` 相同的项。未填 `searchKeys` 时用 `labelKey`、`descriptionKey`。搜索栏和表单的选择字段用 `outputKey` 作为提交参数名，单选默认字段名，多选默认字段名加 `List`，例如 `materialList`。表单回填仍按字段名取值。旧数据里的字段级 `source` 会在解析时迁到 `optionsSource`。选择和双列的远程选项在打开下拉时才请求。双列选择会按页请求远程选项，每页 10 条，滚动到底加载下一页。表格自己的列表接口仍写在 `Table.props.source`，按 `listKey`、`totalKey` 取列表并带分页。子表跟着上级表格当前行查询时，在子表上写 `parentLink`：`table` 是上级表格 id，`filters` 里 `param` 是子表请求参数、`field` 是父表行字段，`param` 省略时与 `field` 相同。一张上级表可以带多张子表，子表可以分开放在不同页签里。配了 `parentLink` 的表等上级当前行确定后再请求，上级没有当前行时保持空表。子表自己的查询、重置、翻页和刷新都继续带上当前上级条件。页面数据源 `source` 和区域数据源 `Service` 按对象保存结果，`dataKey` 是结果字段，默认 `data`，请求不带分页。事件里用 `page.sources.page.data` 或 `page.sources[区域id].data` 读取。共享状态仍是 `state`，按名称存成对象，例如 `{ "overview": {} }`，读取用 `page.state.overview`，不发请求。事件里写入状态填名称 `overview`，写对象字段用 `overview.total`。表格列继续用 `dataIndex` 读写行数据。`inlineEdit` 默认打开，单元格可直接改；关掉后单元格只读，`addRow` 打开弹窗填写。列上的 `required`、`editable` 可以是开关、条件，或函数 `(row, page) => boolean`。条件按当前行计算。单元格改完触发 `change`，保存前用 `validateTable` 检查必填，联动回写用 `writeRow`。行内新增的行带 `$isNew`。`Toolbar` 放在 `Table` / `TreeTable` 里，显示在标题行左侧，子节点只能是按钮。按钮未绑点击时，`action` 为 `add`、`remove`、`export` 会分别新增行、删除勾选行、导出列表；绑了点击事件则只跑自定义流程。`Split` 是双面板分栏，必须正好两个子节点，不能放进工具栏或表格。`direction` 为 `vertical` 时上下分栏，`horizontal` 时左右分栏。`ratio` 是第一块占比，默认 50，范围 20 到 80。上下主从表把父表放上面板，子表放下面板；多张子表仍用 Tabs。

## 组件

| 类型 | 用途 |
| --- | --- |
| `Stack` / `Row` / `Column` / `Grid` | 布局 |
| `Card` / `Split` / `Dialog` / `Tabs` / `Tab` | 容器 |
| `Service` | 区域公共数据 |
| `Heading` / `Button` | 标题和按钮 |
| `Toolbar` | 表格工具栏，放在表格标题行左侧 |
| `SearchBar` | 搜索栏 |
| `Form` | 新增和编辑表单 |
| `Table` | 列表，用 VTable 渲染 |
| `TreeTable` | 树表格，按树列展开下级 |
| `Gantt` | 甘特图 |

`createElement(type, id)` 生成带默认属性的节点。`componentCatalog` 给设计器和生成 Agent 用。

## 事件

触发方式：`click`、`cellClick`、`cellDblClick`、`select`、`search`、`reset`、`change`、`load`。

动作：`reload`、`request`、`subflow`、`setState`、`confirm`、`open`、`openDialog`、`closeDialog`、`fillForm`、`validateForm`、`validateTable`、`writeRow`、`addRow`、`deleteRow`、`exportTable`。

## 主要导出

- `SpecSchema`、`Spec`、各类 props 类型
- `componentCatalog`、`catalogDocument`、`specJsonSchema`
- `createElement`、`createElementId`
- `actionCatalog`、`eventTriggers`、`validateEventSpec`

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
