import { useFeedback } from "@ai-admin/component-kit";
import type { FormField } from "@ai-admin/page-schema";
import { useEffect, useMemo, useState } from "react";
import { accessApi, type PageResult, type Permission } from "../api/access";
import { actionColumn, FormDialog, formatTime, PageStack, SearchPanel, TablePanel, text, useLoader } from "./shared";

const fields: FormField[] = [
  { name: "name", label: "权限点名称", type: "input", required: true },
  { name: "code", label: "权限点编码", type: "input", required: true, placeholder: "例如 wtb:scpMpsOverviewDetail.query" },
  { name: "url", label: "接口地址", type: "input", span: 2, placeholder: "例如 /plans/export" },
  { name: "service", label: "所属服务", type: "input" },
  { name: "description", label: "说明", type: "textarea", span: 2 },
];

const emptyPage: PageResult<Permission> = { items: [], total: 0, page: 1, pageSize: 10 };

export function PermissionPage() {
  const feedback = useFeedback();
  const [query, setQuery] = useState({ name: "", code: "", url: "" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editing, setEditing] = useState<Permission | "new" | null>(null);
  const permissions = useLoader(
    () => accessApi.pagePermissions({ page, pageSize, name: query.name, code: query.code, url: query.url }),
    emptyPage,
  );

  useEffect(() => {
    void permissions.reload();
  }, [page, pageSize, query]);

  const records = useMemo(
    () =>
      permissions.data.items.map((item) => ({
        ...item,
        url: item.url ?? "",
        updatedAt: formatTime(item.updatedAt),
        actions: ["编辑", "删除"],
      })),
    [permissions.data.items],
  );

  const reloadPage = async () => {
    const result = await permissions.reload();
    if (result && result.items.length === 0 && result.total > 0 && page > 1) {
      setPage(page - 1);
    }
  };

  const remove = async (item: Permission) => {
    if (!(await feedback.confirm(`删除权限点「${item.name}」？`, "仍被菜单引用时不能删除。", true))) {
      return;
    }
    try {
      await accessApi.deletePermission(item.id);
      feedback.success("已删除");
      await reloadPage();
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
        onSearch={(values) => {
          setQuery({ name: text(values.name), code: text(values.code), url: text(values.url) });
          setPage(1);
        }}
      />
      <TablePanel
        title="权限点"
        loading={permissions.loading}
        pagination
        page={page}
        pageSize={pageSize}
        total={permissions.data.total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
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
        onRefresh={reloadPage}
        onAction={(label, record) => {
          const item = permissions.data.items.find((permission) => permission.id === record.id);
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
            await reloadPage();
          }}
        />
      ) : null}
    </PageStack>
  );
}
