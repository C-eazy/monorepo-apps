import { Breadcrumb, Dropdown, Layout, Menu, Tabs, Typography } from "antd";
import { useEffect, useMemo, useState, type ReactNode } from "react";

export type AdminMenuItem = {
  key: string;
  label: string;
  children?: AdminMenuItem[];
};

function findPath(items: AdminMenuItem[], key: string, trail: AdminMenuItem[] = []): AdminMenuItem[] | null {
  for (const item of items) {
    const next = [...trail, item];
    if (item.key === key) {
      return next;
    }
    if (item.children?.length) {
      const found = findPath(item.children, key, next);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

function toMenuItems(items: AdminMenuItem[]): { key: string; label: string; children?: ReturnType<typeof toMenuItems> }[] {
  return items.map((item) => ({
    key: item.key,
    label: item.label,
    children: item.children?.length ? toMenuItems(item.children) : undefined,
  }));
}

function parentKeys(items: AdminMenuItem[]): string[] {
  return items.flatMap((item) => (item.children?.length ? [item.key, ...parentKeys(item.children)] : []));
}

export function AdminShell({
  title,
  menus,
  activeKey,
  homeKey,
  user,
  onNavigate,
  onLogout,
  children,
}: {
  title: string;
  menus: AdminMenuItem[];
  activeKey: string;
  homeKey?: string;
  user?: ReactNode;
  onNavigate: (key: string) => void;
  /** 传了才在用户名下拉里显示“退出登录” */
  onLogout?: () => void;
  children?: ReactNode;
}) {
  const [tabs, setTabs] = useState<string[]>(() => (homeKey && homeKey !== activeKey ? [homeKey, activeKey] : [activeKey]));
  useEffect(() => {
    setTabs((current) => (current.includes(activeKey) ? current : [...current, activeKey]));
  }, [activeKey]);
  const path = useMemo(() => findPath(menus, activeKey) ?? [], [menus, activeKey]);
  const label = (key: string) => findPath(menus, key)?.at(-1)?.label ?? key;
  const openKeys = useMemo(() => parentKeys(menus), [menus]);
  const close = (key: string) => {
    const index = tabs.indexOf(key);
    const next = tabs.filter((item) => item !== key);
    setTabs(next);
    if (key === activeKey && next.length > 0) {
      onNavigate(next[Math.max(0, index - 1)]);
    }
  };

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Sider width={208} theme="light" style={{ borderRight: "1px solid #f0f0f0" }}>
        <div style={{ height: 48, display: "flex", alignItems: "center", padding: "0 20px", fontWeight: 600 }}>{title}</div>
        <Menu
          mode="inline"
          selectedKeys={[activeKey]}
          defaultOpenKeys={openKeys}
          items={toMenuItems(menus)}
          style={{ borderInlineEnd: 0 }}
          onClick={(event) => onNavigate(event.key)}
        />
      </Layout.Sider>
      <Layout>
        <Layout.Header
          style={{
            height: 48,
            lineHeight: "48px",
            padding: "0 16px",
            background: "#fff",
            borderBottom: "1px solid #f0f0f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Breadcrumb items={path.map((item) => ({ title: item.label }))} />
          {typeof user === "string" && onLogout ? (
            <Dropdown
              trigger={["click"]}
              menu={{ items: [{ key: "logout", label: "退出登录" }], onClick: () => onLogout() }}
            >
              <Typography.Link>{user}</Typography.Link>
            </Dropdown>
          ) : typeof user === "string" ? (
            <Typography.Text>{user}</Typography.Text>
          ) : (
            user
          )}
        </Layout.Header>
        <div style={{ background: "#fff", padding: "6px 16px 0", borderBottom: "1px solid #f0f0f0" }}>
          <Tabs
            type="editable-card"
            hideAdd
            size="small"
            activeKey={activeKey}
            tabBarStyle={{ margin: 0 }}
            items={tabs.map((key) => ({ key, label: label(key), closable: key !== homeKey && tabs.length > 1 }))}
            onChange={onNavigate}
            onEdit={(key, action) => {
              if (action === "remove" && typeof key === "string") {
                close(key);
              }
            }}
          />
        </div>
        <Layout.Content style={{ padding: 16, background: "#f5f5f5" }}>{children}</Layout.Content>
      </Layout>
    </Layout>
  );
}
