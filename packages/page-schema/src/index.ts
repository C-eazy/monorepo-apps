import { z } from "zod";
import {
  actionCatalog,
  ConditionSchema,
  EventBindingSchema,
  EventFlowSchema,
  validateEventSpec,
  type Condition,
} from "./events";
import {
  ParentLinkSchema,
  parentLinkOf,
  parentLinkParam,
  type ParentLink,
} from "./parent-link";

export const componentTypes = [
  "Stack",
  "Row",
  "Column",
  "Grid",
  "Card",
  "Split",
  "Dialog",
  "Tabs",
  "Tab",
  "Service",
  "Heading",
  "Button",
  "Toolbar",
  "SearchBar",
  "Form",
  "Table",
  "TreeTable",
  "Gantt",
] as const;

export const ComponentTypeSchema = z.enum(componentTypes);

export const SearchFieldTypeSchema = z.enum([
  "input",
  "select",
  "resizeSelect",
  "date",
]);

export const FieldOptionSchema = z.object({
  value: z.string(),
  label: z.string(),
  description: z.string().optional(),
});

export const RemoteSourceSchema = z.object({
  url: z.string(),
  method: z.enum(["GET", "POST"]).optional(),
  listKey: z.string().optional(),
  valueKey: z.string().optional(),
  labelKey: z.string().optional(),
  descriptionKey: z.string().optional(),
  searchKeys: z.array(z.string()).optional(),
  params: z.record(z.string(), z.unknown()).optional(),
});

function migrateSearchKeys(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }
  const record = { ...(value as Record<string, unknown>) };
  if (!Array.isArray(record.searchKeys)) {
    const keys = [record.labelSearchKey, record.descriptionSearchKey]
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);
    if (keys.length > 0) {
      record.searchKeys = [...new Set(keys)];
    }
  }
  delete record.labelSearchKey;
  delete record.descriptionSearchKey;
  return record;
}

function withOptionsSource(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }
  const record = value as Record<string, unknown>;
  const source = "optionsSource" in record ? record.optionsSource : "source" in record ? record.source : undefined;
  if (source === undefined) {
    return value;
  }
  const rest = { ...record };
  delete rest.source;
  return { ...rest, optionsSource: migrateSearchKeys(source) };
}

export const PageSourceSchema = z.object({
  url: z.string(),
  method: z.enum(["GET", "POST"]).optional(),
  dataKey: z.string().optional(),
  listKey: z.string().optional(),
  totalKey: z.string().optional(),
});

export const WriteSourceSchema = z.object({
  url: z.string(),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).optional(),
});

export const TableApisSchema = z.object({
  create: WriteSourceSchema.optional(),
  update: WriteSourceSchema.optional(),
  remove: WriteSourceSchema.optional(),
  export: WriteSourceSchema.optional(),
  import: WriteSourceSchema.optional(),
});

export const PageStateSchema = z.record(z.string(), z.unknown());

export const StackPropsSchema = z.object({
  direction: z.enum(["vertical", "horizontal"]),
  align: z.enum(["start", "center", "end"]),
  gap: z.number().int().nonnegative(),
});

export const FlowPropsSchema = z.object({
  align: z.enum(["start", "center", "end"]),
  gap: z.number().int().nonnegative(),
});

export const GridPropsSchema = z.object({
  columns: z.number().int().min(1).max(6),
  gap: z.number().int().nonnegative(),
});

export const CardPropsSchema = z.object({
  title: z.string(),
});

export const SplitPropsSchema = z.object({
  direction: z.enum(["vertical", "horizontal"]).default("vertical"),
  ratio: z.number().int().min(20).max(80).default(50),
});

export const DialogPropsSchema = z.object({
  title: z.string(),
  width: z.number().int().min(360).max(1200).optional(),
});

export const TabsPropsSchema = z.object({
  type: z.enum(["line", "card"]).default("line"),
  size: z.enum(["small", "middle", "large"]).default("middle"),
  placement: z.enum(["top", "bottom", "start", "end"]).default("top"),
  centered: z.boolean().default(false),
});

export const TabPropsSchema = z.object({
  title: z.string(),
});

export const HeadingPropsSchema = z.object({
  title: z.string(),
  description: z.string(),
});

export const ButtonPropsSchema = z.object({
  title: z.string(),
  description: z.string(),
  action: z.string(),
  variant: z.enum(["primary", "default", "link"]).optional(),
});

export const ToolbarPropsSchema = z.object({
  align: z.enum(["start", "center", "end"]).default("start"),
  gap: z.number().int().nonnegative().default(8),
});

