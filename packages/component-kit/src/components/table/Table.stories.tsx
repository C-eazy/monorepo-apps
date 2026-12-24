import type { TableProps, ToolbarProps } from "@ai-admin/page-schema";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { sampleTable, sampleTableRecords } from "../../fixtures/product-page";
import { Button } from "../button/Button";
import { TableProvider, useTables } from "../page/table-state";
import { Toolbar } from "../toolbar/Toolbar";
import { Table } from "./Table";

type ToolbarButton = {
  title: string;
  description: string;
  action: string;
  variant?: "primary" | "default" | "link";
};

type TableStoryArgs = TableProps & {
  total: number;
  records: Record<string, unknown>[];
  loading: boolean;
  treeField?: string;
  parentField?: string;
  toolbarAlign?: ToolbarProps["align"];
  toolbarGap?: number;
  buttons?: ToolbarButton[];
  onPageChange: (page: number, pageSize: number) => void;
  onRefresh: () => void | Promise<void>;
};

const tableSchemaProps = {
  ...sampleTable.props,
  mergeFields: [] as string[],
  merge: [] as string[],
  rowKey: "id",
  inlineEdit: true,
} satisfies TableProps;

const hidden = { control: false, table: { disable: true } } as const;

const meta: Meta<TableStoryArgs> = {
  title: "Components/Table",
  args: {
    ...tableSchemaProps,
    total: 24,
    records: sampleTableRecords,
    loading: false,
    onPageChange: fn(),
    onRefresh: fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 800));
    }),
  } satisfies TableStoryArgs,
  argTypes: {
    title: { control: "text", description: "表格标题。" },
    description: { control: "text", description: "标题下方的说明。" },
    columns: {
      control: "object",
      description:
        "列配置。每列包含 title、dataIndex，可选 width、minWidth、align、sortable、fixed、widget、placeholder、options、optionsSource、showOverflow、filterable、merge、formatter、required、editable、children。required 和 editable 可以是开关、条件，或函数 (row, page) => boolean。widget 为 group 且带 children 时形成复合表头。",
    },
    pagination: { control: "boolean", description: "是否显示分页。" },
    showHeader: { control: "boolean", description: "是否显示表头。" },
    rowSelection: {
      control: "select",
      options: ["none", "checkbox", "radio"],
      description: "行选择方式。none 不选择，checkbox 多选，radio 单选。",
    },
    mergeFields: { control: "object", description: "按这些字段合并相邻单元格。" },
    merge: { control: "object", description: "合并规则。可以是字段名数组，或一段规则文本。" },
    showIndex: { control: "boolean", description: "是否显示序号列。" },
    showSummary: { control: "boolean", description: "是否显示合计行。" },
    height: { control: { type: "number", min: 160, max: 800 }, description: "表格高度，单位像素。" },
    hoverColor: { control: "color", description: "鼠标悬停行的背景色。" },
    rowKey: { control: "text", description: "行主键字段。默认 id。" },
    inlineEdit: { control: "boolean", description: "打开后可直接改单元格。关闭后单元格只读，新增走弹窗。" },
    source: {
      control: "object",
      description: "表格自己的列表接口。url 必填，method 为 GET 或 POST，listKey 取列表，totalKey 取总条数。",
    },
    total: { control: "number", description: "总条数，分页时使用。" },
    records: { control: "object", description: "当前页的行数据。" },
    loading: { control: "boolean", description: "打开后表格进入加载状态。" },
    onPageChange: hidden,
    onRefresh: hidden,
    treeField: hidden,
    parentField: hidden,
    toolbarAlign: hidden,
    toolbarGap: hidden,
    buttons: hidden,
  },
  render: ({
    total,
    records,
    loading,
    treeField,
    parentField,
    toolbarAlign: _toolbarAlign,
    toolbarGap: _toolbarGap,
    buttons: _buttons,
    onPageChange,
    onRefresh,
    ...props
  }) => (
    <Table
      props={props}
      records={records}
      total={total}
      loading={loading}
      treeField={treeField}
      parentField={parentField}
      onPageChange={onPageChange}
      onRefresh={onRefresh}
    />
  ),
};

export default meta;

type Story = StoryObj<TableStoryArgs>;

const categorySource = {
  url: `data:application/json,${encodeURIComponent(
    JSON.stringify({
      data: {
        list: [
          { code: "keyboard", name: "键盘", description: "办公外设" },
          { code: "audio", name: "耳机", description: "音频设备" },
        ],
      },
    }),
  )}`,
  method: "POST" as const,
  listKey: "data.list",
  valueKey: "code",
  labelKey: "name",
  descriptionKey: "description",
};

const toolbarArgTypes = {
  toolbarAlign: {
    control: "select" as const,
    options: ["start", "center", "end"],
    description: "标题行左侧工具栏的对齐：start、center、end。",
    table: { disable: false },
  },
  toolbarGap: {
    control: { type: "number" as const, min: 0 },
    description: "工具栏按钮间距，单位像素。",
    table: { disable: false },
  },
  buttons: {
    control: "object" as const,
    description:
      "标题行左侧按钮。每项包含 title、description、action，可选 variant。action 为 add、remove、import、export、save 时走表格默认行为。",
    table: { disable: false },
  },
};

