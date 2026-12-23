export const builtinPermissions = [
  { key: "page.read", name: "查看页面", resourceType: "page", description: "查看页面草稿和已发布内容" },
  { key: "page.write", name: "编辑页面", resourceType: "page", description: "保存页面草稿" },
  { key: "page.publish", name: "发布页面", resourceType: "page", description: "发布页面、回滚到已发布版本" },
  { key: "page.delete", name: "删除页面", resourceType: "page", description: "删除页面" },
  { key: "template.read", name: "查看模板", resourceType: "template", description: "查看页面模板" },
  { key: "template.write", name: "编辑模板", resourceType: "template", description: "保存和发布页面模板" },
  { key: "agent.generate", name: "生成页面", resourceType: "agent", description: "调用 agent 生成页面 schema" },
  { key: "iam.read", name: "查看授权", resourceType: "iam", description: "查看用户、角色和授权" },
  { key: "iam.grant", name: "管理授权", resourceType: "iam", description: "授予或收回角色" },
] as const;

export const builtinRoles = [
  {
    key: "viewer",
    name: "查看者",
    description: "可以查看页面和模板",
    permissions: ["page.read", "template.read"],
  },
  {
    key: "editor",
    name: "编辑者",
    description: "可以编辑页面，并调用生成",
    permissions: ["page.read", "template.read", "page.write", "agent.generate"],
  },
  {
    key: "publisher",
    name: "发布者",
    description: "可以发布页面和模板",
    permissions: ["page.read", "template.read", "page.write", "agent.generate", "page.publish", "template.write"],
  },
  {
    key: "admin",
    name: "管理员",
    description: "可以删除页面，并管理授权",
    permissions: [
      "page.read",
      "template.read",
      "page.write",
      "agent.generate",
      "page.publish",
      "template.write",
      "page.delete",
      "iam.read",
      "iam.grant",
    ],
  },
] as const;
