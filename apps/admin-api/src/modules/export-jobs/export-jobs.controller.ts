import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { BizApi } from "../../apis/biz-api.decorator";
import type { ClientSession } from "../../auth/auth.service";
import { CurrentUser } from "../../auth/public.decorator";
import { sendExportFile } from "../../common/export-file";
import { ListQuery } from "../../common/list-query";
import { SkipEnvelope } from "../../common/skip-envelope";
import { exportJobListFields, ExportJobsService } from "./export-jobs.service";

@ApiTags("导出任务")
@ApiCookieAuth("ai_admin_client_session")
@BizApi("导出任务")
@Controller("exportJobs")
export class ExportJobsController {
  constructor(private readonly exportJobs: ExportJobsService) {}

  @Post("query")
  @HttpCode(200)
  @ApiOperation({
    summary: "我的导出",
    description: "只返回当前登录人提交的导出任务。可按菜单名称、状态、附件名称和提交时间筛选。",
  })
  @ListQuery(exportJobListFields)
  query(@CurrentUser() user: ClientSession, @Body() body: Record<string, unknown>) {
    return this.exportJobs.list(body, user);
  }

  @Post("upload")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 20 * 1024 * 1024 } }))
  @ApiConsumes("multipart/form-data")
  @ApiOperation({
    summary: "上传前端导出文件",
    description: "勾选行和当前页在浏览器生成文件后，上传到这里，写入我的导出。",
  })
  @ApiBody({
    schema: {
      type: "object",
      required: ["file"],
      properties: {
        file: { type: "string", format: "binary" },
        filename: { type: "string" },
        fileType: { type: "string" },
        menuName: { type: "string" },
        resource: { type: "string" },
        scope: { type: "string" },
        rowCount: { type: "string" },
      },
    },
  })
  upload(
    @CurrentUser() user: ClientSession,
    @UploadedFile() file: { originalname?: string; buffer?: Buffer; size?: number } | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.exportJobs.saveUpload(user, file, body ?? {});
  }

  @Get("events")
  @SkipEnvelope()
  @ApiOperation({
    summary: "导出任务推送",
    description: "用 SSE 推送当前登录人的导出任务状态。成功后前端再下载文件。",
  })
  events(@CurrentUser() user: ClientSession, @Req() req: Request, @Res() res: Response) {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    res.write(": connected\n\n");
    const stop = this.exportJobs.subscribe(user, (event) => {
      res.write(`event: export\ndata: ${JSON.stringify(event)}\n\n`);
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

  @Get(":id/file")
  @SkipEnvelope()
  @ApiOperation({ summary: "下载导出文件", description: "只能下载当前登录人已经生成成功的文件。" })
  @ApiParam({ name: "id", description: "导出任务 ID" })
  async file(@CurrentUser() user: ClientSession, @Param("id") id: string, @Res() res: Response) {
    sendExportFile(res, await this.exportJobs.readFile(Number(id), user));
  }

  @Get(":id")
  @ApiOperation({ summary: "导出任务详情", description: "只能查看当前登录人提交的任务。" })
  @ApiParam({ name: "id", description: "导出任务 ID" })
  get(@CurrentUser() user: ClientSession, @Param("id") id: string) {
    return this.exportJobs.get(Number(id), user);
  }
}
