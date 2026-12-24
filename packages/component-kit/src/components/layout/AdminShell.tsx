import { Dropdown, Layout, Menu, Tabs } from "antd";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import "./AdminShell.css";

export type AdminMenuItem = {
  key: string;
  label: string;
  icon?: string;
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

function MenuGlyph({ name }: { name?: string }) {
  const key = (name || "").toLowerCase();
  const path =
    key.includes("home") || key === "首页"
      ? "M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"
      : key.includes("menu") || key.includes("菜单")
        ? "M5 7h14M5 12h14M5 17h14"
        : key.includes("user") || key.includes("用户")
          ? "M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm-7 8a7 7 0 0 1 14 0"
          : key.includes("role") || key.includes("角色")
            ? "M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7z"
            : key.includes("lock") || key.includes("权限")
              ? "M8 11V8a4 4 0 1 1 8 0v3M6 11h12v9H6z"
              : key.includes("app") || key.includes("套餐")
                ? "M5 5h6v6H5zm8 0h6v6h-6zM5 13h6v6H5zm8 0h6v6h-6z"
                : key.includes("shop") || key.includes("商品")
                  ? "M6 8h12l-1 11H7L6 8zm3 0V7a3 3 0 0 1 6 0v1"
                  : key.includes("model") || key.includes("建模")
                    ? "M4 7h16v10H4zm3 3h4m-4 3h10"
                    : "M4 8h6l2 2h8v9H4z";
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={path} />
    </svg>
  );
}

function toMenuItems(items: AdminMenuItem[], depth = 0): { key: string; icon?: ReactNode; label: string; children?: ReturnType<typeof toMenuItems> }[] {
  return items.map((item) => ({
    key: item.key,
    icon: depth === 0 ? <MenuGlyph name={item.icon || item.label} /> : undefined,
    label: item.label,
    children: item.children?.length ? toMenuItems(item.children, depth + 1) : undefined,
  }));
}

function parentKeys(items: AdminMenuItem[]): string[] {
  return items.flatMap((item) => (item.children?.length ? [item.key, ...parentKeys(item.children)] : []));
}

function canOpen(item: AdminMenuItem) {
  return !item.children?.length && !item.key.startsWith("dir:");
}

function CollapseIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M9 4.5v15" />
      {collapsed ? <path d="M13 9.5 16 12l-3 2.5" /> : <path d="M16 9.5 13 12l3 2.5" />}
    </svg>
  );
}

function TabActionIcon({ name }: { name: "refresh" | "close" | "left" | "right" }) {
  const path =
    name === "refresh"
      ? "M20 12a8 8 0 1 1-2.2-5.5M20 5v5h-5"
      : name === "left"
        ? "M15 6l-6 6 6 6"
        : name === "right"
          ? "M9 6l6 6-6 6"
          : "M7 7l10 10M17 7 7 17";
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={path} />
    </svg>
  );
}

