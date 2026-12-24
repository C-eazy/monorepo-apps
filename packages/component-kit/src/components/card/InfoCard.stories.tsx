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
    title: { control: "text", description: "卡片标题。" },
    description: { control: "text", description: "标题下方的说明。为空时显示 emptyDescription。" },
    emptyDescription: { control: "text", description: "没有说明时显示的占位文字。" },
    tags: { control: "object", description: "标签列表。每项包含 label，可选 color。" },
    meta: { control: "object", description: "信息行。每项包含 label 和 value。" },
    actions: {
      control: "object",
      description: "操作按钮。每项包含 key、label，可选 danger、disabled、loading。",
    },
    cover: { control: false, description: "卡片顶部封面，传入 React 节点。" },
    loading: { control: "boolean", description: "打开后卡片进入加载状态。" },
    onOpen: { control: false, table: { disable: true } },
    onAction: { control: false, table: { disable: true } },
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