export const SearchFieldSchema = z.preprocess(
  withOptionsSource,
  z.object({
    name: z.string(),
    label: z.string(),
    type: SearchFieldTypeSchema,
    placeholder: z.string().optional(),
    defaultValue: z.string().optional(),
    width: z.number().int().min(120).max(480).optional(),
    disabled: z.boolean().optional(),
    multiple: z.boolean().optional(),
    outputKey: z.string().optional(),
    picker: z.enum(["date", "range", "month", "datetime"]).optional(),
    options: z.array(FieldOptionSchema).optional(),
    optionsSource: RemoteSourceSchema.optional(),
  }),
);

export const SearchBarPropsSchema = z.object({
  title: z.string(),
  description: z.string(),
  layout: z.enum(["vertical", "inline"]).optional(),
  fields: z.array(SearchFieldSchema),
});

export const FormFieldTypeSchema = z.enum(["input", "textarea", "number", "select", "resizeSelect", "date", "switch"]);

export const FormFieldSchema = z.preprocess(
  withOptionsSource,
  z.object({
    name: z.string(),
    label: z.string(),
    type: FormFieldTypeSchema,
    required: z.boolean().optional(),
    placeholder: z.string().optional(),
    defaultValue: z.string().optional(),
    span: z.number().int().min(1).max(3).optional(),
    disabled: z.boolean().optional(),
    multiple: z.boolean().optional(),
    outputKey: z.string().optional(),
    picker: z.enum(["date", "range", "month", "datetime"]).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    options: z.array(FieldOptionSchema).optional(),
    optionsSource: RemoteSourceSchema.optional(),
  }),
);

export function defaultFieldOutputKey(field: {
  name?: unknown;
  type?: unknown;
  multiple?: unknown;
}) {
  const name = typeof field.name === "string" ? field.name.trim() : "";
  const selectable = field.type === "select" || field.type === "resizeSelect";
  if (selectable && field.multiple === true && name) {
    return `${name}List`;
  }
  return name;
}

export function fieldOutputKey(field: {
  name: string;
  type?: string;
  multiple?: boolean;
  outputKey?: string;
}) {
  const custom = field.outputKey?.trim();
  return custom || defaultFieldOutputKey(field);
}

export const FormPropsSchema = z.object({
  title: z.string(),
  description: z.string(),
  columns: z.number().int().min(1).max(3),
  labelWidth: z.number().int().min(48).max(240).optional(),
  fields: z.array(FormFieldSchema),
});

export type ColumnRule = boolean | string | Condition | Condition[];

export type TableColumn = {
  title: string;
  dataIndex: string;
  width?: number;
  minWidth?: number;
  align?: "left" | "center" | "right";
  sortable?: boolean;
  fixed?: "left" | "right";
  widget?:
    | "text"
    | "input"
    | "select"
    | "resizeSelect"
    | "date"
    | "link"
    | "tag"
    | "button"
    | "switch"
    | "group";
  placeholder?: string;
  options?: FieldOption[];
  optionsSource?: RemoteSource;
  showOverflow?: boolean;
  filterable?: boolean;
  merge?: boolean;
  formatter?: string;
  required?: ColumnRule;
  editable?: ColumnRule;
  children?: TableColumn[];
};

export const ColumnRuleSchema: z.ZodType<ColumnRule> = z.union([
  z.boolean(),
  z.string(),
  ConditionSchema,
  z.array(ConditionSchema),
]);

export const TableColumnSchema: z.ZodType<TableColumn> = z.lazy(() =>
  z.preprocess(withOptionsSource, z.object({
    title: z.string(),
    dataIndex: z.string(),
    width: z.number().int().positive().optional(),
    minWidth: z.number().int().positive().optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    sortable: z.boolean().optional(),
    fixed: z.enum(["left", "right"]).optional(),
    widget: z
      .enum([
        "text",
        "input",
        "select",
        "resizeSelect",
        "date",
        "link",
        "tag",
        "button",
        "switch",
        "group",
      ])
      .optional(),
    placeholder: z.string().optional(),
    options: z.array(FieldOptionSchema).optional(),
    optionsSource: RemoteSourceSchema.optional(),
    showOverflow: z.boolean().optional(),
    filterable: z.boolean().optional(),
    merge: z.boolean().optional(),
    formatter: z.string().optional(),
    required: ColumnRuleSchema.optional(),
    editable: ColumnRuleSchema.optional(),
    children: z.array(TableColumnSchema).optional(),
  })),
);

