import { CheckTree, useFeedback } from "@ai-admin/component-kit";
import type { FormField } from "@ai-admin/page-schema";
import { useEffect, useMemo, useState } from "react";
import { accessApi, type Menu, type PageResult, type Permission, type RecordStatus, type Role } from "../api/access";
import { menuCheckNodes } from "./menu-tree";
import {
  actionColumn,
  FormDialog,
  formatTime,
  PageStack,
  PickerDialog,
  SearchPanel,
  statusLabel,
  statusOptions,
  TablePanel,
  text,
  useLoader,
} from "./shared";

const fields: FormField[] = [
  { name: "name", label: "角色名称", type: "input", required: true },
  { name: "code", label: "角色标识", type: "input", required: true, placeholder: "例如 business_admin" },
  { name: "sort", label: "显示顺序", type: "number", min: 0 },
  { name: "status", label: "状态", type: "select", options: statusOptions, required: true, defaultValue: "active" },
  { name: "description", label: "备注", type: "textarea", span: 2 },
];

const emptyRoles: PageResult<Role> = { items: [], total: 0, page: 1, pageSize: 10 };

export function RolePage() {
  const feedback = useFeedback();
  const [query, setQuery] = useState({ name: "", status: "" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const data = useLoader(
    async () => {
      const [roles, menus, permissions, bound] = await Promise.all([
        accessApi.pageRoles({ page, pageSize, name: query.name, status: query.status }),
        accessApi.listMenus(),
        accessApi.listPermissions(),
        accessApi.getTenantPackage().catch(() => null),
      ]);
      const packageMenuIds = bound ? (await accessApi.getPackageMenus(bound.packageId)).menuIds : null;
      return { roles, menus, permissions, packageMenuIds };
    },
    {
      roles: emptyRoles,
      menus: [] as Menu[],
      permissions: [] as Permission[],
      packageMenuIds: null as string[] | null,
    },
  );
  const [editing, setEditing] = useState<Role | "new" | null>(null);
  const [picking, setPicking] = useState<{ role: Role; menuIds: string[] } | null>(null);

  useEffect(() => {
    void data.reload();
  }, [page, pageSize, query]);

  const records = useMemo(
    () =>
      data.data.roles.items.map((role) => ({
        ...role,
        kind: role.builtin ? "内置角色" : "自定义角色",
        status: statusLabel(role.status),
        menuCount: role.menuIds.length,
        updatedAt: formatTime(role.updatedAt),
        actions: [
          "编辑",
          "配置菜单",
          role.status === "active" ? "停用" : "启用",
          ...(role.builtin ? [] : ["删除"]),
        ],
      })),
    [data.data.roles.items],
  );

  const reloadPage = async () => {
    const result = await data.reload();
    if (result && result.roles.items.length === 0 && result.roles.total > 0 && page > 1) {
      setPage(page - 1);
    }
  };

  const run = async (task: () => Promise<unknown>, done: string) => {
    try {
      await task();
      feedback.success(done);
      await reloadPage();
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "操作失败");
    }
  };

  const roleInput = (role: Role, status: RecordStatus) => ({
    code: role.code,
    name: role.name,
    sort: role.sort,
    description: role.description,
    status,
  });

  return (
    <PageStack>
      <SearchPanel
        fields={[
          { name: "name", label: "角色名称", type: "input" },
          { name: "status", label: "状态", type: "select", options: statusOptions },
        ]}
        onSearch={(values) => {
          setQuery({ name: text(values.name), status: text(values.status) });
          setPage(1);
        }}
      />
      <TablePanel
        title="角色"
        loading={data.loading}
        pagination
        page={page}
        pageSize={pageSize}
        total={data.data.roles.total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        actions={[{ label: "新增", primary: true, onClick: () => setEditing("new") }]}
        columns={[
          { title: "角色名称", dataIndex: "name", width: 160 },
          { title: "角色类型", dataIndex: "kind", width: 110 },
          { title: "角色标识", dataIndex: "code", width: 160 },
          { title: "显示顺序", dataIndex: "sort", width: 90, align: "right" },
          { title: "菜单数", dataIndex: "menuCount", width: 80, align: "right" },
          { title: "备注", dataIndex: "description", width: 180 },
          { title: "状态", dataIndex: "status", widget: "tag", width: 80 },
          { title: "更新时间", dataIndex: "updatedAt", width: 170 },
          actionColumn(260),
        ]}
        records={records}
        onRefresh={reloadPage}
        onAction={(label, record) => {
          const role = data.data.roles.items.find((item) => item.id === record.id);
          if (!role) {
            return;
          }
          if (label === "编辑") {
            setEditing(role);
          } else if (label === "配置菜单") {
            if (!data.data.packageMenuIds) {
              feedback.error("当前租户还没有绑定套餐，请先到租户套餐里绑定");
              return;
            }
            setPicking({ role, menuIds: role.menuIds });
          } else if (label === "停用" || label === "启用") {
            void run(() => accessApi.updateRole(role.id, roleInput(role, label === "启用" ? "active" : "disabled")), `已${label}`);
          } else if (label === "删除") {
            void feedback
              .confirm(`删除角色「${role.name}」？`, "已分配给成员的这个角色会一起收回。", true)
              .then((ok) => (ok ? run(() => accessApi.deleteRole(role.id), "已删除") : undefined));
          }
        }}
      />
      {editing ? (
        <FormDialog
          title={editing === "new" ? "新增角色" : "编辑角色"}
          fields={fields}
          initial={editing === "new" ? { sort: 0, status: "active" } : editing}
          onClose={() => setEditing(null)}
          onSubmit={async (values) => {
            const input = {
              code: text(values.code),
              name: text(values.name),
              sort: typeof values.sort === "number" ? values.sort : 0,
              description: text(values.description),
              status: (text(values.status) || "active") as RecordStatus,
            };
            if (editing === "new") {
              await accessApi.createRole(input);
            } else {
              await accessApi.updateRole(editing.id, input);
            }
            await reloadPage();
          }}
        />
      ) : null}
      {picking && data.data.packageMenuIds ? (
        <PickerDialog
          title={`配置菜单：${picking.role.name}`}
          onClose={() => setPicking(null)}
          onSubmit={async () => {
            await accessApi.setRoleMenus(picking.role.id, picking.menuIds);
            await reloadPage();
          }}
        >
          <CheckTree
            nodes={menuCheckNodes(data.data.menus, data.data.permissions, new Set(data.data.packageMenuIds))}
            value={picking.menuIds}
            onChange={(menuIds) => setPicking({ ...picking, menuIds })}
          />
        </PickerDialog>
      ) : null}
    </PageStack>
  );
}
