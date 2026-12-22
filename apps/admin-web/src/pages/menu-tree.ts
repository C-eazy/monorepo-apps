import type { CheckTreeNode } from "@ai-admin/component-kit";
import type { Menu, Permission } from "../api/access";

export const menuTypeLabels = {
  directory: "目录",
  page: "页面",
  button: "按钮",
} as const;

export type MenuNode = Menu & { children: MenuNode[] };

export function buildMenuTree(menus: Menu[]): MenuNode[] {
  const nodes = new Map<string, MenuNode>(menus.map((menu) => [menu.id, { ...menu, children: [] }]));
  const roots: MenuNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const order = (list: MenuNode[]) => {
    list.sort((left, right) => left.sort - right.sort || left.name.localeCompare(right.name, "zh-CN"));
    list.forEach((node) => order(node.children));
  };
  order(roots);
  return roots;
}

export function menuCheckNodes(menus: Menu[], permissions: Permission[], only?: Set<string>): CheckTreeNode[] {
  const codes = new Map(permissions.map((permission) => [permission.id, permission.code]));
  const convert = (nodes: MenuNode[]): CheckTreeNode[] =>
    nodes
      .filter((node) => !only || only.has(node.id))
      .map((node) => ({
        key: node.id,
        title: node.name,
        description: node.permissionId ? codes.get(node.permissionId) : undefined,
        children: convert(node.children),
      }));
  return convert(buildMenuTree(menus));
}
