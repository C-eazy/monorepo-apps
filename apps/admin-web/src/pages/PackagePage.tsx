import { CheckTree, useFeedback } from "@ai-admin/component-kit";
import type { FormField } from "@ai-admin/page-schema";
import { useEffect, useMemo, useState } from "react";
import { accessApi, type Menu, type Package, type Permission, type RecordStatus } from "../api/access";
import { menuCheckNodes } from "./menu-tree";
import {
  actionColumn,
  FormDialog,
  formatTime,
  includesText,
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
  { name: "code", label: "套餐编号", type: "input", required: true },
  { name: "name", label: "套餐名称", type: "input", required: true },
  { name: "status", label: "状态", type: "select", options: statusOptions, required: true, defaultValue: "active" },
  { name: "description", label: "备注", type: "textarea", span: 2 },
];

export function PackagePage() {
  const feedback = useFeedback();
  const data = useLoader(
    async () => {
      const [packages, menus, permissions, bound] = await Promise.all([
        accessApi.listPackages(),
        accessApi.listMenus(),
        accessApi.listPermissions(),
        accessApi.getTenantPackage().catch(() => null),
      ]);
      return { packages, menus, permissions, boundPackageId: bound?.packageId ?? null };
    },
    { packages: [] as Package[], menus: [] as Menu[], permissions: [] as Permission[], boundPackageId: null as string | null },
  );
  const [query, setQuery] = useState({ name: "", status: "" });
  const [editing, setEditing] = useState<Package | "new" | null>(null);
  const [picking, setPicking] = useState<{ pack: Package; menuIds: string[] } | null>(null);

  useEffect(() => {
    void data.reload();
  }, []);

  const records = useMemo(
    () =>
      data.data.packages
        .filter((item) => includesText(item.name, query.name) && (!query.status || item.status === query.status))
        .map((item) => ({
          ...item,
          status: statusLabel(item.status),
          tenant: item.id === data.data.boundPackageId ? "当前租户" : "",
          updatedAt: formatTime(item.updatedAt),
          actions: item.id === data.data.boundPackageId ? ["编辑", "配置菜单", "删除"] : ["编辑", "配置菜单", "绑定当前租户", "删除"],
        })),
    [data.data, query],
  );

  const run = async (task: () => Promise<unknown>, done: string) => {
    try {
      await task();
      feedback.success(done);
      await data.reload();
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "操作失败");
    }
  };

  return (
    <PageStack>
      <SearchPanel
        fields={[
          { name: "name", label: "套餐名称", type: "input" },
          { name: "status", label: "状态", type: "select", options: statusOptions },
        ]}
        onSearch={(values) => setQuery({ name: text(values.name), status: text(values.status) })}
      />
      <TablePanel
        title="租户套餐"
        loading={data.loading}
        actions={[{ label: "新增", primary: true, onClick: () => setEditing("new") }]}
        columns={[
          { title: "套餐编号", dataIndex: "code", width: 140 },
          { title: "套餐名称", dataIndex: "name", width: 220 },
          { title: "备注", dataIndex: "description", width: 200 },
          { title: "状态", dataIndex: "status", widget: "tag", width: 80 },
          { title: "使用情况", dataIndex: "tenant", width: 100 },
          { title: "更新时间", dataIndex: "updatedAt", width: 170 },
          actionColumn(300),
        ]}
        records={records}
        onRefresh={data.reload}
        onAction={(label, record) => {
          const pack = data.data.packages.find((item) => item.id === record.id);
          if (!pack) {
            return;
          }
          if (label === "编辑") {
            setEditing(pack);
          } else if (label === "配置菜单") {
            void accessApi
              .getPackageMenus(pack.id)
              .then((result) => setPicking({ pack, menuIds: result.menuIds }))
              .catch((error: unknown) => feedback.error(error instanceof Error ? error.message : "加载失败"));
          } else if (label === "绑定当前租户") {
            void feedback
              .confirm(`当前租户改用「${pack.name}」？`, "角色里超出新套餐的菜单不再生效。")
              .then((ok) => (ok ? run(() => accessApi.bindTenantPackage(pack.id), "已绑定") : undefined));
          } else if (label === "删除") {
            void feedback
              .confirm(`删除套餐「${pack.name}」？`, "仍被租户使用时不能删除。", true)
              .then((ok) => (ok ? run(() => accessApi.deletePackage(pack.id), "已删除") : undefined));
          }
        }}
      />
      {editing ? (
        <FormDialog
          title={editing === "new" ? "新增套餐" : "编辑套餐"}
          fields={fields}
          initial={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSubmit={async (values) => {
            const input = {
              code: text(values.code),
              name: text(values.name),
              description: text(values.description),
              status: (text(values.status) || "active") as RecordStatus,
            };
            if (editing === "new") {
              await accessApi.createPackage(input);
            } else {
              await accessApi.updatePackage(editing.id, input);
            }
            await data.reload();
          }}
        />
      ) : null}
      {picking ? (
        <PickerDialog
          title={`配置菜单：${picking.pack.name}`}
          onClose={() => setPicking(null)}
          onSubmit={async () => {
            await accessApi.setPackageMenus(picking.pack.id, picking.menuIds);
          }}
        >
          <CheckTree
            nodes={menuCheckNodes(data.data.menus, data.data.permissions)}
            value={picking.menuIds}
            onChange={(menuIds) => setPicking({ ...picking, menuIds })}
          />
        </PickerDialog>
      ) : null}
    </PageStack>
  );
}
