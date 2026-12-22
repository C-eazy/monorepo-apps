import { Controller, Get, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Response } from "express";
import { Public } from "./auth/public.decorator";
import { DatabaseService } from "./database/database.service";
import { check, checkHttp, isHealthy } from "./health";

@Controller()
export class AppController {
  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get("health/live")
  live() {
    return { status: "ok", service: "page-api" };
  }

  @Public()
  @Get("health")
  async health(@Res({ passthrough: true }) res: Response) {
    const permissionApi = (this.config.get<string>("PERMISSION_API_URL") ?? "http://127.0.0.1:4400").replace(/\/$/, "");
    const issuer = (
      this.config.get<string>("OIDC_INTERNAL_ISSUER")?.trim() ||
      this.config.get<string>("OIDC_ISSUER") ||
      "http://127.0.0.1:8080/realms/ai-admin"
    ).replace(/\/$/, "");

    const checks = {
      database: await check("database", () => this.database.ping()),
      permissionApi: await check("permissionApi", () => checkHttp(`${permissionApi}/health`)),
      keycloak: await check("keycloak", () => checkHttp(`${issuer}/.well-known/openid-configuration`)),
    };

    const body = {
      status: isHealthy(checks) ? "ok" : "error",
      service: "page-api",
      checks,
    };

    if (body.status !== "ok") {
      res.status(503);
    }
    return body;
  }
}
