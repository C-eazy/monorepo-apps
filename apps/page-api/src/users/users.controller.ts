import type { Session } from "@ai-admin/auth-kit";
import { Controller, Get } from "@nestjs/common";
import { AuthService } from "../auth/auth.service";
import { CurrentUser } from "../auth/public.decorator";

@Controller("users")
export class UsersController {
  constructor(private readonly auth: AuthService) {}

  @Get("profile")
  async profile(@CurrentUser() user: Session) {
    return {
      sub: user.sub,
      name: user.name,
      email: user.email,
      canManageAccess: await this.auth.can(user.sub, "iam.read").catch(() => false),
    };
  }
}