export function AdminShell({
  title,
  menus,
  activeKey,
  homeKey,
  user,
  headerExtra,
  onNavigate,
  onLogout,
  children,
}: {
  title: string;
  menus: AdminMenuItem[];
  activeKey: string;
  homeKey?: string;
  user?: ReactNode;
  headerExtra?: ReactNode;
  onNavigate: (key: string) => void;
  /** 传了才在用户名下拉里显示“退出登录” */
  onLogout?: () => void;
  children?: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [contentNonce, setContentNonce] = useState(0);
  const [tabs, setTabs] = useState<string[]>(() => (homeKey && homeKey !== activeKey ? [homeKey, activeKey] : [activeKey]));
  useEffect(() => {
    setTabs((current) => (current.includes(activeKey) ? current : [...current, activeKey]));
  }, [activeKey]);
  const path = useMemo(() => findPath(menus, activeKey) ?? [], [menus, activeKey]);
  const label = (key: string) => findPath(menus, key)?.at(-1)?.label ?? key;
  const openKeys = useMemo(() => parentKeys(menus), [menus]);
  const applyTabs = (next: string[], focusKey: string) => {
    const safe = next.length > 0 ? next : homeKey ? [homeKey] : next;
    setTabs(safe);
    if (!safe.includes(activeKey)) {
      onNavigate(safe.includes(focusKey) ? focusKey : (safe.at(-1) ?? homeKey ?? activeKey));
    }
  };
  const close = (key: string) => {
    if (key === homeKey) {
      return;
    }
    const index = tabs.indexOf(key);
    applyTabs(
      tabs.filter((item) => item !== key),
      tabs[Math.max(0, index - 1)] ?? homeKey ?? activeKey,
    );
  };
  const closeOthers = (key: string) => {
    applyTabs(
      tabs.filter((item) => item === key || item === homeKey),
      key,
    );
  };
  const closeLeft = (key: string) => {
    const index = tabs.indexOf(key);
    applyTabs(
      tabs.filter((item, itemIndex) => itemIndex >= index || item === homeKey),
      key,
    );
  };
  const closeRight = (key: string) => {
    const index = tabs.indexOf(key);
    applyTabs(
      tabs.filter((_, itemIndex) => itemIndex <= index),
      key,
    );
  };
  const closeAll = () => {
    applyTabs(homeKey ? [homeKey] : [], homeKey ?? activeKey);
  };
  const refresh = (key: string) => {
    if (key !== activeKey) {
      onNavigate(key);
    }
    setContentNonce((value) => value + 1);
  };
  const tabMenu = (key: string) => {
    const index = tabs.indexOf(key);
    return {
      items: [
        { key: "refresh", icon: <TabActionIcon name="refresh" />, label: "刷新" },
        { key: "close-others", icon: <TabActionIcon name="close" />, label: "关闭其他", disabled: tabs.every((item) => item === key || item === homeKey) },
        { key: "close-left", icon: <TabActionIcon name="left" />, label: "关闭左侧", disabled: !tabs.slice(0, index).some((item) => item !== homeKey) },
        { key: "close-right", icon: <TabActionIcon name="right" />, label: "关闭右侧", disabled: index < 0 || index >= tabs.length - 1 },
        { key: "close-all", icon: <TabActionIcon name="close" />, label: "关闭全部", disabled: tabs.every((item) => item === homeKey) },
        { key: "close-current", icon: <TabActionIcon name="close" />, label: "关闭当前", disabled: key === homeKey || tabs.length <= 1 },
      ],
      onClick: ({ key: action }: { key: string }) => {
        if (action === "refresh") refresh(key);
        if (action === "close-others") closeOthers(key);
        if (action === "close-left") closeLeft(key);
        if (action === "close-right") closeRight(key);
        if (action === "close-all") closeAll();
        if (action === "close-current") close(key);
      },
    };
  };
  const userName = typeof user === "string" ? user : "";
  const userChip = (
    <span className="admin-shell-user">
      <span className="admin-shell-avatar">{userName.slice(0, 1)}</span>
      <span className="admin-shell-username">{user}</span>
      {onLogout ? (
        <svg className="admin-shell-user-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      ) : null}
    </span>
  );

  return (
    <Layout className="admin-shell h-full min-h-0 overflow-hidden !bg-admin-canvas font-admin">
      <Layout.Sider className="admin-shell-sider h-full !bg-admin-sider" width={220} collapsedWidth={64} collapsed={collapsed} theme="dark">
        <div className="admin-shell-brand">
          <div className="admin-shell-logo">A</div>
          {collapsed ? null : (
            <div className="min-w-0">
              <div className="truncate text-[15px] font-[650] tracking-[0.01em] text-white">{title}</div>
              <div className="truncate text-[11px] leading-4 text-[#8b97a8]">管理后台</div>
            </div>
          )}
        </div>
        <Menu
          className="admin-shell-menu"
          mode="inline"
          theme="dark"
          inlineCollapsed={collapsed}
          selectedKeys={[activeKey]}
          defaultOpenKeys={openKeys}
          items={toMenuItems(menus)}
          onClick={(event) => onNavigate(event.key)}
        />
      </Layout.Sider>
      <Layout className="h-full min-h-0 min-w-0 overflow-hidden">
        <div className="admin-shell-chrome">
          <Layout.Header className="admin-shell-header">
            <div className="flex min-w-0 items-center gap-3">
              <button
                className="admin-shell-header-toggle"
                type="button"
                aria-label={collapsed ? "展开菜单" : "收起菜单"}
                title={collapsed ? "展开菜单" : "收起菜单"}
                onClick={() => setCollapsed((value) => !value)}
              >
                <CollapseIcon collapsed={collapsed} />
              </button>
              <nav className="admin-shell-breadcrumb" aria-label="面包屑">
                {path.map((item, index) => {
                  const last = index === path.length - 1;
                  return (
                    <span key={item.key} className="admin-shell-crumb">
                      {index > 0 ? <span className="admin-shell-crumb-sep">/</span> : null}
                      {!last && canOpen(item) ? (
                        <button type="button" onClick={() => onNavigate(item.key)}>
                          {item.label}
                        </button>
                      ) : (
                        <span className={last ? "is-current" : undefined}>{item.label}</span>
                      )}
                    </span>
                  );
                })}
              </nav>
            </div>
            <div className="flex items-center gap-3">
              {headerExtra}
              {typeof user === "string" && onLogout ? (
                <Dropdown trigger={["click"]} menu={{ items: [{ key: "logout", label: "退出登录" }], onClick: () => onLogout() }}>
                  {userChip}
                </Dropdown>
              ) : typeof user === "string" ? (
                userChip
              ) : (
                user
              )}
            </div>
          </Layout.Header>
          <div className="admin-shell-tabs">
            <Tabs
              hideAdd
              activeKey={activeKey}
              items={tabs.map((key) => ({
                key,
                closable: key !== homeKey && tabs.length > 1,
                label: (
                  <span className="admin-shell-tab-label">
                    <span>{label(key)}</span>
                    {key === activeKey ? (
                      <Dropdown trigger={["click"]} menu={tabMenu(key)} placement="bottomLeft">
                        <button
                          className="admin-shell-tab-more"
                          type="button"
                          aria-label="页签操作"
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                          }}
                          onMouseDown={(event) => event.stopPropagation()}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                            <path d="M6 9l6 6 6-6" />
                          </svg>
                        </button>
                      </Dropdown>
                    ) : null}
                  </span>
                ),
              }))}
              onChange={onNavigate}
              onEdit={(key, action) => {
                if (action === "remove" && typeof key === "string") {
                  close(key);
                }
              }}
              type="editable-card"
            />
          </div>
        </div>
        <Layout.Content className="admin-shell-content">
          <div key={`${activeKey}:${contentNonce}`} className="admin-shell-page">
            {children}
          </div>
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
