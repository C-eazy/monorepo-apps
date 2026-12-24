import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { AccessService } from "./access.service";
import { AccessQuerySchema } from "./access.schemas";

@ApiTags("当前用户")
@Controller("users")
export class UsersController {
  constructor(private readonly access: AccessService) {}

  @Get("profile/access")
  @ApiOperation({ summary: "当前用户权限", description: "返回指定用户在指定租户下的权限点和菜单。" })
  @ApiQuery({ name: "sub", required: true, description: "用户 subject" })
  @ApiQuery({ name: "tenantId", required: true, description: "租户 ID" })
  currentAccess(@Query("sub") sub?: string, @Query("tenantId") tenantId?: string) {
    const parsed = new ZodValidationPipe(AccessQuerySchema).transform({ sub, tenantId });
    return this.access.currentAccess(parsed as ReturnType<typeof AccessQuerySchema.parse>);
  }

  @Get("profile/menus")
  @ApiOperation({ summary: "当前用户菜单", description: "返回指定用户在指定租户下可见的菜单。" })
  @ApiQuery({ name: "sub", required: true, description: "用户 subject" })
  @ApiQuery({ name: "tenantId", required: true, description: "租户 ID" })
  async currentMenus(@Query("sub") sub?: string, @Query("tenantId") tenantId?: string) {
    const parsed = new ZodValidationPipe(AccessQuerySchema).transform({ sub, tenantId });
    const access = await this.access.currentAccess(parsed as ReturnType<typeof AccessQuerySchema.parse>);
    return access.menus;
  }
}
