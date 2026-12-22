import { useFeedback } from "@ai-admin/component-kit";
import type { FormField } from "@ai-admin/page-schema";
import { useEffect, useMemo, useState } from "react";
import { accessApi, type Menu, type MenuInput, type MenuType, type Permission } from "../api/access";
import { buildMenuTree, menuTypeLabels, type MenuNode } from "./menu-tree";
import { actionColumn, FormDialog, includesText, PageStack, SearchPanel, TablePanel, text, useLoader } from "./shared";

type Editing = { type: MenuType; parentId: string | null; menu?: Menu };

const typeActions: Record<MenuType, string[]> = {
  directory: ["编辑", "新增子目录", "新增页面", "删除"],
  page: ["编辑", "新增按钮", "删除"],
  button: ["编辑", "删除"],
};

export function MenuPage() {
  const feedback = useFeedback();
  const data = useLoader(
    async () => {
      const [menus, permissions] = await Promise.all([accessApi.listMenus(), accessApi.listPermissions()]);
      return { menus, permissions };
    },
    { menus: [] as Menu[], permissions: [] as Permission[] },
  );
  const [query, setQuery] = useState({ name: "", type: "" });
  const [editing, setEditing] = useState<Editing | null>(null);

  useEffect(() => {
    void data.reload();
  }, []);

  const records = useMemo(() => {
    const codes = new Map(data.data.permissions.map((permission) => [permission.id, permission.code]));
    const toRecord = (menu: Menu): Record<string, unknown> => ({
      id: menu.id,
      name: menu.name,
      type: menuTypeLabels[menu.type],
      icon: menu.icon,
      sort: menu.sort,
      route: menu.route ?? "",
      pageId: menu.pageId ?? "",
      code: menu.permissionId ? codes.get(menu.permissionId) ?? "" : "",
      visible: menu.visible ? "是" : "否",
      actions: typeActions[menu.type],
    });
    if (query.name || query.type) {
      return data.data.menus
        .filter((menu) => includesText(menu.name, query.name) && (!query.type || menu.type === query.type))
        .map(toRecord);
    }
    const convert = (nodes: MenuNode[]): Record<string, unknown>[] =>
      nodes.map((node) => ({
        ...toRecord(node),
        ...(node.children.length ? { children: convert(node.children) } : {}),
      }));
    return convert(buildMenuTree(data.data.menus));
  }, [data.data, query]);

  const directories = data.data.menus.filter((menu) => menu.type === "directory");
  const pages = data.data.menus.filter((menu) => menu.type === "page");

  const fieldsFor = (target: Editing): FormField[] => {
    const parentOptions = (target.type === "button" ? pages : directories)
      .filter((menu) => menu.id !== target.menu?.id)
      .map((menu) => ({ value: menu.id, label: menu.name }));
    const common: FormField[] = [
      {
        name: "parentId",
        label: target.type === "button" ? "所属页面" : "上级目录",
        type: "select",
        options: parentOptions,
        required: target.type !== "directory",
      },
      { name: "name", label: "名称", type: "input", required: true },
      { name: "sort", label: "排序", type: "number", min: 0 },
    ];
    if (target.type === "button") {
      return [
        ...common,
        {
          name: "permissionId",
          label: "权限点",
          type: "select",
          required: true,
          options: data.data.permissions.map((permission) => ({
            value: permission.id,
            label: permission.name,
            description: permission.code,
          })),
        },
      ];
    }
    const display: FormField[] = [
      { name: "icon", label: "图标", type: "input" },
      { name: "visible", label: "是否显示", type: "switch", defaultValue: "true" },
    ];
    if (target.type === "directory") {
      return [...common, ...display];
    }
    return [
      ...common,
      ...display,
      { name: "route", label: "路由地址", type: "input", placeholder: "系统页面填写，例如 /system/roles" },
      { name: "pageId", label: "已发布页面", type: "input", placeholder: "Studio 发布页面的 id" },
      {
        name: "permissionId",
        label: "权限点",
        type: "select",
        options: data.data.permissions.map((permission) => ({
          value: permission.id,
          label: permission.name,
          description: permission.code,
        })),
      },
    ];
  };

  const remove = async (menu: Menu) => {
    if (!(await feedback.confirm(`删除「${menu.name}」？`, "下级菜单和按钮会一起删除，套餐和角色里的勾选也会移除。", true))) {
      return;
    }
    try {
      await accessApi.deleteMenu(menu.id);
      feedback.success("已删除");
      await data.reload();
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "删除失败");
    }
  };

  const titleFor = (target: Editing) =>
    `${target.menu ? "编辑" : "新增"}${menuTypeLabels[target.type]}`;

  return (
    <PageStack>
      <SearchPanel
        fields={[
          { name: "name", label: "菜单名称", type: "input" },
          {
            name: "type",
            label: "菜单类型",
            type: "select",
            options: Object.entries(menuTypeLabels).map(([value, label]) => ({ value, label })),
          },
        ]}
        onSearch={(values) => setQuery({ name: text(values.name), type: text(values.type) })}
      />
      <TablePanel
        title="菜单"
        loading={data.loading}
        treeField={query.name || query.type ? undefined : "name"}
        actions={[{ label: "新增目录", primary: true, onClick: () => setEditing({ type: "directory", parentId: null }) }]}
        columns={[
          { title: "菜单名称", dataIndex: "name", width: 240 },
          { title: "类型", dataIndex: "type", widget: "tag", width: 80 },
          { title: "图标", dataIndex: "icon", width: 140 },
          { title: "排序", dataIndex: "sort", width: 70, align: "right" },
          { title: "路由地址", dataIndex: "route", width: 180 },
          { title: "已发布页面", dataIndex: "pageId", width: 200 },
          { title: "权限标识", dataIndex: "code", width: 240 },
          { title: "是否显示", dataIndex: "visible", width: 90, align: "center" },
          actionColumn(250),
        ]}
        records={records}
        onRefresh={data.reload}
        onAction={(label, record) => {
          const menu = data.data.menus.find((item) => item.id === record.id);
          if (!menu) {
            return;
          }
          if (label === "编辑") {
            setEditing({ type: menu.type, parentId: menu.parentId, menu });
          } else if (label === "新增子目录") {
            setEditing({ type: "directory", parentId: menu.id });
          } else if (label === "新增页面") {
            setEditing({ type: "page", parentId: menu.id });
          } else if (label === "新增按钮") {
            setEditing({ type: "button", parentId: menu.id });
          } else if (label === "删除") {
            void remove(menu);
          }
        }}
      />
      {editing ? (
        <FormDialog
          title={titleFor(editing)}
          fields={fieldsFor(editing)}
          initial={
            editing.menu
              ? { ...editing.menu, route: editing.menu.route ?? "", pageId: editing.menu.pageId ?? "" }
              : { parentId: editing.parentId ?? undefined, sort: 0, visible: true }
          }
          onClose={() => setEditing(null)}
          onSubmit={async (values) => {
            const input: MenuInput = {
              parentId: text(values.parentId) || null,
              type: editing.type,
              name: text(values.name),
              icon: text(values.icon),
              sort: typeof values.sort === "number" ? values.sort : 0,
              visible: editing.type === "button" ? true : values.visible !== false,
              route: text(values.route) || null,
              pageId: text(values.pageId) || null,
              permissionId: text(values.permissionId) || null,
            };
            if (editing.menu) {
              await accessApi.updateMenu(editing.menu.id, input);
            } else {
              await accessApi.createMenu(input);
            }
            await data.reload();
          }}
        />
      ) : null}
    </PageStack>
  );
}