export const TablePropsSchema = z.object({
  title: z.string(),
  description: z.string(),
  columns: z.array(TableColumnSchema),
  pagination: z.boolean(),
  showHeader: z.boolean().default(true),
  rowSelection: z.enum(["none", "checkbox", "radio"]).default("checkbox"),
  mergeFields: z.array(z.string()).optional(),
  merge: z.union([z.array(z.string()), z.string()]).optional(),
  showIndex: z.boolean().optional(),
  showSummary: z.boolean().optional(),
  height: z.number().int().min(160).max(800).optional(),
  hoverColor: z.string().optional(),
  rowKey: z.string().optional(),
  inlineEdit: z.boolean().default(true),
  source: PageSourceSchema.optional(),
  apis: TableApisSchema.optional(),
  parentLink: ParentLinkSchema.optional(),
});

export const TreeTablePropsSchema = TablePropsSchema.extend({
  treeField: z.string().min(1),
  nodeKey: z.string().default("id"),
  parentField: z.string().optional(),
  childrenKey: z.string().default("children"),
});

export const GanttPropsSchema = z.object({
  title: z.string(),
  description: z.string(),
  columns: z.array(TableColumnSchema),
  startField: z.string().default("start"),
  endField: z.string().default("end"),
  progressField: z.string().default("progress"),
  scale: z.enum(["day", "week", "month"]).default("day"),
  tableWidth: z.number().int().min(160).max(800).optional(),
  height: z.number().int().min(240).max(800).optional(),
  showProgress: z.boolean().default(true),
  showToday: z.boolean().default(true),
});

const StackElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Stack"),
  props: StackPropsSchema,
  children: z.array(z.string()),
});

const RowElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Row"),
  props: FlowPropsSchema,
  children: z.array(z.string()),
});

const ColumnElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Column"),
  props: FlowPropsSchema,
  children: z.array(z.string()),
});

const GridElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Grid"),
  props: GridPropsSchema,
  children: z.array(z.string()),
});

const CardElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Card"),
  props: CardPropsSchema,
  children: z.array(z.string()),
});

const SplitElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Split"),
  props: SplitPropsSchema,
  children: z.array(z.string()),
});

const DialogElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Dialog"),
  props: DialogPropsSchema,
  children: z.array(z.string()),
});

const TabsElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Tabs"),
  props: TabsPropsSchema,
  children: z.array(z.string()),
});

const TabElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Tab"),
  props: TabPropsSchema,
  children: z.array(z.string()),
});

const ServiceElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Service"),
  props: PageSourceSchema,
  children: z.array(z.string()),
});

const HeadingElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Heading"),
  props: HeadingPropsSchema,
  children: z.array(z.string()).default([]),
});

const ButtonElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Button"),
  props: ButtonPropsSchema,
  children: z.array(z.string()).default([]),
});

const ToolbarElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Toolbar"),
  props: ToolbarPropsSchema,
  children: z.array(z.string()).default([]),
});

const SearchBarElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("SearchBar"),
  props: SearchBarPropsSchema,
  children: z.array(z.string()).default([]),
});

const FormElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Form"),
  props: FormPropsSchema,
  children: z.array(z.string()).default([]),
});

const TableElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Table"),
  props: TablePropsSchema,
  children: z.array(z.string()).default([]),
});

const TreeTableElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("TreeTable"),
  props: TreeTablePropsSchema,
  children: z.array(z.string()).default([]),
});

const GanttElementSchema = z.object({
  id: z.string().min(1),
  type: z.literal("Gantt"),
  props: GanttPropsSchema,
  children: z.array(z.string()).default([]),
});

export const ElementSchema = z.discriminatedUnion("type", [
  StackElementSchema,
  RowElementSchema,
  ColumnElementSchema,
  GridElementSchema,
  CardElementSchema,
  SplitElementSchema,
  DialogElementSchema,
  TabsElementSchema,
  TabElementSchema,
  ServiceElementSchema,
  HeadingElementSchema,
  ButtonElementSchema,
  ToolbarElementSchema,
  SearchBarElementSchema,
  FormElementSchema,
  TableElementSchema,
  TreeTableElementSchema,
  GanttElementSchema,
]);

