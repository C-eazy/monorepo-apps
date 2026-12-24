import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { FormDialog } from "../dialog/FormDialog";
import { actionColumn, TablePanel } from "./TablePanel";

const initialRecords = [
  { id: "1", sub: "designer-01", displayName: "张设计", status: "正常", actions: ["编辑", "停用"] },
  { id: "2", sub: "publisher-01", displayName: "李发布", status: "停用", actions: ["编辑", "启用"] },
];

function TablePanelDemo({ title, height, pagination }: { title: string; height: number; pagination: boolean }) {
  const [records, setRecords] = useState(initialRecords);
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  return (
    <div style={{ background: "#f5f5f5", padding: 16 }}>
      <TablePanel
        title={title}
        height={height}
        pagination={pagination}
        actions={[{ label: "登记成员", primary: true, onClick: () => setCreating(true) }]}
        columns={[
          { title: "账号标识", dataIndex: "sub", width: 160 },
          { title: "姓名", dataIndex: "displayName", width: 120 },
          { title: "状态", dataIndex: "status", widget: "tag", width: 80 },
          actionColumn(140),
        ]}
        records={records}
        onAction={(label, record) => setMessage(`${label}：${String(record.sub)}`)}
      />
      <p style={{ fontSize: 12 }}>{message}</p>
      {creating ? (
        <FormDialog
          title="登记成员"
          fields={[
            { name: "sub", label: "账号标识", type: "input", required: true },
            { name: "displayName", label: "姓名", type: "input" },
          ]}
          onClose={() => setCreating(false)}
          onSubmit={async (values) => {
            setRecords((current) => [
              ...current,
              {
                id: String(current.length + 1),
                sub: String(values.sub),
                displayName: String(values.displayName ?? ""),
                status: "正常",
                actions: ["编辑", "停用"],
              },
            ]);
          }}
        />
      ) : null}
    </div>
  );
}

const meta = {
  title: "Components/TablePanel",
  component: TablePanelDemo,
  args: { title: "成员", height: 240, pagination: false },
  argTypes: {
    title: { control: "text", description: "面板标题。" },
    height: { control: "number", description: "表格高度，单位像素。" },
    pagination: { control: "boolean", description: "是否显示分页。" },
  },
} satisfies Meta<typeof TablePanelDemo>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
