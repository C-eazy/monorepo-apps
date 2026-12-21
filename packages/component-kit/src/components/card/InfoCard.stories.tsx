import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { InfoCard } from "./InfoCard";

const meta = {
  title: "Components/InfoCard",
  component: InfoCard,
  args: {
    title: "查询列表 + 编辑弹窗",
    description: "顶部查询栏，表格带编辑按钮，点新增或编辑打开弹窗，保存后刷新表格。",
    tags: [
      { label: "列表", color: "blue" },
      { label: "已发布", color: "success" },
      { label: "内置" },
    ],
    meta: [
      { label: "标识", value: "list-edit" },
      { label: "版本", value: "V1 / 已发布 V1" },
      { label: "更新", value: "2026/12/21 16:16" },
    ],
    actions: [
      { key: "edit", label: "编辑" },
      { key: "publish", label: "发布" },
      { key: "history", label: "历史" },
      { key: "delete", label: "删除", danger: true },
    ],
    loading: false,
    onOpen: fn(),
    onAction: fn(),
  },
  argTypes: {
    title: { control: "text", name: "标题" },
    description: { control: "text", name: "说明" },
    loading: { control: "boolean", name: "加载中" },
  },
  render: (args) => (
    <div style={{ width: 280 }}>
      <InfoCard {...args} />
    </div>
  ),
} satisfies Meta<typeof InfoCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithCover: Story = {
  args: {
    cover: (
      <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#bfbfbf" }}>
        封面
      </div>
    ),
  },
};

export const EmptyDescription: Story = {
  args: { description: "" },
};
