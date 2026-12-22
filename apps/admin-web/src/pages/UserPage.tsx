import { useEffect, useMemo, useState } from "react";
import { accessApi, type Role, type Subject, type UserRole } from "../api/access";
import { actionColumn, FormDialog, includesText, PageStack, SearchPanel, TablePanel, text, useLoader } from "./shared";

type Dialog = { kind: "register" } | { kind: "assign"; subject: Subject } | { kind: "revoke"; subject: Subject };

export function UserPage() {
  const data = useLoader(
    async () => {
      const [subjects, assignments, roles] = await Promise.all([
        accessApi.listSubjects(),
        accessApi.listUserRoles(),
        accessApi.listRoles(),
      ]);
      return { subjects, assignments, roles };
    },
    { subjects: [] as Subject[], assignments: [] as UserRole[], roles: [] as Role[] },
  );
  const [query, setQuery] = useState({ account: "", name: "" });
  const [dialog, setDialog] = useState<Dialog | null>(null);

  useEffect(() => {
    void data.reload();
  }, []);

  const assignedOf = (sub: string) => data.data.assignments.filter((item) => item.sub === sub);

  const records = useMemo(
    () =>
      data.data.subjects
        .filter((subject) => includesText(subject.sub, query.account) && includesText(subject.displayName, query.name))
        .map((subject) => {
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
    [data.data, query],
  );

  return (
    <PageStack>
      <SearchPanel
        fields={[
          { name: "account", label: "用户账号", type: "input" },
          { name: "name", label: "用户昵称", type: "input" },
        ]}
        onSearch={(values) => setQuery({ account: text(values.account), name: text(values.name) })}
      />
      <TablePanel
        title="用户授权"
        loading={data.loading}
        actions={[{ label: "登记成员", primary: true, onClick: () => setDialog({ kind: "register" }) }]}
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
          const subject = data.data.subjects.find((item) => item.id === record.id);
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
      {dialog?.kind === "register" ? (
        <FormDialog
          title="登记成员"
          fields={[
            { name: "sub", label: "用户账号", type: "input", required: true, placeholder: "Keycloak 用户标识" },
            { name: "displayName", label: "用户昵称", type: "input" },
            { name: "email", label: "邮箱", type: "input", span: 2 },
          ]}
          onClose={() => setDialog(null)}
          onSubmit={async (values) => {
            await accessApi.upsertSubject(text(values.sub), {
              displayName: text(values.displayName),
              email: text(values.email) || null,
            });
            await data.reload();
          }}
        />
      ) : null}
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