export const SpecSchema = z
  .object({
    root: z.string().min(1),
    elements: z.record(z.string(), ElementSchema),
    source: PageSourceSchema.optional(),
    state: PageStateSchema.optional(),
    events: z.record(z.string(), EventFlowSchema).optional(),
    bindings: z.array(EventBindingSchema).optional(),
  })
  .superRefine((spec, ctx) => {
    if (!spec.elements[spec.root]) {
      ctx.addIssue({
        code: "custom",
        path: ["root"],
        message: "root 必须是 elements 里的一个节点 id",
      });
    }

    for (const [id, element] of Object.entries(spec.elements)) {
      if (element.id !== id) {
        ctx.addIssue({
          code: "custom",
          path: ["elements", id, "id"],
          message: "组件 id 必须和 elements 的 key 相同",
        });
      }
      if (!("children" in element)) {
        continue;
      }
      for (const childId of element.children) {
        if (!spec.elements[childId]) {
          ctx.addIssue({
            code: "custom",
            path: ["elements", id, "children"],
            message: `节点 ${id} 引用了不存在的子节点 ${childId}`,
          });
        }
      }
      if (element.type === "Split" && element.children.length !== 2) {
        ctx.addIssue({
          code: "custom",
          path: ["elements", id, "children"],
          message: "分栏必须正好有两个面板",
        });
      }
      if (element.type === "Toolbar" || element.type === "Table" || element.type === "TreeTable") {
        for (const childId of element.children) {
          if (spec.elements[childId]?.type === "Split") {
            ctx.addIssue({
              code: "custom",
              path: ["elements", id, "children"],
              message: "分栏不能放进工具栏或表格",
            });
          }
        }
      }
    }

    validateEventSpec(spec, {
      addIssue: (issue) => ctx.addIssue({ code: "custom", path: issue.path, message: issue.message }),
    });

    for (const [id, element] of Object.entries(spec.elements)) {
      const link = parentLinkOf(element);
      if (!link) {
        continue;
      }
      const path = ["elements", id, "props", "parentLink"] as const;
      if (link.table === id) {
        ctx.addIssue({
          code: "custom",
          path: [...path, "table"],
          message: "上级表格不能指向自己",
        });
      }
      const parent = spec.elements[link.table];
      if (!parent || (parent.type !== "Table" && parent.type !== "TreeTable")) {
        ctx.addIssue({
          code: "custom",
          path: [...path, "table"],
          message: "上级表格必须是同一页里的表格或树表格",
        });
      }
      const seenParams = new Set<string>();
      link.filters.forEach((filter, index) => {
        const field = filter.field.trim();
        const param = parentLinkParam(filter);
        if (!field) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "filters", index, "field"],
            message: "过滤条件要填写父表字段",
          });
        }
        if (!param) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "filters", index, "param"],
            message: "过滤条件要填写子表参数",
          });
        } else if (seenParams.has(param)) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "filters", index, "param"],
            message: `子表参数「${param}」重复了`,
          });
        } else {
          seenParams.add(param);
        }
      });
      const walked = new Set<string>([id]);
      let cursor: string | undefined = link.table;
      while (cursor) {
        if (walked.has(cursor)) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "table"],
            message: "上级表格不能形成循环",
          });
          break;
        }
        walked.add(cursor);
        const next: ParentLink | undefined = parentLinkOf(spec.elements[cursor]);
        cursor = next?.table;
      }
    }
  });

