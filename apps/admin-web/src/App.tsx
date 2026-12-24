import { AdminShell } from "@ai-admin/component-kit";
import { type ComponentType, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router";
import { logout } from "./api/auth";
import { findAccessMenu, menuPath, pageMenus, routeKey, shellMenus } from "./navigation";
import { ExportJobsPage } from "./pages/ExportJobsPage";
import { HomePage } from "./pages/HomePage";
import { MenuPage } from "./pages/MenuPage";
import { PackagePage } from "./pages/PackagePage";
import { PermissionPage } from "./pages/PermissionPage";
import { PublishedPage } from "./pages/PublishedPage";
import { RolePage } from "./pages/RolePage";
import { UserPage } from "./pages/UserPage";
import { useCurrentMenus, useCurrentUser } from "./session";

const builtinPages: Record<string, { code: string; Page: ComponentType }> = {
  menus: { code: "access.menu.read", Page: MenuPage },
  permissions: { code: "access.permission.read", Page: PermissionPage },
  packages: { code: "access.package.read", Page: PackagePage },
  roles: { code: "access.role.read", Page: RolePage },
  users: { code: "access.user.read", Page: UserPage },
};

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white px-8 py-7 shadow-[0_10px_30px_rgba(21,32,51,0.06)] text-admin-muted">{children}</div>
  );
}

function Denied() {
  return <Notice>没有打开这个页面的权限</Notice>;
}

function MenuRoutePage({ route }: { route: string }) {
  const user = useCurrentUser();
  const menus = useCurrentMenus();
  const menu = findAccessMenu(menus, route);
  if (!menu) {
    return <Denied />;
  }
  const builtin = builtinPages[route];
  if (builtin) {
    if (!user.codes.includes(builtin.code)) {
      return <Denied />;
    }
    return <builtin.Page />;
  }
  if (!menu.pageId) {
    return <Notice>这个菜单还没有绑定已发布页面</Notice>;
  }
  return <PublishedPage pageId={menu.pageId} />;
}

function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const menus = [...shellMenus(useCurrentMenus()), { key: "exports", label: "我的导出", icon: "导出" }];
  return (
    <AdminShell
      title="AI Admin"
      menus={menus}
      homeKey="home"
      activeKey={routeKey(location.pathname)}
      user={user.name}
      headerExtra={
        <button
          type="button"
          className="rounded-lg border border-[#e6ebf2] bg-[#f7f9fc] px-3 py-1.5 text-[13px] text-[#3d4b5c]"
          onClick={() => navigate("/exports")}
        >
          我的导出
        </button>
      }
      onLogout={() => void logout()}
      onNavigate={(key) => {
        if (!key.startsWith("dir:")) {
          navigate(`/${key}`);
        }
      }}
    >
      <Outlet />
    </AdminShell>
  );
}

function App() {
  const routes = pageMenus(useCurrentMenus());
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/home" replace />} />
      <Route element={<AdminLayout />}>
        <Route path="home" element={<HomePage />} />
        <Route path="exports" element={<ExportJobsPage />} />
        {routes.map((menu) => {
          const route = menuPath(menu.route);
          return <Route key={menu.id} path={route} element={<MenuRoutePage route={route} />} />;
        })}
        <Route path="*" element={<Denied />} />
      </Route>
    </Routes>
  );
}

export default App;
