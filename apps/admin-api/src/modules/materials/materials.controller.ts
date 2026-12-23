import { Body, Controller, Delete, Get, Param, Post, Put, Query } from "@nestjs/common";
import type { ClientSession } from "../../auth/auth.service";
import { CurrentUser } from "../../auth/public.decorator";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  DuplicateMaterialSchema,
  MaterialIdSchema,
  MaterialPatchSchema,
  MaterialWriteSchema,
  type DuplicateMaterial,
  type MaterialPatch,
  type MaterialWrite,
} from "./materials.schemas";
import { BizApi } from "../../apis/biz-api.decorator";
import { MaterialsService } from "./materials.service";

const idPipe = new ZodValidationPipe(MaterialIdSchema);
const writePipe = new ZodValidationPipe(MaterialWriteSchema);
const patchPipe = new ZodValidationPipe(MaterialPatchSchema);
const duplicatePipe = new ZodValidationPipe(DuplicateMaterialSchema);

@BizApi("物料")
@Controller("materials")
export class MaterialsController {
  constructor(private readonly materials: MaterialsService) {}

  @Get()
  list(@CurrentUser() user: ClientSession, @Query() query: Record<string, unknown>) {
    return this.materials.list(query, user);
  }

  @Get("overview")
  overview(@CurrentUser() user: ClientSession) {
    return this.materials.overview(user);
  }

  @Get(":id")
  get(@CurrentUser() user: ClientSession, @Param("id", idPipe) id: string) {
    return this.materials.get(id, user);
  }

  @Post()
  create(@CurrentUser() user: ClientSession, @Body(writePipe) body: MaterialWrite) {
    return this.materials.create(body, user);
  }

  @Post(":id/duplicate")
  duplicate(
    @CurrentUser() user: ClientSession,
    @Param("id", idPipe) id: string,
    @Body(duplicatePipe) body: DuplicateMaterial,
  ) {
    return this.materials.duplicate(id, body, user);
  }

  @Put(":id")
  update(
    @CurrentUser() user: ClientSession,
    @Param("id", idPipe) id: string,
    @Body(patchPipe) body: MaterialPatch,
  ) {
    return this.materials.update(id, body, user);
  }

  @Delete(":id")
  remove(@CurrentUser() user: ClientSession, @Param("id", idPipe) id: string) {
    return this.materials.remove(id, user);
  }
}