const componentDefinitions = [
  {
    type: "Stack" as const,
    grain: "layout" as const,
    description: "层叠布局。direction 决定横排或竖排。",
    schema: StackElementSchema,
  },
  {
    type: "Row" as const,
    grain: "layout" as const,
    description: "横向布局。子节点从左到右排列。",
    schema: RowElementSchema,
  },
  {
    type: "Column" as const,
    grain: "layout" as const,
    description: "纵向布局。子节点从上到下排列。",
    schema: ColumnElementSchema,
  },
  {
    type: "Grid" as const,
    grain: "layout" as const,
    description: "栅格布局。columns 决定一行放几列。",
    schema: GridElementSchema,
  },
  {
    type: "Card" as const,
    grain: "layout" as const,
    description: "卡片容器。title 是卡片标题，内部可放其他组件。",
    schema: CardElementSchema,
  },
  {
    type: "Split" as const,
    grain: "layout" as const,
    description: "双面板分栏。direction 为 vertical 时上下分栏，horizontal 时左右分栏。ratio 是第一块占比，默认 50。必须正好两个子节点，拖入后会自动生成两个纵向面板。上下主从表把父表放上面板，子表放下面板。分栏占满页面剩余高度，面板内表格跟着剩余空间伸缩。预览和发布页可拖分隔条，只影响当前打开。",
    schema: SplitElementSchema,
  },
  {
    type: "Dialog" as const,
    grain: "layout" as const,
    description: "弹窗。在画布里配置弹窗中的页面，按钮或单元格的点击事件用「打开弹窗」打开它，用「关闭弹窗」关掉。title 是标题，width 是宽度。里面的表格使用自己的列表接口，弹窗打开后才请求。",
    schema: DialogElementSchema,
  },
  {
    type: "Tabs" as const,
    grain: "layout" as const,
    description: "页签容器。每个子节点是一个页签，同一时间只显示当前页里的组件。type 为 line 或 card，size 为 small、middle 或 large，placement 为 top、bottom、start 或 end，centered 决定页签是否居中。",
    schema: TabsElementSchema,
  },
  {
    type: "Tab" as const,
    grain: "layout" as const,
    description: "页签页。title 是页签上的文字，内部放这一页要显示的表格或其他组件。",
    schema: TabElementSchema,
  },
  {
    type: "Service" as const,
    grain: "data" as const,
    description: "区域公共数据。页面出现时请求，供这块区域里的后续事件使用。结果按对象保存，dataKey 是结果字段，默认 data。请求不带分页。表格列表接口配在表格自己的 source 上。url 是接口地址，method 为 GET 或 POST。",
    schema: ServiceElementSchema,
  },
  {
    type: "Heading" as const,
    grain: "block" as const,
    description: "页面标题。title 是主标题，description 是说明。",
    schema: HeadingElementSchema,
  },
  {
    type: "Button" as const,
    grain: "block" as const,
    description: "操作按钮。title 是按钮文字，description 是说明，action 是动作标识。variant 为 primary、default 或 link。未填时，新增用主按钮，删除、导入、导出、保存用次按钮。表格工具栏里未绑点击事件时，add、remove、import、export、save 会走表格默认行为。保存用表格上的新增、修改接口，删除和导出用表格上对应的接口。",
    schema: ButtonElementSchema,
  },
  {
    type: "Toolbar" as const,
    grain: "layout" as const,
    description: "表格工具栏。放在表格或树表格里，显示在标题行左侧。子节点只能是按钮。默认按钮是新增、删除、导入、导出、保存。align 是对齐，gap 是间距。",
    schema: ToolbarElementSchema,
  },
  {
    type: "SearchBar" as const,
    grain: "block" as const,
    description: "搜索栏。字段可以是输入、选择、双列选择或日期。选择可多选，optionsSource 可接远程选项，打开下拉时才请求，params 可带 useFieldList、pageSize 和固定条件。searchKeys 声明可搜索的请求参数，选择和双列搜索时会把关键字写到这些参数上。outputKey 是查询时提交的参数名，单选默认用字段名，多选默认用字段名加 List。双列选择的远程选项按页加载，每页 10 条，滚动到底加载下一页。日期可以是单日、范围、月份或日期时间。layout 为 inline 时标签和控件在同一行，四种字段都支持，查询和重置在搜索栏右侧；为 vertical 时标签在控件上方。",
    schema: SearchBarElementSchema,
  },
  {
    type: "Form" as const,
    grain: "block" as const,
    description:
      "表单。用来新增和编辑一条数据，通常放在弹窗里。字段可以是输入、多行文本、数字、选择、双列选择、日期、开关，required 表示必填，span 是占几列，选择和双列可用 optionsSource 调远程选项。searchKeys 声明可搜索的请求参数。outputKey 是提交时的参数名，单选默认用字段名，多选默认用字段名加 List。回填仍按字段名取值。双列选择的远程选项按页加载，每页 10 条，滚动到底加载下一页。columns 是一行几列。表单的值不会自己提交：事件里用「填充表单」把行数据写进去，用「校验表单」拿到填好的数据，再连到「请求」的数据入参。",
    schema: FormElementSchema,
  },
  {
    type: "Table" as const,
    grain: "block" as const,
    description: "画布表格。source 是这张表自己的列表接口，查询、翻页和刷新都请求它，不使用页面公共数据源。parentLink 表示这张表跟着上级表格的当前行查询：table 是上级表格 id，filters 里 param 是子表参数、field 是父表字段，param 省略时与 field 相同。配了 parentLink 的表等上级当前行确定后再请求；上级没有当前行时保持空表。一张上级表可以带多张子表，子表可以分开放在不同页签里。apis.create、apis.update、apis.remove、apis.export、apis.import 分别是新增、修改、删除、导出、导入接口。导入接口用 multipart/form-data 上传 Excel，异步处理，整批校验通过后按编号新增或更新；没配时列表地址以 /query 结尾就按它拼 /import，否则仍读本地 CSV 插入表格。列组件与搜索栏相同：输入、选择、双列选择、日期，也可以是文本、链接、标签、按钮、开关。widget 为 group 且带 children 时形成复合表头。选择和双列可用列上的 optionsSource 调远程选项。列可打开表头筛选。formatter 格式化单元格：date、datetime、number、percent，或函数 (value, row, page) => ...。page.state 是页面状态，按名称读取，page.data 是当前数据源的对象结果，page.records 是当前列表，page.total 是总条数，page.query 是搜索条件，page.source 是这张表的数据源。page.sources 里页面和区域数据源带 data，表格数据源带 records。mergeFields 只列出允许合并的列，不会因为单元格显示值相同就合并。merge 是合并键，可以是字符串数组，表示行上的锚点字段，相邻行这些字段的值都相同且不为空才合并；也可以是函数 (row, field) => [...]，必须返回数组，相邻行返回的数组相同才合并。inlineEdit 默认打开，输入、选择、日期列可直接改单元格，editable 再按行收窄。关掉 inlineEdit 后单元格只读，「新增行」会打开弹窗填写。required 和 editable 可以是开关、条件，或函数 (row, page) => boolean。条件按当前行计算，路径可以是行字段、$isNew，或 page.state 下的页面状态。rowKey 是行主键，默认 id；主键为空或 $isNew 为 true 时视为新增行。单元格改完会触发 change，联动写在事件里，用「写入当前行」回写其他列。rowSelection 默认多选。改过的单元格左上角显示红色角标，改动的行和新增的行会自动勾上。保存先校验有勾选行，再只提交勾选行里已修改的部分；没勾选或勾选行没改动时提示，不发请求。rowSelection 为 none 时保存全部已修改的行。保存时新增行走 apis.create，修改行走 apis.update；没配时按列表地址去掉 /query 后分别 POST、PUT。请求体是 { list }。删除配了 apis.remove 时提交已落库行的 id，没配时只删本地行。导出全部数据时优先用 apis.export，没配时按列表地址拼 /export。保存前用「校验表格」检查必填。工具栏放在表格里，显示在标题行左侧。工具栏按钮默认是新增、删除、导入、导出、保存。",
    schema: TableElementSchema,
  },
  {
    type: "TreeTable" as const,
    grain: "block" as const,
    description:
      "树表格。source 是列表接口。parentLink 与表格相同，用来跟着上级表格的当前行查询。apis.create、apis.update、apis.remove、apis.export、apis.import 分别是新增、修改、删除、导出、导入接口。导入接口用 multipart/form-data 上传 Excel，异步处理，整批校验通过后按编号新增或更新；没配时列表地址以 /query 结尾就按它拼 /import，否则仍读本地 CSV 插入表格。treeField 是显示展开箭头的列。接口返回平铺记录时，用 nodeKey 作为节点字段，parentField 作为上级字段，组件会把下级收进 childrenKey，默认 children。接口已经返回 children 时，parentField 留空。树表会按页把列表取全，默认不分页。列配置与表格相同，inlineEdit 默认打开。关掉后单元格只读，「新增行」打开弹窗填写。rowSelection 默认多选。改过的单元格左上角显示红色角标，改动的行和新增的行会自动勾上。保存先校验有勾选行，再只提交勾选行里已修改的部分。保存时新增行走 apis.create，修改行走 apis.update；没配时按列表地址去掉 /query 后分别 POST、PUT。删除配了 apis.remove 时提交已落库行及其下级的 id。工具栏放在树表里，显示在标题行左侧。工具栏按钮默认是新增、删除、导入、导出、保存。新增时数据里带上级字段，新行会挂到对应节点下。",
    schema: TreeTableElementSchema,
  },
  {
    type: "Gantt" as const,
    grain: "block" as const,
    description: "甘特图。左侧任务表的列与表格相同。任务用 startField、endField 画时间条，progressField 画完成进度，子任务放在 children，任务主键是 id。scale 为 day、week 或 month。showToday 标出今天。",
    schema: GanttElementSchema,
  },
];

