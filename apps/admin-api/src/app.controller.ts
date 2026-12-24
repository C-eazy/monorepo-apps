import { Controller, Get, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { Public } from "./auth/public.decorator";
import { DatabaseService } from "./database/database.service";
import { check, checkHttp, isHealthy } from "./health";

@ApiTags("健康检查")
@Controller()
export class AppController {
  constructor(
    private readonly config: ConfigService,
    private readonly database: DatabaseService,
  ) {}

  @Public()
  @Get("health/live")
  @ApiOperation({ summary: "存活检查", description: "只确认进程已启动，不检查数据库和下游。" })
  live() {
    return { status: "ok", service: "admin-api" };
  }

  @Public()
  @Get("health")
  @ApiOperation({ summary: "健康检查", description: "检查数据库、client-permission-api 和 Keycloak。不健康时返回 503。" })
  @ApiOkResponse({ description: "依赖都可用" })
  async health(@Res({ passthrough: true }) res: Response) {
    const accessApi = (this.config.get<string>("CLIENT_PERMISSION_API_URL") ?? "http://127.0.0.1:4500").replace(/\/$/, "");
    const issuer = (
      this.config.get<string>("OIDC_INTERNAL_ISSUER")?.trim() ||
      this.config.get<string>("OIDC_ISSUER") ||
      "http://127.0.0.1:8080/realms/ai-admin"
    ).replace(/\/$/, "");

    const checks = {
      database: await check("database", () => this.database.ping()),
      clientPermissionApi: await check("clientPermissionApi", () => checkHttp(`${accessApi}/health`)),
      keycloak: await check("keycloak", () => checkHttp(`${issuer}/.well-known/openid-configuration`)),
    };

    const body = {
      status: isHealthy(checks) ? "ok" : "error",
      service: "admin-api",
      checks,
    };

    if (body.status !== "ok") {
      res.status(503);
    }
    return body;
  }
}
