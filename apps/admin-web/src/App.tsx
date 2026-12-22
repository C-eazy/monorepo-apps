import { AdminShell, SchemaPage, sampleProductPage } from "@ai-admin/component-kit";
import { logout } from "./api/auth";
import { useCurrentUser } from "./session";
import { adminMenus, openAdminRoute, useAdminRoute } from "./navigation";
import { MenuPage } from "./pages/MenuPage";
import { PackagePage } from "./pages/PackagePage";
import { PermissionPage } from "./pages/PermissionPage";
import { RolePage } from "./pages/RolePage";
import { UserPage } from "./pages/UserPage";

const routeCodes: Record<string, string> = {
  menus: "access.menu.read",
  permissions: "access.permission.read",
  packages: "access.package.read",
  roles: "access.role.read",
  users: "access.user.read",
};

function CurrentPage({ route, codes }: { route: ReturnType<typeof useAdminRoute>; codes: string[] }) {
  const needed = routeCodes[route];
  if (needed && !codes.includes(needed)) {
    return <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>没有打开这个页面的权限</div>;
  }
  switch (route) {
    case "menus":
      return <MenuPage />;
    case "permissions":
      return <PermissionPage />;
    case "packages":
      return <PackagePage />;
    case "roles":
      return <RolePage />;
    case "users":
      return <UserPage />;
    default:
      return (
        <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
          <SchemaPage spec={sampleProductPage} />
        </div>
      );
  }
}

function App() {
  const route = useAdminRoute();
  const user = useCurrentUser();
  const menus = adminMenus
    .map((item) =>
      item.children
        ? { ...item, children: item.children.filter((child) => user.codes.includes(routeCodes[child.key] ?? "")) }
        : item,
    )
    .filter((item) => !item.children || item.children.length > 0);
  return (
    <AdminShell
      title="AI Admin"
      menus={menus}
      homeKey="home"
      activeKey={route}
      user={user.name}
      onLogout={() => void logout()}
      onNavigate={openAdminRoute}
    >
      <CurrentPage key={route} route={route} codes={user.codes} />
    </AdminShell>
  );
}

export default App;
