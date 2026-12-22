import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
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

function CheckTreeDemo({ initial }: { initial: string[] }) {
  const [value, setValue] = useState(initial);
  return (
    <div style={{ display: "flex", gap: 24 }}>
      <div style={{ width: 320 }}>
        <CheckTree nodes={nodes} value={value} onChange={setValue} />
      </div>
      <pre style={{ margin: 0, fontSize: 12 }}>{JSON.stringify(value, null, 2)}</pre>
    </div>
  );
}

const meta = {
  title: "Components/CheckTree",
  component: CheckTreeDemo,
  args: { initial: ["plan", "plan-demand", "plan-demand-query"] },
} satisfies Meta<typeof CheckTreeDemo>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = {
  render: () => <CheckTree nodes={[]} value={[]} />,
};
