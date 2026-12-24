import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { CheckTree, type CheckTreeNode } from "./CheckTree";

const nodes: CheckTreeNode[] = [
  {
    key: "plan",
    title: "计划",
    children: [
      {
        key: "plan-demand",
        title: "主需求计划",
        children: [
          { key: "plan-demand-query", title: "查询", description: "wtb:demand.query" },
          { key: "plan-demand-export", title: "导出", description: "wtb:demand.export" },
        ],
      },
      { key: "plan-production", title: "主生产计划" },
    ],
  },
  { key: "system", title: "系统配置", children: [{ key: "system-role", title: "角色管理" }] },
];

function CheckTreeDemo({
  nodes: treeNodes,
  initial,
  height,
  disabled,
}: {
  nodes: CheckTreeNode[];
  initial: string[];
  height?: number;
  disabled?: boolean;
}) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    setValue(initial);
  }, [initial]);
  return (
    <div style={{ display: "flex", gap: 24 }}>
      <div style={{ width: 320 }}>
        <CheckTree nodes={treeNodes} value={value} onChange={setValue} height={height} disabled={disabled} />
      </div>
      <pre style={{ margin: 0, fontSize: 12 }}>{JSON.stringify(value, null, 2)}</pre>
    </div>
  );
}

const meta = {
  title: "Components/CheckTree",
  component: CheckTreeDemo,
  args: { nodes, initial: ["plan", "plan-demand", "plan-demand-query"], height: 360, disabled: false },
  argTypes: {
    nodes: { control: "object", description: "树节点。每项包含 key、title，可选 description、children。" },
    initial: { control: "object", description: "初始勾选的节点 key。" },
    height: { control: "number", description: "树的可视高度，单位像素。" },
    disabled: { control: "boolean", description: "禁用后不能勾选。" },
  },
} satisfies Meta<typeof CheckTreeDemo>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = {
  render: () => <CheckTree nodes={[]} value={[]} />,
};
