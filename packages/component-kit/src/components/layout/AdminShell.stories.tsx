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

function AdminShellDemo({
  title,
  user,
  homeKey,
  menus: menuItems,
}: {
  title: string;
  user: string;
  homeKey: string;
  menus: AdminMenuItem[];
}) {
  const [active, setActive] = useState("menus");
  return (
    <AdminShell title={title} menus={menuItems} homeKey={homeKey} activeKey={active} user={user} onNavigate={setActive}>
      <div style={{ background: "#fff", padding: 16, borderRadius: 8 }}>当前页面：{active}</div>
    </AdminShell>
  );
}

const meta = {
  title: "Components/AdminShell",
  component: AdminShellDemo,
  parameters: { layout: "fullscreen" },
  args: { title: "AI Admin", user: "陈一村", homeKey: "home", menus },
  argTypes: {
    title: { control: "text", description: "顶栏标题。" },
    user: { control: "text", description: "右上角显示的用户名。" },
    homeKey: { control: "text", description: "首页菜单 key。打开其他菜单时会保留首页页签。" },
    menus: { control: "object", description: "左侧菜单。每项包含 key、label，可选 icon、children。" },
  },
} satisfies Meta<typeof AdminShellDemo>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
