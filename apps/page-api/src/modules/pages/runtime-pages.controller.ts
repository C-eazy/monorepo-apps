import { Controller, Get, Param, ParseUUIDPipe } from "@nestjs/common";
import { ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import { Public } from "../../auth/public.decorator";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { PagesService } from "./pages.service";
import { z } from "zod";

const PageKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, "页面标识只能包含字母、数字、下划线和中划线");

const keyPipe = new ZodValidationPipe(PageKeySchema);

/** 管理端运行时只读已发布页面。设计器的草稿读写仍走 /pages，并校验 Studio 会话。 */
@ApiTags("运行时页面")
@Controller("runtime/pages")
export class RuntimePagesController {
  constructor(private readonly pages: PagesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "已发布页面列表", description: "管理端运行时只读已发布页面。" })
  listPublished() {
    return this.pages.listPublished();
  }

  @Public()
  @Get("byKey/:key")
  @ApiOperation({ summary: "按标识读取已发布页面" })
  @ApiParam({ name: "key", description: "页面标识" })
  async getPublishedByKey(@Param("key", keyPipe) key: string) {
    const page = await this.pages.getByKey(key);
    return this.pages.getPublished(page.id);
  }

  @Public()
  @Get(":id/published")
  @ApiOperation({ summary: "按 ID 读取已发布页面" })
  @ApiParam({ name: "id", description: "页面 ID" })
  getPublished(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.getPublished(id);
  }
}
