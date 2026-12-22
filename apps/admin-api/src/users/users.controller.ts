import { Controller, Get } from "@nestjs/common";
import { AuthService, type ClientSession } from "../auth/auth.service";
import { CurrentUser } from "../auth/public.decorator";

@Controller("users")
export class UsersController {
  constructor(private readonly auth: AuthService) {}

  @Get("profile")
  async profile(@CurrentUser() user: ClientSession) {
    const access = await this.auth.currentAccess(user.sub, user.tenantId);
    return {
      sub: user.sub,
      name: user.name,
      email: user.email,
      tenantId: user.tenantId,
      codes: access.codes,
    };
  }
}
