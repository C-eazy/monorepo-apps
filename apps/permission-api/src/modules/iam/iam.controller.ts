import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { IamService } from "./iam.service";
import {
  CheckBatchSchema,
  CheckSchema,
  CreateGrantSchema,
  GrantIdSchema,
  SubParamSchema,
  UpdateSubjectStatusSchema,
  UpsertSubjectSchema,
} from "./iam.schemas";

const checkPipe = new ZodValidationPipe(CheckSchema);
const checkBatchPipe = new ZodValidationPipe(CheckBatchSchema);
const upsertSubjectPipe = new ZodValidationPipe(UpsertSubjectSchema);
const updateStatusPipe = new ZodValidationPipe(UpdateSubjectStatusSchema);
const createGrantPipe = new ZodValidationPipe(CreateGrantSchema);
const subPipe = new ZodValidationPipe(SubParamSchema);
const grantIdPipe = new ZodValidationPipe(GrantIdSchema);

@Controller()
export class IamController {
  constructor(private readonly iam: IamService) {}

  @Post("checks")
  check(@Body(checkPipe) body: ReturnType<typeof CheckSchema.parse>) {
    return this.iam.check(body);
  }

  @Post("checks/batch")
  async checkBatch(@Body(checkBatchPipe) body: ReturnType<typeof CheckBatchSchema.parse>) {
    const results = [];
    for (const item of body.items) {
      results.push(await this.iam.check({ sub: body.sub, ...item }));
    }
    return results;
  }

  @Get("subjects")
  listSubjects() {
    return this.iam.listSubjects();
  }

  @Put("subjects/:sub")
  upsertSubject(
    @Param("sub", subPipe) sub: string,
    @Body(upsertSubjectPipe) body: ReturnType<typeof UpsertSubjectSchema.parse>,
  ) {
    return this.iam.upsertSubject(sub, body);
  }

  @Get("subjects/:sub")
  getSubject(@Param("sub", subPipe) sub: string) {
    return this.iam.getSubject(sub);
  }

  @Patch("subjects/:sub")
  updateSubjectStatus(
    @Param("sub", subPipe) sub: string,
    @Body(updateStatusPipe) body: ReturnType<typeof UpdateSubjectStatusSchema.parse>,
  ) {
    return this.iam.updateSubjectStatus(sub, body.status);
  }

  @Get("roles")
  listRoles() {
    return this.iam.listRoles();
  }

  @Get("permissions")
  listPermissions() {
    return this.iam.listPermissions();
  }

  @Get("grants")
  listGrants(@Query("sub") sub?: string) {
    const trimmed = sub?.trim();
    return this.iam.listGrants(trimmed ? (subPipe.transform(trimmed) as string) : undefined);
  }

  @Post("grants")
  createGrant(@Body(createGrantPipe) body: ReturnType<typeof CreateGrantSchema.parse>) {
    return this.iam.createGrant(body);
  }

  @Delete("grants/:id")
  deleteGrant(@Param("id", grantIdPipe) id: string) {
    return this.iam.deleteGrant(id);
  }
}
