import { z } from "zod";
import {
  actionCatalog,
  EventBindingSchema,
  EventFlowSchema,
  validateEventSpec,
} from "./events";

export const componentTypes = [
  "Stack",
  "Row",
  "Column",
  "Grid",
  "Card",
  "Dialog",
  "Tabs",
  "Tab",
  "Service",
  "Heading",
  "Button",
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
  children?: TableColumn[];
};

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
    children: z.array(TableColumnSchema).optional(),
  })),
);

export const TablePropsSchema = z.object({
  title: z.string(),
  description: z.string(),
  columns: z.array(TableColumnSchema),
  pagination: z.boolean(),
  showHeader: z.boolean().default(true),
  rowSelection: z.enum(["none", "checkbox", "radio"]).default("none"),
  mergeFields: z.array(z.string()).optional(),
  merge: z.union([z.array(z.string()), z.string()]).optional(),
  showIndex: z.boolean().optional(),
  showSummary: z.boolean().optional(),
  height: z.number().int().min(160).max(800).optional(),
  hoverColor: z.string().optional(),
  source: PageSourceSchema.optional(),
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
  DialogElementSchema,
  TabsElementSchema,
  TabElementSchema,
  ServiceElementSchema,
  HeadingElementSchema,
  ButtonElementSchema,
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
    }

    validateEventSpec(spec, {
      addIssue: (issue) => ctx.addIssue({ code: "custom", path: issue.path, message: issue.message }),
    });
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
    description: "操作按钮。title 是按钮文字，description 是说明，action 是动作标识。",
    schema: ButtonElementSchema,
  },
  {
    type: "SearchBar" as const,
    grain: "block" as const,
    description: "搜索栏。字段可以是输入、选择、双列选择或日期。选择可多选，optionsSource 可接远程选项，params 可带 useFieldList、pageSize 和固定条件。searchKeys 声明可搜索的请求参数，选择和双列搜索时会把关键字写到这些参数上。outputKey 是查询时提交的参数名，单选默认用字段名，多选默认用字段名加 List。双列选择的远程选项按页加载，每页 10 条，滚动到底加载下一页。日期可以是单日、范围、月份或日期时间。layout 为 inline 时标签和控件在同一行，四种字段都支持，查询和重置在搜索栏右侧；为 vertical 时标签在控件上方。",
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
    description: "画布表格。source 是这张表自己的列表接口，查询、翻页和刷新都请求它，不使用页面公共数据源。列组件与搜索栏相同：输入、选择、双列选择、日期，也可以是文本、链接、标签、按钮、开关。widget 为 group 且带 children 时形成复合表头。选择和双列可用列上的 optionsSource 调远程选项。列可打开表头筛选。formatter 格式化单元格：date、datetime、number、percent，或函数 (value, row, page) => ...。page.state 是页面状态，按名称读取，page.data 是当前数据源的对象结果，page.records 是当前列表，page.total 是总条数，page.query 是搜索条件，page.source 是这张表的数据源。page.sources 里页面和区域数据源带 data，表格数据源带 records。mergeFields 只列出允许合并的列，不会因为单元格显示值相同就合并。merge 是合并键，可以是字符串数组，表示行上的锚点字段，相邻行这些字段的值都相同且不为空才合并；也可以是函数 (row, field) => [...]，必须返回数组，相邻行返回的数组相同才合并。",
    schema: TableElementSchema,
  },
  {
    type: "TreeTable" as const,
    grain: "block" as const,
    description:
      "树表格。source 是列表接口。treeField 是显示展开箭头的列。接口返回平铺记录时，用 nodeKey 作为节点字段，parentField 作为上级字段，组件会把下级收进 childrenKey，默认 children。接口已经返回 children 时，parentField 留空。树表会按页把列表取全，默认不分页。列配置与表格相同。",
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
export type PageState = z.infer<typeof PageStateSchema>;
export type SearchField = z.infer<typeof SearchFieldSchema>;
export type StackProps = z.infer<typeof StackPropsSchema>;
export type FlowProps = z.infer<typeof FlowPropsSchema>;
export type GridProps = z.infer<typeof GridPropsSchema>;
export type CardProps = z.infer<typeof CardPropsSchema>;
export type DialogProps = z.infer<typeof DialogPropsSchema>;
export type TabsProps = z.infer<typeof TabsPropsSchema>;
export type TabProps = z.infer<typeof TabPropsSchema>;
export type HeadingProps = z.infer<typeof HeadingPropsSchema>;
export type ButtonProps = z.infer<typeof ButtonPropsSchema>;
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

export const specJsonSchema = z.toJSONSchema(
  SpecSchema,
  jsonSchemaOptions,
) as JsonSchema;

export const catalogDocument = {
  catalogId: "ai-admin.components",
  version: "2.43.0",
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
          columns: [{ title: "名称", dataIndex: "name", sortable: true }],
          pagination: true,
          showHeader: true,
          rowSelection: "none",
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
          columns: [{ title: "名称", dataIndex: "name" }],
          pagination: false,
          showHeader: true,
          rowSelection: "none",
          treeField: "name",
          nodeKey: "id",
          parentField: "",
          childrenKey: "children",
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
  },
  root: "stack",
});

if (!parsedSample.success) {
  throw new Error("组件默认值不符合 Spec");
}

export const layoutTypes = ["Stack", "Row", "Column", "Grid", "Card", "Dialog", "Tabs", "Tab", "Service"] as const;

export function isLayoutElement(
  element: SpecElement,
): element is Extract<SpecElement, { type: (typeof layoutTypes)[number] }> {
  return (layoutTypes as readonly string[]).includes(element.type);
}

export function readChildren(element: SpecElement | null | undefined) {
  if (!element || !isLayoutElement(element)) {
    return null;
  }
  return element.children;
}