function propNames(schema: { shape: { props: { shape: object } } }) {
  return Object.keys(schema.shape.props.shape);
}

const jsonSchemaOptions = { target: "draft-2020-12" } as const;

export interface JsonSchema {
  type?: string;
  enum?: string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  additionalProperties?: boolean;
  description?: string;
  default?: unknown;
  $schema?: string;
  $defs?: Record<string, JsonSchema>;
  $ref?: string;
}

export const componentCatalog = componentDefinitions.map((definition) => ({
  type: definition.type,
  grain: definition.grain,
  description: definition.description,
  props: propNames(definition.schema),
  propsSchema: z.toJSONSchema(
    definition.schema.shape.props,
    jsonSchemaOptions,
  ) as JsonSchema,
}));

export type ComponentType = z.infer<typeof ComponentTypeSchema>;
export type SearchFieldType = z.infer<typeof SearchFieldTypeSchema>;
export type FieldOption = z.infer<typeof FieldOptionSchema>;
export type RemoteSource = z.infer<typeof RemoteSourceSchema>;
export type PageSource = z.infer<typeof PageSourceSchema>;
export type WriteSource = z.infer<typeof WriteSourceSchema>;
export type TableApis = z.infer<typeof TableApisSchema>;
export type { ParentLink, ParentLinkFilter } from "./parent-link";
export type PageState = z.infer<typeof PageStateSchema>;
export type SearchField = z.infer<typeof SearchFieldSchema>;
export type StackProps = z.infer<typeof StackPropsSchema>;
export type FlowProps = z.infer<typeof FlowPropsSchema>;
export type GridProps = z.infer<typeof GridPropsSchema>;
export type CardProps = z.infer<typeof CardPropsSchema>;
export type SplitProps = z.infer<typeof SplitPropsSchema>;
export type DialogProps = z.infer<typeof DialogPropsSchema>;
export type TabsProps = z.infer<typeof TabsPropsSchema>;
export type TabProps = z.infer<typeof TabPropsSchema>;
export type HeadingProps = z.infer<typeof HeadingPropsSchema>;
export type ButtonProps = z.infer<typeof ButtonPropsSchema>;
export type ToolbarProps = z.infer<typeof ToolbarPropsSchema>;
export type SearchBarProps = z.infer<typeof SearchBarPropsSchema>;
export type FormFieldType = z.infer<typeof FormFieldTypeSchema>;
export type FormField = z.infer<typeof FormFieldSchema>;
export type FormProps = z.infer<typeof FormPropsSchema>;
export type TableProps = z.infer<typeof TablePropsSchema>;
export type TreeTableProps = z.infer<typeof TreeTablePropsSchema>;
export type GanttProps = z.infer<typeof GanttPropsSchema>;
export type SpecElement = z.infer<typeof ElementSchema>;
export type Spec = z.infer<typeof SpecSchema>;

