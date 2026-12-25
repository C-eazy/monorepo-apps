import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import { BizApi } from "../../apis/biz-api.decorator";
import type { ClientSession } from "../../auth/auth.service";
import { CurrentUser } from "../../auth/public.decorator";
import { BatchWrite } from "../../common/batch-write";
import { ListQuery, UseFieldList } from "../../common/list-query";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  SupplyUnitBatchDeleteSchema,
  SupplyUnitBatchPatchSchema,
  SupplyUnitBatchWriteSchema,
  SupplyUnitIdSchema,
  type SupplyUnitBatchDelete,
  type SupplyUnitBatchPatch,
  type SupplyUnitBatchWrite,
} from "./supply-units.schemas";
import { SupplyUnitBatchDeleteDto, SupplyUnitBatchPatchDto, SupplyUnitBatchWriteDto } from "./supply-units.swagger";
import { ExportJobsService } from "../export-jobs/export-jobs.service";
import { ImportJobsService } from "../import-jobs/import-jobs.service";
import { importBodySchema, type ImportUpload } from "../import-jobs/import-upload";
import { supplyUnitListFields, SupplyUnitsService } from "./supply-units.service";

const idPipe = new ZodValidationPipe(SupplyUnitIdSchema);
const batchWritePipe = new ZodValidationPipe(SupplyUnitBatchWriteSchema);
const batchPatchPipe = new ZodValidationPipe(SupplyUnitBatchPatchSchema);
const batchDeletePipe = new ZodValidationPipe(SupplyUnitBatchDeleteSchema);

@ApiTags("计划工厂")
@ApiCookieAuth("ai_admin_client_session")
@BizApi("计划工厂")
@Controller("supplyUnits")
export class SupplyUnitsController {
  constructor(
    private readonly supplyUnits: SupplyUnitsService,
    private readonly exportJobs: ExportJobsService,
    private readonly importJobs: ImportJobsService,
  ) {}

  @Post("query")
  @HttpCode(200)
  @ApiOperation({
    summary: "计划工厂列表",
    description:
      "按当前租户分页查询未删除的计划工厂。文本单选模糊匹配，多选精确匹配，日期字段用开始和截止。传入 deleteFlag 可查询已删除数据。传入 useFieldList 时只返回这些字段并去重。",
  })
  @ListQuery(supplyUnitListFields)
  @UseFieldList(supplyUnitListFields)
  query(@CurrentUser() user: ClientSession, @Body() body: Record<string, unknown>) {
    return this.supplyUnits.list(body, user);
  }

  @Post("export")
  @HttpCode(200)
  @ApiOperation({
    summary: "导出计划工厂",
    description: "按当前筛选提交异步导出。请求体沿用列表筛选，可指定 columns、fileType、filename、menuName。超过上限时拒绝。完成后通过导出任务下载文件。",
  })
  @ListQuery(supplyUnitListFields)
  export(@CurrentUser() user: ClientSession, @Body() body: Record<string, unknown>) {
    return this.exportJobs.submit("supplyUnits", body, user);
  }

  @Post("import")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 20 * 1024 * 1024 } }))
  @ApiConsumes("multipart/form-data")
  @ApiOperation({
    summary: "导入计划工厂",
    description:
      "用 multipart/form-data 上传 xlsx 或 csv。file 是文件，columns 是表格列的 JSON，menuName 是页面名称。接口只提交异步任务。后台整批校验，有一行失败就全部不写；全部通过后按编号新增或更新。结果通过导入任务推送。",
  })
  @ApiBody({ schema: importBodySchema })
  import(
    @CurrentUser() user: ClientSession,
    @UploadedFile() file: ImportUpload | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.importJobs.submit("supplyUnits", file, body ?? {}, user);
  }

  @Get(":id")
  @ApiOperation({ summary: "计划工厂详情" })
  @ApiParam({ name: "id", description: "计划工厂 ID" })
  get(@CurrentUser() user: ClientSession, @Param("id", idPipe) id: string) {
    return this.supplyUnits.get(id, user);
  }

  @Post()
  @ApiOperation({
    summary: "新增计划工厂",
    description: "按 { list } 批量新增，一条也放在 list 里。一次最多 500 条，整批同一事务。同一租户最多一个主数据单元。",
  })
  @BatchWrite(SupplyUnitBatchWriteDto)
  create(@CurrentUser() user: ClientSession, @Body(batchWritePipe) body: SupplyUnitBatchWrite) {
    return this.supplyUnits.create(body.list, user);
  }

  @Put()
  @ApiOperation({
    summary: "修改计划工厂",
    description: "按 { list } 批量修改，每条必须带 id，其余字段只传要改的。一次最多 500 条，整批同一事务。",
  })
  @BatchWrite(SupplyUnitBatchPatchDto)
  update(@CurrentUser() user: ClientSession, @Body(batchPatchPipe) body: SupplyUnitBatchPatch) {
    return this.supplyUnits.update(body.list, user);
  }

  @Delete()
  @ApiOperation({
    summary: "删除计划工厂",
    description: "按 { list } 批量删除，list 里是计划工厂 ID。删除只打删除标识。仍被物料或其他计划工厂引用时拒绝。",
  })
  @BatchWrite(SupplyUnitBatchDeleteDto)
  remove(@CurrentUser() user: ClientSession, @Body(batchDeletePipe) body: SupplyUnitBatchDelete) {
    return this.supplyUnits.remove(body.list, user);
  }
}
