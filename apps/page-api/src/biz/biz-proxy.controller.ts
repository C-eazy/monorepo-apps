import type { Session } from "@ai-admin/auth-kit";
import { Readable } from "node:stream";
import { All, Body, Controller, Get, Req, Res, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiBody, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { AuthService } from "../auth/auth.service";
import { CurrentUser, Public } from "../auth/public.decorator";
import { apiEnvelope, isApiOk, type ApiEnvelope } from "../common/api-envelope";

type CatalogItem = { path: string };

const localPrefixes = new Set(["auth", "users", "pages", "iam", "health", "apis", "runtime", "docs", "docs-json", "docs-yaml"]);

@ApiTags("业务接口代理")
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
  @ApiCookieAuth("ai_admin_studio_session")
  @ApiOperation({ summary: "业务接口目录", description: "需要 page.read。从 admin-api 读取可供 Studio 选择的业务接口。" })
  async list(@CurrentUser() user: Session) {
    await this.auth.assert(user.sub, "page.read", "没有查看页面的权限");
    return this.readCatalog();
  }

  /** 目录里的业务路径转到 admin-api。没有对应路由的请求仍返回 404。 */
  @Public()
  @All("{*path}")
  @ApiCookieAuth("ai_admin_studio_session")
  @ApiOperation({
    summary: "转发业务接口到 admin-api",
    description: "目录里的业务路径转到 admin-api。GET、POST /query、POST /export 和 POST /exportJobs/upload 需要 page.read，其他写操作需要 page.write。没有对应路由的请求返回 404。导出任务的 SSE、附件上传和文件下载按原样转发。",
  })
  @ApiParam({ name: "path", description: "业务路径，例如 materials 或 materials/1" })
  @ApiBody({ required: false, schema: { type: "object", additionalProperties: true } })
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
    const write = req.method !== "GET" && req.method !== "HEAD" && !/\/(query|export|upload)\/?$/.test(req.path);
    if (!(await this.auth.can(session.sub, write ? "page.write" : "page.read"))) {
      res.status(403).json(apiEnvelope(req, res, 403, write ? "没有维护页面的权限" : "没有查看页面的权限", null));
      return;
    }
    const incomingType = String(req.headers["content-type"] ?? "");
    const multipart = req.method !== "GET" && req.method !== "HEAD" && incomingType.includes("multipart/form-data");
    const payload = req.method === "GET" || req.method === "HEAD" || multipart ? undefined : body;
    const rawBody = multipart ? await readRawBody(req) : undefined;
    const response = await fetch(`${this.adminApi}${req.originalUrl}`, {
      method: req.method,
      headers: {
        "x-studio-proxy": this.proxyToken,
        "x-studio-sub": session.sub,
        ...(multipart ? { "content-type": incomingType } : payload === undefined ? {} : { "content-type": "application/json" }),
      },
      body: rawBody ?? (payload === undefined ? undefined : JSON.stringify(payload)),
    });
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("text/event-stream")) {
      res.status(response.status);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();
      if (!response.body) {
        res.end();
        return;
      }
      const stream = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
      const stop = () => {
        if (!stream.destroyed) {
          stream.destroy();
        }
      };
      res.on("close", stop);
      stream.on("error", stop);
      stream.pipe(res);
      return;
    }
    if (!contentType.includes("application/json")) {
      res.status(response.status);
      const disposition = response.headers.get("content-disposition");
      if (contentType) {
        res.setHeader("Content-Type", contentType);
      }
      if (disposition) {
        res.setHeader("Content-Disposition", disposition);
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      res.send(buffer);
      return;
    }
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

async function readRawBody(req: Request) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
