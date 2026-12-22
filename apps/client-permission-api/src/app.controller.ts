import { Controller, Get, Res } from "@nestjs/common";
import type { Response } from "express";
import { DatabaseService } from "./database/database.service";
import { check, isHealthy } from "./health";

@Controller()
export class AppController {
  constructor(private readonly database: DatabaseService) {}

  @Get("health/live")
  live() {
    return { status: "ok", service: "client-permission-api" };
  }

  @Get("health")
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
