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

当前目录版本：`catalogDocument.version` 为 `2.43.0`。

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

用 `SpecSchema` 解析。搜索栏、表单、表格列上的远程选项配置是 `optionsSource`（`url`、`method`、`listKey`、`valueKey`、`labelKey`、`descriptionKey`、`searchKeys`、`params`）。`params` 是静态请求参数，`POST` 进请求体，`GET` 进查询串。接口支持 `useFieldList` 时，可在 `params.useFieldList` 里指定返回字段并去重。`searchKeys` 是可搜索的请求参数名，例如 `["material","materialDesc"]`。普通选择把关键字写到与 `labelKey` 相同的那一项；双列的名称搜索、描述搜索分别写到与 `labelKey`、`descriptionKey` 相同的项。未填 `searchKeys` 时用 `labelKey`、`descriptionKey`。搜索栏和表单的选择字段用 `outputKey` 作为提交参数名，单选默认字段名，多选默认字段名加 `List`，例如 `materialList`。表单回填仍按字段名取值。旧数据里的字段级 `source` 会在解析时迁到 `optionsSource`。双列选择会按页请求远程选项，每页 10 条，滚动到底加载下一页。表格自己的列表接口仍写在 `Table.props.source`，按 `listKey`、`totalKey` 取列表并带分页。页面数据源 `source` 和区域数据源 `Service` 按对象保存结果，`dataKey` 是结果字段，默认 `data`，请求不带分页。事件里用 `page.sources.page.data` 或 `page.sources[区域id].data` 读取。共享状态仍是 `state`，按名称存成对象，例如 `{ "overview": {} }`，读取用 `page.state.overview`，不发请求。事件里写入状态填名称 `overview`，写对象字段用 `overview.total`。表格列继续用 `dataIndex` 读写行数据。

## 组件

| 类型 | 用途 |
| --- | --- |
| `Stack` / `Row` / `Column` / `Grid` | 布局 |
| `Card` / `Dialog` / `Tabs` / `Tab` | 容器 |
| `Service` | 区域公共数据 |
| `Heading` / `Button` | 标题和按钮 |
| `SearchBar` | 搜索栏 |
| `Form` | 新增和编辑表单 |
| `Table` | 列表，用 VTable 渲染 |
| `TreeTable` | 树表格，按树列展开下级 |
| `Gantt` | 甘特图 |

`createElement(type, id)` 生成带默认属性的节点。`componentCatalog` 给设计器和生成 Agent 用。

## 事件

触发方式：`click`、`cellClick`、`cellDblClick`、`select`、`search`、`reset`、`change`、`load`。

动作：`reload`、`request`、`subflow`、`setState`、`confirm`、`open`、`openDialog`、`closeDialog`、`fillForm`、`validateForm`。

## 主要导出

- `SpecSchema`、`Spec`、各类 props 类型
- `componentCatalog`、`catalogDocument`、`specJsonSchema`
- `createElement`、`createElementId`
- `actionCatalog`、`eventTriggers`、`validateEventSpec`

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
