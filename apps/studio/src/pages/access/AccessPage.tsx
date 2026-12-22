import {
  actionColumn,
  FormDialog,
  PickerDialog,
  SelectField,
  TablePanel,
  TabsView,
  useFeedback,
} from "@ai-admin/component-kit";
import type { FormField } from "@ai-admin/page-schema";
import { useEffect, useMemo, useState } from "react";
import {
  iamApi,
  type Grant,
  type Permission,
  type ResourceType,
  type Role,
  type Subject,
} from "../../api/iam";
import { formatPageTime, listPages, type PageSummary } from "../../api/pages";
import { listTemplates, type TemplateSummary } from "../../api/templates";
import { ManagementHeader } from "../ManagementHeader";

type AccessData = {
  subjects: Subject[];
  roles: Role[];
  permissions: Permission[];
  grants: Grant[];
  pages: PageSummary[];
  templates: TemplateSummary[];
};

const emptyData: AccessData = { subjects: [], roles: [], permissions: [], grants: [], pages: [], templates: [] };

const allResources = "*";

const resourceTypes: { value: ResourceType; label: string }[] = [
  { value: "platform", label: "整个平台" },
  { value: "page", label: "页面" },
  { value: "template", label: "模板" },
];

const resourceTypeLabels: Record<string, string> = {
  platform: "平台",
  page: "页面",
  template: "模板",
  agent: "生成",
  iam: "授权",
};

const memberFields = (editing: boolean): FormField[] => [
  { name: "sub", label: "账号标识", type: "input", required: true, disabled: editing, placeholder: "SSO 中的 sub" },
  { name: "displayName", label: "姓名", type: "input" },
  { name: "email", label: "邮箱", type: "input", span: 2 },
];

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function scopeLabel(grant: Pick<Grant, "resourceType" | "resourceId">, data: AccessData) {
  if (grant.resourceType === "platform") {
    return "整个平台";
  }
  if (grant.resourceType === "page") {
    if (!grant.resourceId) {
      return "全部页面";
    }
    return `页面：${data.pages.find((page) => page.id === grant.resourceId)?.name ?? grant.resourceId}`;
  }
  if (!grant.resourceId) {
    return "全部模板";
  }
  return `模板：${data.templates.find((template) => template.id === grant.resourceId)?.name ?? grant.resourceId}`;
}

