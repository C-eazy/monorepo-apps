import { request } from "./request";

/** admin-api 按会话填入租户和操作人，这里的 current 只是占位。 */
const base = "/api/access";
const currentTenant = "current";

export type RecordStatus = "active" | "disabled";
export type MenuType = "directory" | "page" | "button";

export type Permission = {
  id: string;
  code: string;
  name: string;
  url: string | null;
  service: string;
  description: string;
  createdAt: string;
  updatedAt: string;
};

export type Menu = {
  id: string;
  parentId: string | null;
  type: MenuType;
  name: string;
  icon: string;
  sort: number;
  visible: boolean;
  route: string | null;
  pageId: string | null;
  permissionId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Package = {
  id: string;
  code: string;
  name: string;
  description: string;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
};

export type Role = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  builtin: boolean;
  sort: number;
  description: string;
  status: RecordStatus;
  menuIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type Subject = {
  id: string;
  sub: string;
  displayName: string;
  email: string | null;
  createdAt: string;
  updatedAt: string;
};

export type UserRole = {
  id: string;
  tenantId: string;
  sub: string;
  displayName: string;
  roleId: string;
  roleCode: string;
  roleName: string;
  createdAt: string;
};

export type PageResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type PageQuery = {
  page?: number;
  pageSize?: number;
};

function send<T>(method: string, path: string, body?: unknown) {
  return request<T>(`${base}${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function withQuery(path: string, query?: Record<string, string | number | undefined>) {
  if (!query) {
    return path;
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  }
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

export const accessApi = {
  listPermissions: () => send<Permission[]>("GET", "/permissions"),
  pagePermissions: (query: PageQuery & { name?: string; code?: string; url?: string }) =>
    send<PageResult<Permission>>("GET", withQuery("/permissions", query)),
  createPermission: (input: Pick<Permission, "code" | "name" | "url" | "service" | "description">) =>
    send<Permission>("POST", "/permissions", input),
  updatePermission: (id: string, input: Pick<Permission, "code" | "name" | "url" | "service" | "description">) =>
    send<Permission>("PUT", `/permissions/${id}`, input),
  deletePermission: (id: string) => send<{ id: string }>("DELETE", `/permissions/${id}`),

  listMenus: () => send<Menu[]>("GET", "/menus"),
  createMenu: (input: MenuInput) => send<Menu>("POST", "/menus", input),
  updateMenu: (id: string, input: MenuInput) => send<Menu>("PUT", `/menus/${id}`, input),
  deleteMenu: (id: string) => send<{ id: string }>("DELETE", `/menus/${id}`),

  listPackages: () => send<Package[]>("GET", "/packages"),
  pagePackages: (query: PageQuery & { name?: string; status?: string }) =>
    send<PageResult<Package>>("GET", withQuery("/packages", query)),
  createPackage: (input: PackageInput) => send<Package>("POST", "/packages", input),
  updatePackage: (id: string, input: PackageInput) => send<Package>("PUT", `/packages/${id}`, input),
  deletePackage: (id: string) => send<{ id: string }>("DELETE", `/packages/${id}`),
  getPackageMenus: (id: string) => send<{ packageId: string; menuIds: string[] }>("GET", `/packages/${id}/menus`),
  setPackageMenus: (id: string, menuIds: string[]) =>
    send<{ packageId: string; menuIds: string[] }>("PUT", `/packages/${id}/menus`, { menuIds }),
  getTenantPackage: () => send<{ tenantId: string; packageId: string }>("GET", `/tenants/${currentTenant}/package`),
  bindTenantPackage: (packageId: string) =>
    send<{ tenantId: string; packageId: string }>("PUT", `/tenants/${currentTenant}/package`, { packageId }),

  listRoles: () => send<Role[]>("GET", `/roles?tenantId=${currentTenant}`),
  pageRoles: (query: PageQuery & { name?: string; status?: string }) =>
    send<PageResult<Role>>("GET", withQuery("/roles", { tenantId: currentTenant, ...query })),
  createRole: (input: RoleInput) => send<Role>("POST", "/roles", { ...input, tenantId: currentTenant }),
  updateRole: (id: string, input: RoleInput) => send<Role>("PUT", `/roles/${id}`, input),
  deleteRole: (id: string) => send<{ id: string }>("DELETE", `/roles/${id}`),
  setRoleMenus: (id: string, menuIds: string[]) =>
    send<{ roleId: string; menuIds: string[] }>("PUT", `/roles/${id}/menus`, { menuIds }),

  listSubjects: () => send<Subject[]>("GET", "/subjects"),
  pageSubjects: (query: PageQuery & { sub?: string; displayName?: string }) =>
    send<PageResult<Subject>>("GET", withQuery("/subjects", query)),
  upsertSubject: (sub: string, input: { displayName: string; email: string | null }) =>
    send<Subject>("PUT", `/subjects/${encodeURIComponent(sub)}`, input),
  listUserRoles: () => send<UserRole[]>("GET", `/userRoles?tenantId=${currentTenant}`),
  createUserRole: (sub: string, roleId: string) =>
    send<UserRole>("POST", "/userRoles", { tenantId: currentTenant, sub, roleId }),
  deleteUserRole: (id: string) => send<{ id: string }>("DELETE", `/userRoles/${id}`),
};

export type MenuInput = {
  parentId: string | null;
  type: MenuType;
  name: string;
  icon: string;
  sort: number;
  visible: boolean;
  route: string | null;
  pageId: string | null;
  permissionId: string | null;
};

export type PackageInput = {
  code: string;
  name: string;
  description: string;
  status: RecordStatus;
};

export type RoleInput = {
  code: string;
  name: string;
  sort: number;
  description: string;
  status: RecordStatus;
};
