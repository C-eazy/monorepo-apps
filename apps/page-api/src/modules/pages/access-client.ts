import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ApiEnvelope } from "../../common/api-envelope";

export type AccessMenu = {
  id: string;
  parentId: string | null;
  type: "directory" | "page" | "button";
  name: string;
  icon: string;
  sort: number;
  visible: boolean;
  route: string | null;
  pageId: string | null;
  permissionId: string | null;
};

export type AccessTenant = {
  tenantId: string;
  packageId: string;
  packageCode: string;
  packageName: string;
  packageStatus: "active" | "disabled";
};

export type AccessRole = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  builtin: boolean;
  status: "active" | "disabled";
  menuIds: string[];
};

export type MenuWrite = {
  parentId: string | null;
  type: "page";
  name: string;
  icon?: string;
  sort?: number;
  visible?: boolean;
  route: string;
  pageId: string;
  permissionId?: string | null;
};

@Injectable()
export class AccessClient {
  private readonly base: string;

  constructor(config: ConfigService) {
    this.base = (config.get<string>("CLIENT_PERMISSION_API_URL") ?? "http://127.0.0.1:4500").replace(/\/$/, "");
  }

  listMenus() {
    return this.request<AccessMenu[]>("GET", "/menus");
  }

  listTenants() {
    return this.request<AccessTenant[]>("GET", "/tenants");
  }

  listRoles(tenantId: string) {
    return this.request<AccessRole[]>("GET", `/roles?tenantId=${encodeURIComponent(tenantId)}`);
  }

  getPackageMenus(packageId: string) {
    return this.request<{ packageId: string; menuIds: string[] }>("GET", `/packages/${packageId}/menus`);
  }

  setPackageMenus(packageId: string, menuIds: string[]) {
    return this.request<{ packageId: string; menuIds: string[] }>("PUT", `/packages/${packageId}/menus`, { menuIds });
  }

  setRoleMenus(roleId: string, menuIds: string[]) {
    return this.request<{ roleId: string; menuIds: string[] }>("PUT", `/roles/${roleId}/menus`, { menuIds });
  }

  createMenu(input: MenuWrite) {
    return this.request<AccessMenu>("POST", "/menus", input);
  }

  updateMenu(id: string, input: MenuWrite) {
    return this.request<AccessMenu>("PUT", `/menus/${id}`, input);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${this.base}${path}`, {
      method,
      headers: body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => null);
    if (!response) {
      throw new ServiceUnavailableException("业务权限服务没有连上");
    }
    const envelope = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;
    if (envelope?.code === 0) {
      return envelope.data;
    }
    const message = typeof envelope?.msg === "string" ? envelope.msg : "业务权限服务请求失败";
    if (response.status === 404) {
      throw new NotFoundException(message);
    }
    if (response.status === 409) {
      throw new ConflictException(message);
    }
    if (response.status >= 500) {
      throw new ServiceUnavailableException(message);
    }
    throw new BadRequestException(message);
  }
}
