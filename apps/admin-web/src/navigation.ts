import type { AdminMenuItem } from "@ai-admin/component-kit";
import type { AccessMenu } from "./api/auth";

/** 把菜单上的路由收成不含首尾斜杠的路径，供侧栏和 React Router 共用。 */
export function menuPath(route: string | null | undefined) {
  return route?.replace(/^\/+|\/+$/g, "") ?? "";
}

/** 目录只用来展开，页面用接口返回的路由作为菜单 key。 */
export function menuKey(menu: Pick<AccessMenu, "id" | "type" | "route">) {
  if (menu.type === "directory") {
    return `dir:${menu.id}`;
  }
  return menuPath(menu.route) || menu.id;
}

export function pageMenus(accessMenus: AccessMenu[]) {
  return accessMenus.filter((menu) => menu.type === "page" && menuPath(menu.route));
}

export function shellMenus(accessMenus: AccessMenu[]): AdminMenuItem[] {
  const nodes = new Map<string, AccessMenu & { children: AccessMenu[] }>();
  for (const menu of accessMenus) {
    if (menu.type === "button") {
      continue;
    }
    nodes.set(menu.id, { ...menu, children: [] });
  }
  const roots: Array<AccessMenu & { children: AccessMenu[] }> = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const order = (list: Array<AccessMenu & { children: AccessMenu[] }>) => {
    list.sort((left, right) => left.sort - right.sort || left.name.localeCompare(right.name, "zh-CN"));
    list.forEach((node) => order(node.children as Array<AccessMenu & { children: AccessMenu[] }>));
  };
  order(roots);
  const convert = (node: AccessMenu & { children: AccessMenu[] }): AdminMenuItem => ({
    key: menuKey(node),
    label: node.name,
    icon: node.icon || undefined,
    children: node.children.length ? node.children.map((child) => convert(child as AccessMenu & { children: AccessMenu[] })) : undefined,
  });
  return [{ key: "home", label: "首页", icon: "home" }, ...roots.map(convert)];
}

export function findAccessMenu(accessMenus: AccessMenu[], route: string) {
  return accessMenus.find((menu) => menu.type === "page" && menuKey(menu) === route);
}

export function routeKey(pathname: string) {
  return pathname.replace(/^\/+|\/+$/g, "") || "home";
}
