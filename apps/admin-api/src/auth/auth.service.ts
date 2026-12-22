import { AuthFlow, OidcClient, readOidcConfig, SessionRevocation, type Session } from "@ai-admin/auth-kit";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { resolve } from "node:path";
import { isApiOk, type ApiEnvelope } from "../common/api-envelope";

export type ClientSession = Session & { tenantId: string };

export type AccessMenu = {
  id: string;
  parentId: string | null;
  type: "directory" | "page" | "button";
  name: string;
  icon: string;
  sort: number;
  route: string | null;
  pageId: string | null;
};

type ApiBody<T> = ApiEnvelope<T>;

@Injectable()
export class AuthService {
  readonly flow: AuthFlow;
  private readonly accessApi: string;
  private readonly defaultTenantId: string;

  constructor(config: ConfigService) {
    this.accessApi = (config.get<string>("CLIENT_PERMISSION_API_URL") ?? "http://127.0.0.1:4500").replace(/\/$/, "");
    this.defaultTenantId = config.get<string>("DEFAULT_TENANT_ID") ?? "";
    const ttl = Number(process.env.SESSION_TTL_SECONDS ?? 28800);
    this.flow = new AuthFlow(
      new OidcClient(readOidcConfig(process.env, "ai_admin_client_session")),
      (session) => this.enter(session),
      new SessionRevocation(resolve(process.cwd(), process.env.SESSION_REVOKE_FILE ?? ".session-revocations.json"), ttl),
    );
  }

  /** 调客户端权限服务，返回原始状态码和响应体。 */
  async callAccessApi<T>(method: string, path: string, body?: unknown) {
    const response = await fetch(`${this.accessApi}${path}`, {
      method,
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: (await response.json().catch(() => null)) as ApiBody<T> | null };
  }

  async can(sub: string, tenantId: string, code: string) {
    const { body } = await this.callAccessApi<{ allowed: boolean }>("POST", "/checks", { sub, tenantId, code });
    return isApiOk(body) && body.data.allowed;
  }

  async assertAny(sub: string, tenantId: string, codes: string[], message: string) {
    for (const code of codes) {
      if (await this.can(sub, tenantId, code)) {
        return;
      }
    }
    throw new ForbiddenException(message);
  }

  async currentAccess(sub: string, tenantId: string) {
    const query = new URLSearchParams({ sub, tenantId });
    const { body } = await this.callAccessApi<{ codes: string[]; menus: AccessMenu[] }>("GET", `/users/profile/access?${query}`);
    if (!isApiOk(body)) {
      return { codes: [] as string[], menus: [] as AccessMenu[] };
    }
    return { codes: body.data.codes ?? [], menus: body.data.menus ?? [] };
  }

  async currentMenus(sub: string, tenantId: string) {
    const query = new URLSearchParams({ sub, tenantId });
    const { body } = await this.callAccessApi<AccessMenu[]>("GET", `/users/profile/menus?${query}`);
    return isApiOk(body) && Array.isArray(body.data) ? body.data : [];
  }

  /**
   * 登记成员，并按这个人已分配的角色确定租户。
   * 同时属于多个租户时，优先进入 DEFAULT_TENANT_ID；没有这个配置就取第一个。
   */
  private async enter(session: Session) {
    const { body } = await this.callAccessApi("PUT", `/subjects/${encodeURIComponent(session.sub)}`, {
      displayName: session.name,
      email: session.email,
    });
    if (!isApiOk(body)) {
      throw new Error("客户端权限服务没有连上，暂时不能登录");
    }
    const tenants = await this.callAccessApi<{ tenantIds: string[] }>(
      "GET",
      `/subjects/${encodeURIComponent(session.sub)}/tenants`,
    );
    const tenantIds = isApiOk(tenants.body) ? tenants.body.data.tenantIds : [];
    if (tenantIds.length === 0) {
      throw new Error("你还没有加入任何租户");
    }
    const tenantId = tenantIds.includes(this.defaultTenantId) ? this.defaultTenantId : tenantIds[0];
    return { tenantId };
  }
}
