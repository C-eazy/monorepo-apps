import { AccountPanel } from "@ai-admin/component-kit";
import { useEffect, useMemo, useState } from "react";
import { accessApi, type PageResult, type Role, type Subject, type UserRole } from "../api/access";
import { request } from "../api/request";
import { actionColumn, FormDialog, PageStack, SearchPanel, text, useLoader } from "./shared";

type Dialog = { kind: "assign" | "revoke"; subject: Subject };

const emptySubjects: PageResult<Subject> = { items: [], total: 0, page: 1, pageSize: 10 };

export function UserPage() {
  const [query, setQuery] = useState({ account: "", name: "" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const data = useLoader(
    async () => {
      const [subjects, members, assignments, roles] = await Promise.all([
        accessApi.pageSubjects({ page, pageSize, sub: query.account, displayName: query.name }),
        accessApi.listSubjects(),
        accessApi.listUserRoles(),
        accessApi.listRoles(),
      ]);
      return { subjects, members, assignments, roles };
    },
    { subjects: emptySubjects, members: [] as Subject[], assignments: [] as UserRole[], roles: [] as Role[] },
  );
  const [dialog, setDialog] = useState<Dialog | null>(null);

  useEffect(() => {
    void data.reload();
  }, [page, pageSize, query]);

  const assignedOf = (sub: string) => data.data.assignments.filter((item) => item.sub === sub);

  const records = useMemo(
    () =>
      data.data.subjects.items.map((subject) => {
        const assigned = data.data.assignments.filter((item) => item.sub === subject.sub);
        return {
          id: subject.id,
          sub: subject.sub,
          displayName: subject.displayName,
          email: subject.email ?? "",
          roles: assigned.map((item) => item.roleName).join("、"),
          actions: assigned.length > 0 ? ["分配角色", "收回角色"] : ["分配角色"],
        };
      }),
    [data.data],
  );

  return (
    <PageStack>
      <SearchPanel
        fields={[
          { name: "account", label: "用户账号", type: "input" },
          { name: "name", label: "用户昵称", type: "input" },
        ]}
        onSearch={(values) => {
          setQuery({ account: text(values.account), name: text(values.name) });
          setPage(1);
        }}
      />
      <AccountPanel
        request={request}
        base="/api/users"
        memberSubs={data.data.members.map((subject) => subject.sub)}
        title="用户授权"
        loading={data.loading}
        pagination
        page={page}
        pageSize={pageSize}
        total={data.data.subjects.total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        columns={[
          { title: "用户账号", dataIndex: "sub", width: 220 },
          { title: "用户昵称", dataIndex: "displayName", width: 140 },
          { title: "邮箱", dataIndex: "email", width: 200 },
          { title: "当前租户角色", dataIndex: "roles", width: 260 },
          actionColumn(180),
        ]}
        records={records}
        onRefresh={data.reload}
        onAction={(label, record) => {
          const subject = data.data.subjects.items.find((item) => item.id === record.id);
          if (!subject) {
            return;
          }
          if (label === "分配角色") {
            setDialog({ kind: "assign", subject });
          } else if (label === "收回角色") {
            setDialog({ kind: "revoke", subject });
          }
        }}
      />
      {dialog?.kind === "assign" ? (
        <FormDialog
          title={`分配角色：${dialog.subject.displayName || dialog.subject.sub}`}
          columns={1}
          fields={[
            {
              name: "roleId",
              label: "角色",
              type: "select",
              required: true,
              options: data.data.roles
                .filter((role) => role.status === "active" && !assignedOf(dialog.subject.sub).some((item) => item.roleId === role.id))
                .map((role) => ({ value: role.id, label: role.name, description: role.code })),
            },
          ]}
          onClose={() => setDialog(null)}
          onSubmit={async (values) => {
            await accessApi.createUserRole(dialog.subject.sub, text(values.roleId));
            await data.reload();
          }}
        />
      ) : null}
      {dialog?.kind === "revoke" ? (
        <FormDialog
          title={`收回角色：${dialog.subject.displayName || dialog.subject.sub}`}
          columns={1}
          fields={[
            {
              name: "assignmentId",
              label: "角色",
              type: "select",
              required: true,
              options: assignedOf(dialog.subject.sub).map((item) => ({ value: item.id, label: item.roleName, description: item.roleCode })),
            },
          ]}
          onClose={() => setDialog(null)}
          onSubmit={async (values) => {
            const assignment = assignedOf(dialog.subject.sub).find((item) => item.id === text(values.assignmentId));
            if (!assignment) {
              throw new Error("请选择角色");
            }
            await accessApi.deleteUserRole(assignment.id);
            await data.reload();
          }}
        />
      ) : null}
    </PageStack>
  );
}
