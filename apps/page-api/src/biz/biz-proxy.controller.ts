import type { Session } from "@ai-admin/auth-kit";
import { All, Body, Controller, Get, Req, Res, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import { AuthService } from "../auth/auth.service";
import { CurrentUser, Public } from "../auth/public.decorator";
import { apiEnvelope, isApiOk, type ApiEnvelope } from "../common/api-envelope";

type CatalogItem = { path: string };

const localPrefixes = new Set(["auth", "users", "pages", "iam", "health", "apis", "runtime"]);

@Controller()
export class BizProxyController {
  private readonly adminApi: string;
  private readonly proxyToken: string;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService,
  ) {
    this.adminApi = (config.get<string>("ADMIN_API_URL") ?? "http://127.0.0.1:4600").replace(/\/$/, "");
    this.proxyToken = config.get<string>("STUDIO_PROXY_TOKEN")?.trim() || "local-dev-studio-proxy";
  }

  @Get("apis")
  async list(@CurrentUser() user: Session) {
    await this.auth.assert(user.sub, "page.read", "没有查看页面的权限");
    return this.readCatalog();
  }

  /** 目录里的业务路径转到 admin-api。没有对应路由的请求仍返回 404。 */
  @Public()
  @All("{*path}")
  async forward(@Req() req: Request, @Res() res: Response, @Body() body: unknown) {
    const first = req.path.split("/").filter(Boolean)[0];
    if (!first || localPrefixes.has(first)) {
      res.status(404).json(apiEnvelope(req, res, 404, `Cannot ${req.method} ${req.path}`, null));
      return;
    }
    const catalog = await this.readCatalog();
    const prefixes = new Set(catalog.map((item) => item.path.split("/").filter(Boolean)[0]).filter(Boolean));
    if (!prefixes.has(first)) {
      res.status(404).json(apiEnvelope(req, res, 404, `Cannot ${req.method} ${req.path}`, null));
      return;
    }
    const session = this.auth.flow.session(req);
    if (!session) {
      res.status(401).json(apiEnvelope(req, res, 401, "未登录", null));
      return;
    }
    const write = req.method !== "GET" && req.method !== "HEAD";
    if (!(await this.auth.can(session.sub, write ? "page.write" : "page.read"))) {
      res.status(403).json(apiEnvelope(req, res, 403, write ? "没有维护页面的权限" : "没有查看页面的权限", null));
      return;
    }
    const payload = req.method === "GET" || req.method === "HEAD" || req.method === "DELETE" ? undefined : body;
    const response = await fetch(`${this.adminApi}${req.originalUrl}`, {
      method: req.method,
      headers: {
        "x-studio-proxy": this.proxyToken,
        "x-studio-sub": session.sub,
        ...(payload === undefined ? {} : { "content-type": "application/json" }),
      },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
    const result = await response.json().catch(() => null);
    res.status(response.status).json(result);
  }

  private async readCatalog() {
    const response = await fetch(`${this.adminApi}/apis`).catch(() => null);
    const body = (await response?.json().catch(() => null)) as ApiEnvelope<CatalogItem[]> | null;
    if (!isApiOk(body) || !Array.isArray(body.data)) {
      throw new ServiceUnavailableException("业务接口目录没有取到");
    }
    return body.data;
  }
}