export const Default: Story = {
  args: {
    source: {
      url: "/api/materials/query",
      method: "POST",
      listKey: "data.list",
      totalKey: "data.total",
    },
    mergeFields: ["category"],
    merge: ["category"],
    toolbarAlign: "start",
    toolbarGap: 8,
    buttons: [
      { title: "新增", description: "按行内编辑插入一行，或打开弹窗", action: "add", variant: "primary" },
      { title: "删除", description: "删除选中行", action: "remove", variant: "default" },
      { title: "导入", description: "导入 CSV 到当前列表", action: "import", variant: "default" },
      { title: "导出", description: "导出当前列表", action: "export", variant: "default" },
      { title: "保存", description: "保存勾选行里已修改的部分", action: "save", variant: "default" },
    ],
    columns: [
      {
        title: "商品信息",
        dataIndex: "product",
        widget: "group",
        children: [
          {
            title: "商品名称",
            dataIndex: "name",
            width: 180,
            minWidth: 120,
            sortable: true,
            filterable: true,
            showOverflow: true,
            widget: "input",
            placeholder: "请输入商品名称",
            required: true,
            editable: true,
          },
          {
            title: "类目",
            dataIndex: "category",
            width: 160,
            widget: "resizeSelect",
            filterable: true,
            merge: true,
            options: [
              { value: "keyboard", label: "键盘", description: "办公外设" },
              { value: "audio", label: "耳机", description: "音频设备" },
            ],
            optionsSource: categorySource,
          },
        ],
      },
      {
        title: "销售",
        dataIndex: "sales",
        widget: "group",
        children: [
          {
            title: "状态",
            dataIndex: "status",
            width: 120,
            widget: "select",
            options: [
              { value: "on", label: "上架", description: "对用户可见" },
              { value: "off", label: "下架", description: "对用户隐藏" },
            ],
          },
          { title: "创建时间", dataIndex: "createdAt", width: 140, widget: "date", formatter: "date" },
          {
            title: "商品价格",
            dataIndex: "price",
            width: 110,
            align: "right",
            widget: "input",
            placeholder: "请输入价格",
            formatter: "number",
          },
          { title: "上架", dataIndex: "enabled", width: 72, align: "center", widget: "switch" },
        ],
      },
      { title: "类型", dataIndex: "kind", width: 80, widget: "tag" },
      { title: "详情", dataIndex: "detail", width: 80, widget: "link" },
      { title: "操作", dataIndex: "action", width: 80, fixed: "right", widget: "button" },
    ],
    records: sampleTableRecords.map((record, index) => ({
      id: String(index + 1),
      ...record,
      kind: "商品",
      detail: "查看",
    })),
  },
  argTypes: {
    source: {
      control: "object",
      description: "表格自己的列表接口。url 必填，method 为 GET 或 POST，listKey 取列表，totalKey 取总条数。",
    },
    ...toolbarArgTypes,
  },
  render: (args) => (
    <TableProvider>
      <ToolbarTable {...args} tableId="default-table" />
    </TableProvider>
  ),
};

export const Tree: Story = {
  args: {
    title: "菜单",
    description: "点单元格可改名称和类型。权限标识仅新增行可改。点新增插入一行。",
    pagination: false,
    showHeader: true,
    rowSelection: "none",
    showIndex: false,
    showSummary: false,
    inlineEdit: true,
    rowKey: "id",
    treeField: "name",
    parentField: "",
    toolbarAlign: "start",
    toolbarGap: 8,
    buttons: [{ title: "新增", description: "插入一行，名称和类型可直接改", action: "add", variant: "primary" }],
    columns: [
      { title: "菜单名称", dataIndex: "name", width: 220, widget: "input", required: true },
      {
        title: "类型",
        dataIndex: "type",
        widget: "select",
        width: 120,
        options: [
          { value: "目录", label: "目录" },
          { value: "页面", label: "页面" },
          { value: "按钮", label: "按钮" },
        ],
      },
      {
        title: "权限标识",
        dataIndex: "code",
        width: 220,
        widget: "input",
        editable: { path: "$isNew", op: "eq", value: "true" },
      },
    ],
    records: [
      {
        id: "1",
        name: "计划",
        type: "目录",
        children: [
          {
            id: "2",
            name: "主需求计划",
            type: "页面",
            children: [{ id: "3", name: "导出", type: "按钮", code: "wtb:demand.export" }],
          },
        ],
      },
      { id: "4", name: "系统配置", type: "目录" },
    ],
    total: 2,
  },
  argTypes: {
    treeField: { control: "text", description: "树表展开列。有值时按 children 展开。", table: { disable: false } },
    parentField: { control: "text", description: "上级字段。新增下级时用来挂到对应节点。", table: { disable: false } },
    ...toolbarArgTypes,
  },
  render: (args) => (
    <TableProvider>
      <ToolbarTable {...args} tableId="tree-table" />
    </TableProvider>
  ),
};

