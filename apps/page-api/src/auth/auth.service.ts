import { AuthFlow, OidcClient, readOidcConfig, SessionRevocation, type Session } from "@ai-admin/auth-kit";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { resolve } from "node:path";

type ApiBody<T> = { success: true; data: T } | { success: false; message?: string };

@Injectable()
export class AuthService {
  readonly flow: AuthFlow;
  private readonly permissionApi: string;

  constructor(config: ConfigService) {
    this.permissionApi = (config.get<string>("PERMISSION_API_URL") ?? "http://127.0.0.1:4400").replace(/\/$/, "");
    const ttl = Number(process.env.SESSION_TTL_SECONDS ?? 28800);
    this.flow = new AuthFlow(
      new OidcClient(readOidcConfig(process.env, "ai_admin_studio_session")),
      (session) => this.registerSubject(session),
      new SessionRevocation(resolve(process.cwd(), process.env.SESSION_REVOKE_FILE ?? ".session-revocations.json"), ttl),
    );
  }

  /** 调编辑器权限服务，返回原始状态码和响应体。 */
  async callPermissionApi<T>(method: string, path: string, body?: unknown) {
    const response = await fetch(`${this.permissionApi}${path}`, {
      method,
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: (await response.json().catch(() => null)) as ApiBody<T> | null };
  }

  async can(sub: string, action: string, resource?: { resourceType: "page" | "template"; resourceId: string }) {
    const { body } = await this.callPermissionApi<{ allowed: boolean }>("POST", "/checks", {
      sub,
      action,
      ...(resource ? { resourceType: resource.resourceType, resourceId: resource.resourceId } : {}),
    });
    return body?.success === true && body.data.allowed;
  }

  /** 没有权限时直接拒绝。带上资源 ID 时，只认这个页面或模板上的授权。 */
  async assert(sub: string, action: string, message: string, resource?: { resourceType: "page" | "template"; resourceId: string }) {
    if (!(await this.can(sub, action, resource))) {
      throw new ForbiddenException(message);
    }
  }

  /**
   * 列表只留下当前用户能看的项。
   * 先按“全部页面/模板”检查一次，通过就不用逐条问。
   */
  async readableIds(sub: string, action: string, resourceType: "page" | "template", ids: string[]) {
    if (ids.length === 0 || (await this.can(sub, action))) {
      return new Set(ids);
    }
    const { body } = await this.callPermissionApi<{ allowed: boolean }[]>("POST", "/checks/batch", {
      sub,
      items: ids.map((resourceId) => ({ action, resourceType, resourceId })),
    });
    if (body?.success !== true) {
      return new Set<string>();
    }
    return new Set(ids.filter((_, index) => body.data[index]?.allowed));
  }

  /** 第一次登录时登记成员，之后每次登录刷新姓名和邮箱。停用的人不能进 Studio。 */
  private async registerSubject(session: Session) {
    const { body } = await this.callPermissionApi<{ status: string }>(
      "PUT",
      `/subjects/${encodeURIComponent(session.sub)}`,
      { displayName: session.name, email: session.email },
    );
    if (!body?.success) {
      throw new Error("编辑器权限服务没有连上，暂时不能登录");
    }
    if (body.data.status !== "active") {
      throw new ForbiddenException("你的编辑器账号已停用");
    }
  }
}