export function AccessPage() {
  const feedback = useFeedback();
  const [data, setData] = useState<AccessData>(emptyData);
  const [loading, setLoading] = useState(false);
  const [editingMember, setEditingMember] = useState<Subject | "new" | null>(null);
  const [grantingSub, setGrantingSub] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    try {
      const [subjects, roles, permissions, grants, pages, templates] = await Promise.all([
        iamApi.listSubjects(),
        iamApi.listRoles(),
        iamApi.listPermissions(),
        iamApi.listGrants(),
        listPages().catch(() => []),
        listTemplates().catch(() => []),
      ]);
      setData({ subjects, roles, permissions, grants, pages, templates });
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "加载失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const run = async (task: () => Promise<unknown>, done: string) => {
    try {
      await task();
      feedback.success(done);
      await reload();
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "操作失败");
    }
  };

  const memberRecords = useMemo(
    () =>
      data.subjects.map((subject) => ({
        id: subject.id,
        sub: subject.sub,
        displayName: subject.displayName,
        email: subject.email ?? "",
        status: subject.status === "active" ? "正常" : "停用",
        roles: data.grants
          .filter((grant) => grant.sub === subject.sub)
          .map((grant) => `${grant.roleName}（${scopeLabel(grant, data)}）`)
          .join("、"),
        createdAt: formatPageTime(subject.createdAt),
        actions: ["编辑", "授权", subject.status === "active" ? "停用" : "启用"],
      })),
    [data],
  );

  const grantRecords = useMemo(
    () =>
      data.grants.map((grant) => ({
        id: grant.id,
        member: grant.displayName ? `${grant.displayName}（${grant.sub}）` : grant.sub,
        roleName: grant.roleName,
        scope: scopeLabel(grant, data),
        createdBy: grant.createdBySub ?? "",
        createdAt: formatPageTime(grant.createdAt),
        actions: ["收回"],
      })),
    [data],
  );

  const permissionNames = useMemo(
    () => new Map(data.permissions.map((permission) => [permission.key, permission.name])),
    [data.permissions],
  );

  const roleRecords = useMemo(
    () =>
      data.roles.map((role) => ({
        id: role.id,
        name: role.name,
        key: role.key,
        description: role.description,
        permissions: role.permissions.map((key) => permissionNames.get(key) ?? key).join("、"),
      })),
    [data.roles, permissionNames],
  );

  const permissionRecords = useMemo(
    () =>
      data.permissions.map((permission) => ({
        id: permission.id,
        key: permission.key,
        name: permission.name,
        resourceType: resourceTypeLabels[permission.resourceType] ?? permission.resourceType,
        description: permission.description,
      })),
    [data.permissions],
  );

  const members = (
    <TablePanel
      title="编辑器成员"
      loading={loading}
      actions={[{ label: "登记成员", primary: true, onClick: () => setEditingMember("new") }]}
      columns={[
        { title: "账号标识", dataIndex: "sub", width: 180 },
        { title: "姓名", dataIndex: "displayName", width: 120 },
        { title: "邮箱", dataIndex: "email", width: 200 },
        { title: "已授角色", dataIndex: "roles", width: 320 },
        { title: "状态", dataIndex: "status", widget: "tag", width: 80 },
        { title: "登记时间", dataIndex: "createdAt", width: 170 },
        actionColumn(180),
      ]}
      records={memberRecords}
      onRefresh={reload}
      onAction={(label, record) => {
        const subject = data.subjects.find((item) => item.id === record.id);
        if (!subject) {
          return;
        }
        if (label === "编辑") {
          setEditingMember(subject);
        } else if (label === "授权") {
          setGrantingSub(subject.sub);
        } else if (label === "停用" || label === "启用") {
          void run(
            () => iamApi.setSubjectStatus(subject.sub, label === "启用" ? "active" : "disabled"),
            `已${label}`,
          );
        }
      }}
    />
  );

  const grants = (
    <TablePanel
      title="授权记录"
      loading={loading}
      actions={[{ label: "新增授权", primary: true, onClick: () => setGrantingSub("") }]}
      columns={[
        { title: "成员", dataIndex: "member", width: 220 },
        { title: "角色", dataIndex: "roleName", width: 120 },
        { title: "范围", dataIndex: "scope", width: 260 },
        { title: "授权人", dataIndex: "createdBy", width: 140 },
        { title: "授权时间", dataIndex: "createdAt", width: 170 },
        actionColumn(100),
      ]}
      records={grantRecords}
      onRefresh={reload}
      onAction={(label, record) => {
        const grant = data.grants.find((item) => item.id === record.id);
        if (label === "收回" && grant) {
          void feedback
            .confirm(`收回「${grant.displayName || grant.sub}」的${grant.roleName}？`, scopeLabel(grant, data), true)
            .then((ok) => (ok ? run(() => iamApi.deleteGrant(grant.id), "已收回") : undefined));
        }
      }}
    />
  );

  const roles = (
    <div className="flex flex-col gap-3">
      <TablePanel
        title="内置角色"
        loading={loading}
        height={260}
        columns={[
          { title: "角色", dataIndex: "name", width: 120 },
          { title: "标识", dataIndex: "key", width: 120 },
          { title: "说明", dataIndex: "description", width: 260 },
          { title: "包含权限", dataIndex: "permissions", width: 420 },
        ]}
        records={roleRecords}
      />
      <TablePanel
        title="权限"
        loading={loading}
        height={400}
        columns={[
          { title: "权限标识", dataIndex: "key", width: 160 },
          { title: "名称", dataIndex: "name", width: 140 },
          { title: "作用对象", dataIndex: "resourceType", width: 100 },
          { title: "说明", dataIndex: "description", width: 420 },
        ]}
        records={permissionRecords}
      />
    </div>
  );

  return (
    <div className="flex h-screen flex-col bg-[#f5f5f5] text-foreground">
      <ManagementHeader title="编辑器权限" current="access" />
      <main className="min-h-0 flex-1 overflow-auto p-4">
        <TabsView
          props={{ type: "line", size: "middle", placement: "top", centered: false }}
          panes={[
            { key: "members", title: "成员", content: members },
            { key: "grants", title: "授权记录", content: grants },
            { key: "roles", title: "角色与权限", content: roles },
          ]}
        />
      </main>
      {editingMember ? (
        <FormDialog
          title={editingMember === "new" ? "登记成员" : "编辑成员"}
          fields={memberFields(editingMember !== "new")}
          initial={editingMember === "new" ? {} : { ...editingMember, email: editingMember.email ?? "" }}
          onClose={() => setEditingMember(null)}
          onSubmit={async (values) => {
            const sub = editingMember === "new" ? text(values.sub) : editingMember.sub;
            const email = text(values.email);
            await iamApi.upsertSubject(sub, { displayName: text(values.displayName), email: email || null });
            await reload();
          }}
        />
      ) : null}
      {grantingSub !== null ? (
        <GrantDialog
          data={data}
          initialSub={grantingSub}
          onClose={() => setGrantingSub(null)}
          onSaved={reload}
        />
      ) : null}
    </div>
  );
}

