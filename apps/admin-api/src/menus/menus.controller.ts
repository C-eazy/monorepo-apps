import { Controller, Get } from "@nestjs/common";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthService, type ClientSession } from "../auth/auth.service";
import { CurrentUser } from "../auth/public.decorator";

@ApiTags("菜单")
@ApiCookieAuth("ai_admin_client_session")
@Controller("menus")
export class MenusController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  @ApiOperation({ summary: "当前用户菜单", description: "按当前会话的租户和角色返回可见菜单。" })
  list(@CurrentUser() user: ClientSession) {
    return this.auth.currentMenus(user.sub, user.tenantId);
  }
}
