import { Controller, Get } from "@nestjs/common";
import { AuthService, type ClientSession } from "../auth/auth.service";
import { CurrentUser } from "../auth/public.decorator";

@Controller("menus")
export class MenusController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  list(@CurrentUser() user: ClientSession) {
    return this.auth.currentMenus(user.sub, user.tenantId);
  }
}
