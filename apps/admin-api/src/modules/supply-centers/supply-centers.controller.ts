import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from "@nestjs/common";
import { ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import { BizApi } from "../../apis/biz-api.decorator";
import type { ClientSession } from "../../auth/auth.service";
import { CurrentUser } from "../../auth/public.decorator";
import { BatchWrite } from "../../common/batch-write";
import { ListQuery, UseFieldList } from "../../common/list-query";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  SupplyCenterBatchDeleteSchema,
  SupplyCenterBatchPatchSchema,
  SupplyCenterBatchWriteSchema,
  SupplyCenterIdSchema,
  type SupplyCenterBatchDelete,
  type SupplyCenterBatchPatch,
  type SupplyCenterBatchWrite,
} from "./supply-centers.schemas";
import { SupplyCenterBatchDeleteDto, SupplyCenterBatchPatchDto, SupplyCenterBatchWriteDto } from "./supply-centers.swagger";
import { ExportJobsService } from "../export-jobs/export-jobs.service";
import { supplyCenterListFields, SupplyCentersService } from "./supply-centers.service";

const idPipe = new ZodValidationPipe(SupplyCenterIdSchema);
const batchWritePipe = new ZodValidationPipe(SupplyCenterBatchWriteSchema);
const batchPatchPipe = new ZodValidationPipe(SupplyCenterBatchPatchSchema);
const batchDeletePipe = new ZodValidationPipe(SupplyCenterBatchDeleteSchema);

@ApiTags("供应中心")
@ApiCookieAuth("ai_admin_client_session")
@BizApi("供应中心")
@Controller("supplyCenters")
export class SupplyCentersController {
  constructor(
    private readonly supplyCenters: SupplyCentersService,
    private readonly exportJobs: ExportJobsService,
  ) {}

  @Post("query")
  @HttpCode(200)
  @ApiOperation({
    summary: "供应中心列表",
    description:
      "按当前租户分页查询未删除的供应中心。文本单选模糊匹配，多选精确匹配，日期字段用开始和截止。传入 deleteFlag 可查询已删除数据。传入 useFieldList 时只返回这些字段并去重。",
  })
  @ListQuery(supplyCenterListFields)
  @UseFieldList(supplyCenterListFields)
  query(@CurrentUser() user: ClientSession, @Body() body: Record<string, unknown>) {
    return this.supplyCenters.list(body, user);
  }

  @Post("export")
  @HttpCode(200)
  @ApiOperation({
    summary: "导出供应中心",
    description: "按当前筛选提交异步导出。请求体沿用列表筛选，可指定 columns、fileType、filename、menuName。超过上限时拒绝。完成后通过导出任务下载文件。",
  })
  @ListQuery(supplyCenterListFields)
  export(@CurrentUser() user: ClientSession, @Body() body: Record<string, unknown>) {
    return this.exportJobs.submit("supplyCenters", body, user);
  }

  @Get(":id")
  @ApiOperation({ summary: "供应中心详情" })
  @ApiParam({ name: "id", description: "供应中心 ID" })
  get(@CurrentUser() user: ClientSession, @Param("id", idPipe) id: string) {
    return this.supplyCenters.get(id, user);
  }

  @Post()
  @ApiOperation({
    summary: "新增供应中心",
    description: "按 { list } 批量新增，一条也放在 list 里。一次最多 500 条，整批同一事务。层次路径按上级自动生成。",
  })
  @BatchWrite(SupplyCenterBatchWriteDto)
  create(@CurrentUser() user: ClientSession, @Body(batchWritePipe) body: SupplyCenterBatchWrite) {
    return this.supplyCenters.create(body.list, user);
  }

  @Put()
  @ApiOperation({
    summary: "修改供应中心",
    description: "按 { list } 批量修改，每条必须带 id，其余字段只传要改的。一次最多 500 条，整批同一事务。",
  })
  @BatchWrite(SupplyCenterBatchPatchDto)
  update(@CurrentUser() user: ClientSession, @Body(batchPatchPipe) body: SupplyCenterBatchPatch) {
    return this.supplyCenters.update(body.list, user);
  }

  @Delete()
  @ApiOperation({
    summary: "删除供应中心",
    description: "按 { list } 批量删除，list 里是供应中心 ID。删除只打删除标识。存在未删除的下级时拒绝。",
  })
  @BatchWrite(SupplyCenterBatchDeleteDto)
  remove(@CurrentUser() user: ClientSession, @Body(batchDeletePipe) body: SupplyCenterBatchDelete) {
    return this.supplyCenters.remove(body.list, user);
  }
}
