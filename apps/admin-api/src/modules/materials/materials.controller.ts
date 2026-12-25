import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import { BatchWrite } from "../../common/batch-write";
import { ListQuery, UseFieldList } from "../../common/list-query";
import type { ClientSession } from "../../auth/auth.service";
import { CurrentUser } from "../../auth/public.decorator";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  DuplicateMaterialSchema,
  MaterialBatchDeleteSchema,
  MaterialBatchPatchSchema,
  MaterialBatchWriteSchema,
  MaterialIdSchema,
  type DuplicateMaterial,
  type MaterialBatchDelete,
  type MaterialBatchPatch,
  type MaterialBatchWrite,
} from "./materials.schemas";
import { DuplicateMaterialDto, MaterialBatchDeleteDto, MaterialBatchPatchDto, MaterialBatchWriteDto } from "./materials.swagger";
import { BizApi } from "../../apis/biz-api.decorator";
import { ExportJobsService } from "../export-jobs/export-jobs.service";
import { ImportJobsService } from "../import-jobs/import-jobs.service";
import { importBodySchema, type ImportUpload } from "../import-jobs/import-upload";
import { materialListFields, MaterialsService } from "./materials.service";

const idPipe = new ZodValidationPipe(MaterialIdSchema);
const batchWritePipe = new ZodValidationPipe(MaterialBatchWriteSchema);
const batchPatchPipe = new ZodValidationPipe(MaterialBatchPatchSchema);
const batchDeletePipe = new ZodValidationPipe(MaterialBatchDeleteSchema);
const duplicatePipe = new ZodValidationPipe(DuplicateMaterialSchema);

@ApiTags("物料")
@ApiCookieAuth("ai_admin_client_session")
@BizApi("物料")
@Controller("materials")
export class MaterialsController {
  constructor(
    private readonly materials: MaterialsService,
    private readonly exportJobs: ExportJobsService,
    private readonly importJobs: ImportJobsService,
  ) {}

  @Post("query")
  @HttpCode(200)
  @ApiOperation({
    summary: "物料列表",
    description:
      "按当前租户分页查询。文本单选模糊匹配，多选精确匹配，时间字段用开始和截止。传入 useFieldList 时只返回这些字段并去重，给搜索栏下拉当数据源。",
  })
  @ListQuery(materialListFields)
  @UseFieldList(materialListFields)
  query(@CurrentUser() user: ClientSession, @Body() body: Record<string, unknown>) {
    return this.materials.list(body, user);
  }

  @Post("export")
  @HttpCode(200)
  @ApiOperation({
    summary: "导出物料",
    description: "按当前筛选提交异步导出。请求体沿用列表筛选，可指定 columns、fileType、filename、menuName。超过上限时拒绝。完成后通过导出任务下载文件。",
  })
  @ListQuery(materialListFields)
  export(@CurrentUser() user: ClientSession, @Body() body: Record<string, unknown>) {
    return this.exportJobs.submit("materials", body, user);
  }

  @Post("import")
  @HttpCode(200)
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 20 * 1024 * 1024 } }))
  @ApiConsumes("multipart/form-data")
  @ApiOperation({
    summary: "导入物料",
    description:
      "用 multipart/form-data 上传 xlsx 或 csv。file 是文件，columns 是表格列的 JSON，menuName 是页面名称。接口只提交异步任务。后台整批校验，有一行失败就全部不写；全部通过后按物料编码加计划单元新增或更新。结果通过导入任务推送。",
  })
  @ApiBody({ schema: importBodySchema })
  import(
    @CurrentUser() user: ClientSession,
    @UploadedFile() file: ImportUpload | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.importJobs.submit("materials", file, body ?? {}, user);
  }

  @Get("overview")
  @ApiOperation({ summary: "物料汇总", description: "返回当前租户的物料总数、按类型统计，以及再订货但未填采购员的数量。" })
  overview(@CurrentUser() user: ClientSession) {
    return this.materials.overview(user);
  }

  @Get(":id")
  @ApiOperation({ summary: "物料详情" })
  @ApiParam({ name: "id", description: "物料编号" })
  get(@CurrentUser() user: ClientSession, @Param("id", idPipe) id: string) {
    return this.materials.get(id, user);
  }

  @Post()
  @ApiOperation({
    summary: "新增物料",
    description: "按 { list } 批量新增，一条也放在 list 里。一次最多 500 条，整批同一事务。",
  })
  @BatchWrite(MaterialBatchWriteDto)
  create(@CurrentUser() user: ClientSession, @Body(batchWritePipe) body: MaterialBatchWrite) {
    return this.materials.create(body.list, user);
  }

  @Post(":id/duplicate")
  @ApiOperation({ summary: "复制物料" })
  @ApiParam({ name: "id", description: "源物料编号" })
  @ApiBody({ type: DuplicateMaterialDto })
  duplicate(
    @CurrentUser() user: ClientSession,
    @Param("id", idPipe) id: string,
    @Body(duplicatePipe) body: DuplicateMaterial,
  ) {
    return this.materials.duplicate(id, body, user);
  }

  @Put()
  @ApiOperation({
    summary: "修改物料",
    description: "按 { list } 批量修改，每条必须带 id，其余字段只传要改的。一次最多 500 条，整批同一事务。",
  })
  @BatchWrite(MaterialBatchPatchDto)
  update(@CurrentUser() user: ClientSession, @Body(batchPatchPipe) body: MaterialBatchPatch) {
    return this.materials.update(body.list, user);
  }

  @Delete()
  @ApiOperation({
    summary: "删除物料",
    description: "按 { list } 批量删除，list 里是物料编号。一次最多 500 条，整批同一事务。",
  })
  @BatchWrite(MaterialBatchDeleteDto)
  remove(@CurrentUser() user: ClientSession, @Body(batchDeletePipe) body: MaterialBatchDelete) {
    return this.materials.remove(body.list, user);
  }
}
