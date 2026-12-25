import { Body, Controller, Get, HttpCode, Param, Post, Req, Res } from "@nestjs/common";
import { ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { BizApi } from "../../apis/biz-api.decorator";
import type { ClientSession } from "../../auth/auth.service";
import { CurrentUser } from "../../auth/public.decorator";
import { sendExportFile } from "../../common/export-file";
import { ListQuery } from "../../common/list-query";
import { SkipEnvelope } from "../../common/skip-envelope";
import { importJobListFields, ImportJobsService } from "./import-jobs.service";

@ApiTags("导入任务")
@ApiCookieAuth("ai_admin_client_session")
@BizApi("导入任务")
@Controller("importJobs")
export class ImportJobsController {
  constructor(private readonly importJobs: ImportJobsService) {}

  @Post("query")
  @HttpCode(200)
  @ApiOperation({
    summary: "我的导入",
    description: "只返回当前登录人提交的导入任务。可按菜单名称、状态、文件名称和提交时间筛选。",
  })
  @ListQuery(importJobListFields)
  query(@CurrentUser() user: ClientSession, @Body() body: Record<string, unknown>) {
    return this.importJobs.list(body, user);
  }

  @Get("events")
  @SkipEnvelope()
  @ApiOperation({
    summary: "导入任务推送",
    description: "用 SSE 推送当前登录人的导入任务状态。",
  })
  events(@CurrentUser() user: ClientSession, @Req() req: Request, @Res() res: Response) {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    res.write(": connected\n\n");
    const stop = this.importJobs.subscribe(user, (event) => {
      res.write(`event: import\ndata: ${JSON.stringify(event)}\n\n`);
    });
    const timer = setInterval(() => {
      res.write(": ping\n\n");
    }, 15000);
    const close = () => {
      clearInterval(timer);
      stop();
    };
    req.on("close", close);
  }

  @Get(":id/errorFile")
  @SkipEnvelope()
  @ApiOperation({ summary: "下载导入错误文件", description: "只能下载当前登录人导入失败时生成的错误文件。" })
  @ApiParam({ name: "id", description: "导入任务 ID" })
  async errorFile(@CurrentUser() user: ClientSession, @Param("id") id: string, @Res() res: Response) {
    sendExportFile(res, await this.importJobs.readFile(Number(id), user, "error"));
  }

  @Get(":id/file")
  @SkipEnvelope()
  @ApiOperation({ summary: "下载导入原文件", description: "只能下载当前登录人上传的文件。" })
  @ApiParam({ name: "id", description: "导入任务 ID" })
  async file(@CurrentUser() user: ClientSession, @Param("id") id: string, @Res() res: Response) {
    sendExportFile(res, await this.importJobs.readFile(Number(id), user, "source"));
  }

  @Get(":id")
  @ApiOperation({ summary: "导入任务详情", description: "只能查看当前登录人提交的任务。" })
  @ApiParam({ name: "id", description: "导入任务 ID" })
  get(@CurrentUser() user: ClientSession, @Param("id") id: string) {
    return this.importJobs.get(Number(id), user);
  }
}