export {
  actionByName,
  actionCatalog,
  conditionOpLabels,
  conditionOps,
  conditionText,
  eventTriggers,
  interactionSlots,
  portKindLabels,
  portKinds,
  triggerLabels,
  type ActionField,
  type BindingTrigger,
  type Condition,
  type EventBinding,
  type EventFlow,
  type EventTrigger,
  type FlowEdge,
  type FlowNode,
  type FlowPort,
} from "./events";

export {
  childTablesOf,
  isTableLike,
  mergeParentQuery,
  parentLinkOf,
  parentLinkParam,
  parentLinkQuery,
  parentTablesOf,
  stripParentQuery,
  tableChildrenKeyOf,
  tableRowKeyOf,
  ParentLinkFilterSchema,
  ParentLinkSchema,
} from "./parent-link";

export const specJsonSchema = z.toJSONSchema(
  SpecSchema,
  jsonSchemaOptions,
) as JsonSchema;

export const catalogDocument = {
  catalogId: "ai-admin.components",
  version: "2.56.0",
  jsonSchema: "https://json-schema.org/draft/2020-12/schema",
  components: componentCatalog,
  actions: actionCatalog,
  spec: specJsonSchema,
};

export function createElementId() {
  return crypto.randomUUID();
}

export function createElement(type: ComponentType, id: string): SpecElement {
  switch (type) {
    case "Stack":
      return {
        id,
        type,
        props: { direction: "vertical", align: "start", gap: 16 },
        children: [],
      };
    case "Row":
      return { id, type, props: { align: "start", gap: 12 }, children: [] };
    case "Column":
      return { id, type, props: { align: "start", gap: 16 }, children: [] };
    case "Grid":
      return { id, type, props: { columns: 2, gap: 16 }, children: [] };
    case "Card":
      return { id, type, props: { title: "卡片" }, children: [] };
    case "Split":
      return { id, type, props: { direction: "vertical", ratio: 50 }, children: [] };
    case "Dialog":
      return { id, type, props: { title: "弹窗", width: 720 }, children: [] };
    case "Tabs":
      return {
        id,
        type,
        props: { type: "line", size: "middle", placement: "top", centered: false },
        children: [],
      };
    case "Tab":
      return { id, type, props: { title: "页签" }, children: [] };
    case "Service":
      return { id, type, props: { url: "" }, children: [] };
    case "Heading":
      return { id, type, props: { title: "新标题", description: "" }, children: [] };
    case "Button":
      return {
        id,
        type,
        props: { title: "新按钮", description: "", action: "custom" },
        children: [],
      };
    case "Toolbar":
      return {
        id,
        type,
        props: { align: "start", gap: 8 },
        children: [],
      };
    case "SearchBar":
      return {
        id,
        type,
        props: {
          title: "搜索",
          description: "",
          layout: "inline",
          fields: [{ name: "keyword", label: "关键词", type: "input" }],
        },
        children: [],
      };
    case "Form":
      return {
        id,
        type,
        props: {
          title: "表单",
          description: "",
          columns: 1,
          fields: [
            { name: "name", label: "名称", type: "input", required: true },
            { name: "remark", label: "备注", type: "textarea" },
          ],
        },
        children: [],
      };
    case "Table":
      return {
        id,
        type,
        props: {
          title: "列表",
          description: "",
          columns: [{ title: "名称", dataIndex: "name", sortable: true, widget: "input" }],
          pagination: true,
          showHeader: true,
          rowSelection: "checkbox",
          inlineEdit: true,
        },
        children: [],
      };
    case "TreeTable":
      return {
        id,
        type,
        props: {
          title: "树表",
          description: "",
          columns: [{ title: "名称", dataIndex: "name", widget: "input" }],
          pagination: false,
          showHeader: true,
          rowSelection: "checkbox",
          treeField: "name",
          nodeKey: "id",
          parentField: "",
          childrenKey: "children",
          inlineEdit: true,
        },
        children: [],
      };
    case "Gantt":
      return {
        id,
        type,
        props: {
          title: "计划",
          description: "",
          columns: [
            { title: "任务", dataIndex: "name", width: 180 },
            { title: "开始", dataIndex: "start", width: 110 },
            { title: "结束", dataIndex: "end", width: 110 },
          ],
          startField: "start",
          endField: "end",
          progressField: "progress",
          scale: "day",
          showProgress: true,
          showToday: true,
        },
        children: [],
      };
  }
}

