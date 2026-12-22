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

当前目录版本：`catalogDocument.version` 为 `2.36.0`。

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

用 `SpecSchema` 解析。搜索栏、表单、表格列上的远程选项配置是 `optionsSource`（`url`、`method`、`listKey`、`valueKey`、`labelKey`、`descriptionKey`）。旧数据里的字段级 `source` 会在解析时迁到 `optionsSource`。表格自己的列表接口仍写在 `Table.props.source`。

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
