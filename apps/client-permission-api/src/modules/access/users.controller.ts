import { Controller, Get, Query } from "@nestjs/common";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { AccessService } from "./access.service";
import { AccessQuerySchema } from "./access.schemas";

@Controller("users")
export class UsersController {
  constructor(private readonly access: AccessService) {}

  @Get("profile/access")
  currentAccess(@Query("sub") sub?: string, @Query("tenantId") tenantId?: string) {
    const parsed = new ZodValidationPipe(AccessQuerySchema).transform({ sub, tenantId });
    return this.access.currentAccess(parsed as ReturnType<typeof AccessQuerySchema.parse>);
  }

  @Get("profile/menus")
  async currentMenus(@Query("sub") sub?: string, @Query("tenantId") tenantId?: string) {
    const parsed = new ZodValidationPipe(AccessQuerySchema).transform({ sub, tenantId });
    const access = await this.access.currentAccess(parsed as ReturnType<typeof AccessQuerySchema.parse>);
    return access.menus;
  }
}
