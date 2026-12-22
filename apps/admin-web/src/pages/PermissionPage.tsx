import { useFeedback } from "@ai-admin/component-kit";
import type { FormField } from "@ai-admin/page-schema";
import { useEffect, useMemo, useState } from "react";
import { accessApi, type Permission } from "../api/access";
import { actionColumn, FormDialog, formatTime, includesText, PageStack, SearchPanel, TablePanel, text, useLoader } from "./shared";

const fields: FormField[] = [
  { name: "name", label: "权限点名称", type: "input", required: true },
  { name: "code", label: "权限点编码", type: "input", required: true, placeholder: "例如 wtb:scpMpsOverviewDetail.query" },
  { name: "url", label: "接口地址", type: "input", span: 2, placeholder: "例如 /plans/export" },
  { name: "service", label: "所属服务", type: "input" },
  { name: "description", label: "说明", type: "textarea", span: 2 },
];

export function PermissionPage() {
  const feedback = useFeedback();
  const permissions = useLoader(accessApi.listPermissions, [] as Permission[]);
  const [query, setQuery] = useState({ name: "", code: "", url: "" });
  const [editing, setEditing] = useState<Permission | "new" | null>(null);

  useEffect(() => {
    void permissions.reload();
  }, []);

  const records = useMemo(
    () =>
      permissions.data
        .filter(
          (item) =>
            includesText(item.name, query.name) && includesText(item.code, query.code) && includesText(item.url, query.url),
        )
        .map((item) => ({
          ...item,
          url: item.url ?? "",
          updatedAt: formatTime(item.updatedAt),
          actions: ["编辑", "删除"],
        })),
    [permissions.data, query],
  );

  const remove = async (item: Permission) => {
    if (!(await feedback.confirm(`删除权限点「${item.name}」？`, "仍被菜单引用时不能删除。", true))) {
      return;
    }
    try {
      await accessApi.deletePermission(item.id);
      feedback.success("已删除");
      await permissions.reload();
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "删除失败");
    }
  };

  return (
    <PageStack>
      <SearchPanel
        fields={[
          { name: "name", label: "权限点名称", type: "input" },
          { name: "code", label: "权限点编码", type: "input" },
          { name: "url", label: "url", type: "input" },
        ]}
        onSearch={(values) => setQuery({ name: text(values.name), code: text(values.code), url: text(values.url) })}
      />
      <TablePanel
        title="权限点"
        loading={permissions.loading}
        actions={[{ label: "新增", primary: true, onClick: () => setEditing("new") }]}
        columns={[
          { title: "权限点名称", dataIndex: "name", width: 200 },
          { title: "权限点编码", dataIndex: "code", width: 280 },
          { title: "url", dataIndex: "url", width: 320 },
          { title: "服务", dataIndex: "service", width: 120 },
          { title: "更新时间", dataIndex: "updatedAt", width: 170 },
          actionColumn(120),
        ]}
        records={records}
        onRefresh={permissions.reload}
        onAction={(label, record) => {
          const item = permissions.data.find((permission) => permission.id === record.id);
          if (!item) {
            return;
          }
          if (label === "编辑") {
            setEditing(item);
          } else if (label === "删除") {
            void remove(item);
          }
        }}
      />
      {editing ? (
        <FormDialog
          title={editing === "new" ? "新增权限点" : "编辑权限点"}
          fields={fields}
          initial={editing === "new" ? undefined : { ...editing, url: editing.url ?? "" }}
          onClose={() => setEditing(null)}
          onSubmit={async (values) => {
            const input = {
              code: text(values.code),
              name: text(values.name),
              url: text(values.url) || null,
              service: text(values.service),
              description: text(values.description),
            };
            if (editing === "new") {
              await accessApi.createPermission(input);
            } else {
              await accessApi.updatePermission(editing.id, input);
            }
            await permissions.reload();
          }}
        />
      ) : null}
    </PageStack>
  );
}
