import { Alert, Button, Form, Input, Modal, Select, Space, Table, Tag, Typography } from "antd";
import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { useFeedback } from "../feedback/feedback";
import { TablePanel } from "../table/TablePanel";

type Account = {
  sub: string;
  username: string;
  displayName: string;
  email: string | null;
  enabled: boolean;
};

type Directory = { canManage: boolean; selfSub: string; users: Account[] };
type AccountInput = { username: string; displayName: string; email: string; password: string };
type Props = Omit<ComponentProps<typeof TablePanel>, "actions" | "onRefresh"> & {
  request: <T>(path: string, init?: RequestInit) => Promise<T>;
  base: string;
  memberSubs: string[];
  onRefresh: () => Promise<unknown>;
};

export function AccountPanel({ request, base, memberSubs, onRefresh, ...panel }: Props) {
  const feedback = useFeedback();
  const [directory, setDirectory] = useState<Directory>();
  const [dialog, setDialog] = useState<"create" | "register" | "directory" | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const registered = new Set(memberSubs);
  const users = directory?.canManage ? directory.users : [];
  const load = useCallback(async () => {
    try {
      setDirectory(await request<Directory>(`${base}/accounts`));
    } catch (error) {
      setDirectory(undefined);
      feedback.error(error instanceof Error ? error.message : "账号目录加载失败");
    }
  }, [base, feedback, request]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(values: Partial<AccountInput>) {
    if (busy || !values.username) return;
    const creating = dialog === "create";
    const username = values.username.trim();
    const body = creating
      ? { username, displayName: values.displayName?.trim() ?? "", email: values.email?.trim() ?? "", password: values.password }
      : { username };
    setBusy(true);
    try {
      await request(`${base}/${creating ? "accounts" : "members"}`, { method: "POST", body: JSON.stringify(body) });
      setDialog(null);
      feedback.success(`${creating ? "已创建账号并登记成员" : "已登记成员"}，请按需分配角色`);
      await Promise.all([onRefresh(), load()]);
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(user: Account) {
    if (busy || !directory?.canManage || user.sub === directory.selfSub) return;
    const action = user.enabled ? "停用" : "启用";
    const confirmed = await feedback.confirm(
      `全局${action}账号「${user.username}」？`,
      `此操作会同时${action}该账号在 Studio 和管理后台的登录权限，不改变本地成员状态和角色。`,
      user.enabled,
    );
    if (!confirmed) return;
    setBusy(true);
    try {
      await request(`${base}/accounts/${encodeURIComponent(user.sub)}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: !user.enabled }),
      });
      feedback.success(`已全局${action}账号`);
      await load();
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "账号状态更新失败");
    } finally {
      setBusy(false);
    }
  }

  const creating = dialog === "create";
  const close = () => { if (!busy) setDialog(null); };
  return (
    <>
      <TablePanel
        {...panel}
        actions={[
          ...(directory?.canManage ? [{ label: "新建账号", primary: true, onClick: () => setDialog("create") }] : []),
          { label: "登记已有账号", primary: !directory?.canManage, onClick: () => setDialog("register") },
          ...(directory?.canManage ? [{
            label: "平台账号目录",
            onClick: () => { setQuery(""); setDialog("directory"); void load(); },
          }] : []),
        ]}
        onRefresh={async () => { await Promise.all([onRefresh(), load()]); }}
      />
      {(creating || dialog === "register") && (
        <Modal
          open
          title={creating ? "新建平台账号" : "登记已有账号"}
          onCancel={close}
          confirmLoading={busy}
          cancelButtonProps={{ disabled: busy }}
          okText={creating ? "创建并登记" : "登记成员"}
          okButtonProps={{ htmlType: "submit", form: "account-maintenance" }}
        >
          <Form id="account-maintenance" layout="vertical" onFinish={save} disabled={busy} autoComplete="off">
            <Alert
              type="info"
              showIcon
              style={{ marginBlock: 16 }}
              title={creating ? "创建后自动登记到当前系统，首次登录必须修改密码。" : "仅登记到当前系统，不会更改平台账号。"}
              description="登记后需另行分配角色。"
            />
            <Form.Item name="username" label="登录名" rules={[{ required: true, whitespace: true, message: "请填写或选择登录名" }]}>
              {!creating && directory?.canManage ? (
                <Select
                  showSearch={{ optionFilterProp: "label" }}
                  placeholder="搜索登录名、姓名或邮箱"
                  options={users.map((user) => ({
                    value: user.username,
                    label: [user.username, user.displayName, user.email, registered.has(user.sub) && "已登记", !user.enabled && "已停用"]
                      .filter(Boolean).join(" · "),
                    disabled: registered.has(user.sub) || !user.enabled,
                  }))}
                />
              ) : <Input placeholder={creating ? "设置平台登录名" : "输入已有账号的登录名"} />}
            </Form.Item>
            {creating && (
              <>
                <Form.Item name="displayName" label="姓名">
                  <Input placeholder="账号显示名称" />
                </Form.Item>
                <Form.Item name="email" label="邮箱" rules={[{ type: "email", message: "请输入有效的邮箱地址" }]}>
                  <Input placeholder="name@example.com" />
                </Form.Item>
                <Form.Item name="password" label="初始密码" rules={[{ required: true, min: 8, message: "初始密码至少 8 位" }]}>
                  <Input.Password autoComplete="new-password" placeholder="至少 8 位" />
                </Form.Item>
              </>
            )}
          </Form>
        </Modal>
      )}
      {dialog === "directory" && directory?.canManage && (
        <Modal open width={840} title="平台账号目录" footer={null} onCancel={close}>
          <Space orientation="vertical" size="middle" style={{ width: "100%", marginTop: 12 }}>
            <Alert type="warning" showIcon title="全局启停同时影响 Studio 和管理后台的登录，不改变本地授权。" />
            <Input allowClear placeholder="搜索登录名、姓名或邮箱" value={query} onChange={(event) => setQuery(event.target.value)} />
            <Table<Account>
              size="small"
              rowKey="sub"
              loading={busy}
              scroll={{ x: 680 }}
              pagination={{ pageSize: 8, hideOnSinglePage: true, showSizeChanger: false }}
              dataSource={users.filter((user) => [user.username, user.displayName, user.email].join(" ").toLowerCase().includes(query.trim().toLowerCase()))}
              columns={[
                { title: "登录名", dataIndex: "username", ellipsis: true, render: (name, user) => (
                  <Typography.Text strong>{name} {user.sub === directory.selfSub && <Tag color="blue">本人</Tag>}</Typography.Text>
                ) },
                { title: "姓名", dataIndex: "displayName", ellipsis: true },
                { title: "邮箱", dataIndex: "email", ellipsis: true, render: (email) => email || "—" },
                { title: "当前系统", width: 92, render: (_, user) => registered.has(user.sub) ? "已登记" : "未登记" },
                { title: "平台状态", width: 98, render: (_, user) => (
                  <Tag color={user.enabled ? "success" : "default"}>{user.enabled ? "已启用" : "已停用"}</Tag>
                ) },
                { title: "操作", width: 92, fixed: "right", render: (_, user) => (
                  <Button type="link" size="small" danger={user.enabled} disabled={busy || user.sub === directory.selfSub} onClick={() => void toggle(user)}>
                    {user.enabled ? "全局停用" : "全局启用"}
                  </Button>
                ) },
              ]}
            />
          </Space>
        </Modal>
      )}
    </>
  );
}