export const EditRules: Story = {
  args: {
    title: "供应组织",
    description: "编码仅新增可改，名称必填。点一行后，动态必填星号跟当前行。",
    pagination: false,
    showHeader: true,
    rowSelection: "none",
    showIndex: false,
    showSummary: false,
    columns: [
      {
        title: "编码",
        dataIndex: "code",
        widget: "input",
        required: true,
        editable: { path: "$isNew", op: "eq", value: "true" },
      },
      {
        title: "名称",
        dataIndex: "name",
        widget: "input",
        required: true,
      },
      {
        title: "上级",
        dataIndex: "parentCode",
        widget: "input",
        editable: "(row) => Boolean(row.code)",
      },
    ],
    records: [
      { id: "1", code: "Global", name: "全球", parentCode: "" },
      { code: "", name: "", parentCode: "Global", $isNew: true },
    ],
    total: 2,
  },
};

function ToolbarTable(args: TableStoryArgs & { tableId: string }) {
  const tables = useTables();
  const {
    tableId,
    records,
    total,
    loading,
    treeField,
    parentField,
    toolbarAlign = "start",
    toolbarGap = 8,
    buttons = [],
    onPageChange,
    onRefresh,
    ...props
  } = args;
  return (
    <Table
      id={tableId}
      props={props}
      records={records}
      total={total}
      loading={loading}
      treeField={treeField}
      parentField={parentField}
      onPageChange={onPageChange}
      onRefresh={onRefresh}
      toolbar={
        <Toolbar props={{ align: toolbarAlign, gap: toolbarGap }}>
          {buttons.map((button) => (
            <Button
              key={button.action}
              size="small"
              variant={button.variant ?? (button.action === "add" ? "primary" : "default")}
              props={{ title: button.title, description: button.description, action: button.action }}
              onAction={() => {
                if (button.action === "add") {
                  tables?.addRow(tableId);
                }
                if (button.action === "remove") {
                  void tables?.removeRows(tableId);
                }
                if (button.action === "export") {
                  tables?.exportRows(tableId);
                }
                if (button.action === "import") {
                  void tables?.importRows(tableId);
                }
                if (button.action === "save") {
                  void tables?.saveRows(tableId);
                }
              }}
            />
          ))}
        </Toolbar>
      }
    />
  );
}

export const InlineEdit: Story = {
  args: {
    title: "供应组织",
    description: "点新增插入一行。编码仅新增可改，名称可直接改。改过的单元格左上角有红色角标，改动的行会自动勾上，保存只提交勾选行里已修改的部分。",
    pagination: false,
    showHeader: true,
    rowSelection: "checkbox",
    showIndex: false,
    showSummary: false,
    inlineEdit: true,
    toolbarAlign: "start",
    toolbarGap: 8,
    buttons: [
      { title: "新增", description: "插入一行，编码和名称可直接改", action: "add", variant: "primary" },
      { title: "保存", description: "保存勾选行里已修改的部分", action: "save", variant: "default" },
    ],
    columns: [
      {
        title: "编码",
        dataIndex: "code",
        widget: "input",
        required: true,
        editable: { path: "$isNew", op: "eq", value: "true" },
      },
      {
        title: "名称",
        dataIndex: "name",
        widget: "input",
        required: true,
      },
      {
        title: "状态",
        dataIndex: "status",
        widget: "select",
        options: [
          { value: "on", label: "启用" },
          { value: "off", label: "停用" },
        ],
      },
    ],
    records: [
      { id: "1", code: "Global", name: "全球", status: "on" },
      { id: "2", code: "CN", name: "中国", status: "on" },
    ],
    total: 2,
  },
  argTypes: toolbarArgTypes,
  render: (args) => (
    <TableProvider>
      <ToolbarTable {...args} tableId="inline-edit-table" />
    </TableProvider>
  ),
};

export const DialogAdd: Story = {
  args: {
    title: "供应组织",
    description: "关闭行内编辑。点新增打开弹窗，保存后写入表格。",
    pagination: false,
    showHeader: true,
    rowSelection: "none",
    showIndex: false,
    showSummary: false,
    inlineEdit: false,
    toolbarAlign: "start",
    toolbarGap: 8,
    buttons: [{ title: "新增", description: "打开弹窗填写后保存", action: "add", variant: "primary" }],
    columns: [
      { title: "编码", dataIndex: "code", widget: "input", required: true },
      { title: "名称", dataIndex: "name", widget: "input", required: true },
      {
        title: "状态",
        dataIndex: "status",
        widget: "select",
        options: [
          { value: "on", label: "启用" },
          { value: "off", label: "停用" },
        ],
      },
    ],
    records: [
      { id: "1", code: "Global", name: "全球", status: "on" },
      { id: "2", code: "CN", name: "中国", status: "on" },
    ],
    total: 2,
  },
  argTypes: toolbarArgTypes,
  render: (args) => (
    <TableProvider>
      <ToolbarTable {...args} tableId="dialog-add-table" />
    </TableProvider>
  ),
};
