import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { AdminShell, type AdminMenuItem } from "./AdminShell";

const menus: AdminMenuItem[] = [
  { key: "home", label: "首页" },
  {
    key: "access",
    label: "权限管理",
    children: [
      { key: "menus", label: "菜单管理" },
      { key: "roles", label: "角色管理" },
      { key: "packages", label: "租户套餐" },
    ],
  },
];

function AdminShellDemo() {
  const [active, setActive] = useState("menus");
  return (
    <AdminShell title="AI Admin" menus={menus} homeKey="home" activeKey={active} user="陈一村" onNavigate={setActive}>
      <div style={{ background: "#fff", padding: 16, borderRadius: 8 }}>当前页面：{active}</div>
    </AdminShell>
  );
}

const meta = {
  title: "Components/AdminShell",
  component: AdminShellDemo,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AdminShellDemo>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