const sampleSpec = {
  root: "page",
  elements: Object.fromEntries(
    componentTypes.map((type) => {
      const id = type.toLowerCase();
      return [id, createElement(type, id)];
    }),
  ),
};

const parsedSample = SpecSchema.safeParse({
  ...sampleSpec,
  elements: {
    ...sampleSpec.elements,
    stack: {
      ...createElement("Stack", "stack"),
      children: ["heading", "button", "searchbar", "table"],
    },
    split: {
      ...createElement("Split", "split"),
      children: ["splitfirst", "splitsecond"],
    },
    splitfirst: createElement("Column", "splitfirst"),
    splitsecond: createElement("Column", "splitsecond"),
  },
  root: "stack",
});

if (!parsedSample.success) {
  throw new Error("组件默认值不符合 Spec");
}

export const layoutTypes = ["Stack", "Row", "Column", "Grid", "Card", "Split", "Dialog", "Tabs", "Tab", "Service", "Toolbar"] as const;

export const containerTypes = [...layoutTypes, "Table", "TreeTable"] as const;

export function isLayoutElement(
  element: SpecElement,
): element is Extract<SpecElement, { type: (typeof layoutTypes)[number] }> {
  return (layoutTypes as readonly string[]).includes(element.type);
}

export function isContainerElement(
  element: SpecElement,
): element is Extract<SpecElement, { type: (typeof containerTypes)[number] }> {
  return (containerTypes as readonly string[]).includes(element.type);
}

export function readChildren(element: SpecElement | null | undefined) {
  if (!element || !isContainerElement(element)) {
    return null;
  }
  return element.children;
}

export function specHasSplit(spec: Spec) {
  return Object.values(spec.elements).some((element) => element.type === "Split");
}

export function canPlace(parent: SpecElement, childType: ComponentType) {
  if (parent.type === "Toolbar") {
    return childType === "Button";
  }
  if (parent.type === "Table" || parent.type === "TreeTable") {
    return childType === "Toolbar";
  }
  if (childType === "Toolbar") {
    return false;
  }
  if (childType === "Tab") {
    return parent.type === "Tabs";
  }
  if (parent.type === "Tabs") {
    return false;
  }
  return isLayoutElement(parent);
}
