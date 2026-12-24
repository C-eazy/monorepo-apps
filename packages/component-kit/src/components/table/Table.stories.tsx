import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { sampleTable, sampleTableRecords } from "../../fixtures/product-page";
import { renderProps } from "../../storybook/render-props";
import { Table } from "./Table";

const meta = {
  title: "Components/Table",
  args: {
    ...sampleTable.props,
    total: 24,
    records: sampleTableRecords,
    loading: false,
    onPageChange: fn(),
    onRefresh: fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 800));
    }),
  },
  argTypes: {
    title: { control: "text", description: "表格标题。" },
    description: { control: "text", description: "标题下方的说明。" },
    columns: {
      control: "object",
      description:
        "列配置。每列包含 title、dataIndex，可选 width、minWidth、align、sortable、fixed、widget、placeholder、options、optionsSource、showOverflow、filterable、merge、formatter、children。widget 为 group 且带 children 时形成复合表头。",
    },
    pagination: { control: "boolean", description: "是否显示分页。" },
    showHeader: { control: "boolean", description: "是否显示表头。" },
    rowSelection: {
      control: "select",
      options: ["none", "checkbox", "radio"],
      description: "行选择方式。none 不选择，checkbox 多选，radio 单选。",
    },
    showIndex: { control: "boolean", description: "是否显示序号列。" },
    showSummary: { control: "boolean", description: "是否显示合计行。" },
    height: { control: { type: "number", min: 160, max: 800 }, description: "表格高度，单位像素。" },
    hoverColor: { control: "color", description: "鼠标悬停行的背景色。" },
    total: { control: "number", description: "总条数，分页时使用。" },
    records: { control: "object", description: "当前页的行数据。" },
    loading: { control: "boolean", description: "打开后表格进入加载状态。" },
    onPageChange: { control: false, table: { disable: true } },
    onRefresh: { control: false, table: { disable: true } },
  },
  render: renderProps(Table, sampleTable),
} satisfies Meta<
  typeof sampleTable.props & {
    total: number;
    records: Record<string, unknown>[];
    loading: boolean;
    onPageChange: (page: number, pageSize: number) => void;
    onRefresh: () => void | Promise<void>;
  }
>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Tree: Story = {
  render: () => (
    <Table
      treeField="name"
      props={{
        title: "菜单",
        description: "",
        pagination: false,
        showHeader: true,
        rowSelection: "none",
        columns: [
          { title: "菜单名称", dataIndex: "name", width: 220 },
          { title: "类型", dataIndex: "type", widget: "tag", width: 90 },
          { title: "权限标识", dataIndex: "code", width: 220 },
        ],
      }}
      records={[
        {
          name: "计划",
          type: "目录",
          children: [
            {
              name: "主需求计划",
              type: "页面",
              children: [{ name: "导出", type: "按钮", code: "wtb:demand.export" }],
            },
          ],
        },
        { name: "系统配置", type: "目录" },
      ]}
    />
  ),
};
