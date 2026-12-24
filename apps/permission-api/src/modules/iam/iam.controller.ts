import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from "@nestjs/swagger";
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
import {
  CheckBatchDto,
  CheckDto,
  CreateGrantDto,
  UpdateSubjectStatusDto,
  UpsertSubjectDto,
} from "./iam.swagger";

const checkPipe = new ZodValidationPipe(CheckSchema);
const checkBatchPipe = new ZodValidationPipe(CheckBatchSchema);
const upsertSubjectPipe = new ZodValidationPipe(UpsertSubjectSchema);
const updateStatusPipe = new ZodValidationPipe(UpdateSubjectStatusSchema);
const createGrantPipe = new ZodValidationPipe(CreateGrantSchema);
const subPipe = new ZodValidationPipe(SubParamSchema);
const grantIdPipe = new ZodValidationPipe(GrantIdSchema);

@ApiTags("设计器权限")
@Controller()
export class IamController {
  constructor(private readonly iam: IamService) {}

  @Post("checks")
  @ApiOperation({ summary: "检查一项权限" })
  @ApiBody({ type: CheckDto })
  check(@Body(checkPipe) body: ReturnType<typeof CheckSchema.parse>) {
    return this.iam.check(body);
  }

  @Post("checks/batch")
  @ApiOperation({ summary: "批量检查权限" })
  @ApiBody({ type: CheckBatchDto })
  async checkBatch(@Body(checkBatchPipe) body: ReturnType<typeof CheckBatchSchema.parse>) {
    const results = [];
    for (const item of body.items) {
      results.push(await this.iam.check({ sub: body.sub, ...item }));
    }
    return results;
  }

  @Get("subjects")
  @ApiOperation({ summary: "成员列表" })
  listSubjects() {
    return this.iam.listSubjects();
  }

  @Put("subjects/:sub")
  @ApiOperation({ summary: "登记或更新成员" })
  @ApiParam({ name: "sub", description: "用户 subject" })
  @ApiBody({ type: UpsertSubjectDto })
  upsertSubject(
    @Param("sub", subPipe) sub: string,
    @Body(upsertSubjectPipe) body: ReturnType<typeof UpsertSubjectSchema.parse>,
  ) {
    return this.iam.upsertSubject(sub, body);
  }

  @Get("subjects/:sub")
  @ApiOperation({ summary: "成员详情" })
  @ApiParam({ name: "sub", description: "用户 subject" })
  getSubject(@Param("sub", subPipe) sub: string) {
    return this.iam.getSubject(sub);
  }

  @Patch("subjects/:sub")
  @ApiOperation({ summary: "更新成员状态" })
  @ApiParam({ name: "sub", description: "用户 subject" })
  @ApiBody({ type: UpdateSubjectStatusDto })
  updateSubjectStatus(
    @Param("sub", subPipe) sub: string,
    @Body(updateStatusPipe) body: ReturnType<typeof UpdateSubjectStatusSchema.parse>,
  ) {
    return this.iam.updateSubjectStatus(sub, body.status);
  }

  @Get("roles")
  @ApiOperation({ summary: "内置角色列表" })
  listRoles() {
    return this.iam.listRoles();
  }

  @Get("permissions")
  @ApiOperation({ summary: "权限点列表" })
  listPermissions() {
    return this.iam.listPermissions();
  }

  @Get("grants")
  @ApiOperation({ summary: "授权列表" })
  @ApiQuery({ name: "sub", required: false, description: "按用户 subject 过滤" })
  listGrants(@Query("sub") sub?: string) {
    const trimmed = sub?.trim();
    return this.iam.listGrants(trimmed ? (subPipe.transform(trimmed) as string) : undefined);
  }

  @Post("grants")
  @ApiOperation({ summary: "新增授权" })
  @ApiBody({ type: CreateGrantDto })
  createGrant(@Body(createGrantPipe) body: ReturnType<typeof CreateGrantSchema.parse>) {
    return this.iam.createGrant(body);
  }

  @Delete("grants/:id")
  @ApiOperation({ summary: "删除授权" })
  @ApiParam({ name: "id", description: "授权 ID" })
  deleteGrant(@Param("id", grantIdPipe) id: string) {
    return this.iam.deleteGrant(id);
  }
}
