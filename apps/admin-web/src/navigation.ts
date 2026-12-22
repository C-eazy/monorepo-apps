import type { AdminMenuItem } from "@ai-admin/component-kit";
import { useEffect, useState } from "react";

export type AdminRoute = "home" | "menus" | "permissions" | "packages" | "roles" | "users";

export const adminMenus: AdminMenuItem[] = [
  { key: "home", label: "首页" },
  {
    key: "access",
    label: "权限管理",
    children: [
      { key: "menus", label: "菜单管理" },
      { key: "permissions", label: "权限点配置" },
      { key: "packages", label: "租户套餐" },
      { key: "roles", label: "角色管理" },
      { key: "users", label: "用户授权" },
    ],
  },
];

const routes = new Set<AdminRoute>(["home", "menus", "permissions", "packages", "roles", "users"]);

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const routeChange = "admin:routechange";

function toUrl(path: string) {
  return `${base}${path}`;
}

function currentPath() {
  const path = window.location.pathname.slice(base.length).replace(/\/$/, "");
  return path || "/";
}

function parsePath(path: string): AdminRoute {
  const key = path.replace(/^\//, "");
  return routes.has(key as AdminRoute) ? (key as AdminRoute) : "home";
}

// 旧的 #/menus 这类地址转成普通路径，书签和已分享的链接继续可用。
function migrateHashUrl() {
  const hash = window.location.hash;
  if (!hash.startsWith("#/")) {
    return;
  }
  const key = hash.slice(2).replace(/\/$/, "");
  window.history.replaceState(null, "", toUrl(routes.has(key as AdminRoute) ? `/${key}` : "/home"));
}

export function useAdminRoute() {
  const [route, setRoute] = useState<AdminRoute>(() => {
    migrateHashUrl();
    return parsePath(currentPath());
  });
  useEffect(() => {
    const sync = () => setRoute(parsePath(currentPath()));
    window.addEventListener("popstate", sync);
    window.addEventListener(routeChange, sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener(routeChange, sync);
    };
  }, []);
  return route;
}

export function openAdminRoute(key: string) {
  if (!routes.has(key as AdminRoute)) {
    return;
  }
  const path = `/${key}`;
  if (currentPath() === path) {
    return;
  }
  window.history.pushState(null, "", toUrl(path));
  window.dispatchEvent(new Event(routeChange));
}