function GrantDialog({
  data,
  initialSub,
  onClose,
  onSaved,
}: {
  data: AccessData;
  initialSub: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [sub, setSub] = useState(initialSub);
  const [roleKey, setRoleKey] = useState("");
  const [resourceType, setResourceType] = useState<ResourceType>("platform");
  const [resourceId, setResourceId] = useState(allResources);

  const resourceOptions =
    resourceType === "page"
      ? [{ value: allResources, label: "全部页面" }, ...data.pages.map((page) => ({ value: page.id, label: page.name }))]
      : [
          { value: allResources, label: "全部模板" },
          ...data.templates.map((template) => ({ value: template.id, label: template.name })),
        ];
  const role = data.roles.find((item) => item.key === roleKey);
  const subject = data.subjects.find((item) => item.sub === initialSub);

  return (
    <PickerDialog
      title={subject ? `授权：${subject.displayName || subject.sub}` : "新增授权"}
      onClose={onClose}
      onSubmit={async () => {
        if (!sub || !roleKey) {
          throw new Error("请选择成员和角色");
        }
        await iamApi.createGrant({
          sub,
          roleKey,
          resourceType,
          resourceId: resourceType === "platform" || resourceId === allResources ? null : resourceId,
        });
        await onSaved();
      }}
    >
      <div className="flex flex-col gap-3">
        <SelectField
          name="sub"
          label="成员"
          required
          disabled={Boolean(initialSub)}
          value={sub}
          onChange={setSub}
          options={data.subjects
            .filter((item) => item.status === "active")
            .map((item) => ({ value: item.sub, label: item.displayName ? `${item.displayName}（${item.sub}）` : item.sub }))}
        />
        <SelectField
          name="roleKey"
          label="角色"
          required
          value={roleKey}
          onChange={setRoleKey}
          options={data.roles.map((item) => ({ value: item.key, label: item.name }))}
        />
        <SelectField
          name="resourceType"
          label="范围"
          required
          value={resourceType}
          onChange={(value) => {
            if (value === "platform" || value === "page" || value === "template") {
              setResourceType(value);
              setResourceId(allResources);
            }
          }}
          options={resourceTypes}
        />
        {resourceType !== "platform" ? (
          <SelectField
            name="resourceId"
            label={resourceType === "page" ? "页面" : "模板"}
            required
            value={resourceId}
            onChange={(value) => setResourceId(value || allResources)}
            options={resourceOptions}
          />
        ) : null}
        <p className="text-xs text-[#8c8c8c]">
          {role ? `${role.name}：${role.description}。` : ""}
          授权管理只在“整个平台”范围生效；按页面或模板授权时，只对选中的页面或模板生效。
        </p>
      </div>
    </PickerDialog>
  );
}
