import { Controller, Get, Res } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { DatabaseService } from "./database/database.service";
import { check, isHealthy } from "./health";

@ApiTags("健康检查")
@Controller()
export class AppController {
  constructor(private readonly database: DatabaseService) {}

  @Get("health/live")
  @ApiOperation({ summary: "存活检查", description: "只确认进程已启动，不检查数据库。" })
  live() {
    return { status: "ok", service: "client-permission-api" };
  }

  @Get("health")
  @ApiOperation({ summary: "健康检查", description: "检查数据库。不健康时返回 503。" })
  @ApiOkResponse({ description: "数据库可用" })
  async health(@Res({ passthrough: true }) res: Response) {
    const checks = {
      database: await check("database", () => this.database.ping()),
    };

    const body = {
      status: isHealthy(checks) ? "ok" : "error",
      service: "client-permission-api",
      checks,
    };

    if (body.status !== "ok") {
      res.status(503);
    }
    return body;
  }
}
