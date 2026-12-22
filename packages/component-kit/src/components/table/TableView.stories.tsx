import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { sampleTable, sampleTableRecords } from "../../fixtures/product-page";
import { renderProps } from "../../storybook/render-props";
import { TableView } from "./TableView";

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
  render: renderProps(TableView, sampleTable),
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
    <TableView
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
