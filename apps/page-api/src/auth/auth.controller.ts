import type { Session } from "@ai-admin/auth-kit";
import { BadRequestException, Body, Controller, Get, Header, HttpCode, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { CurrentUser, Public } from "./public.decorator";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get("login")
  login(@Req() req: Request, @Res() res: Response) {
    return this.auth.flow.login(req, res);
  }

  @Public()
  @Get("callback")
  callback(@Req() req: Request, @Res() res: Response) {
    return this.auth.flow.callback(req, res);
  }

  @Get("me")
  async me(@CurrentUser() user: Session) {
    return {
      sub: user.sub,
      name: user.name,
      email: user.email,
      canManageAccess: await this.auth.can(user.sub, "iam.read").catch(() => false),
    };
  }

  @Public()
  @Post("logout")
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.flow.logout(req, res);
  }

  /** Keycloak 后台退出。任一应用退出后，Studio 这边的会话也立刻失效。 */
  @Public()
  @Post("backchannel-logout")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  async backchannelLogout(@Body() body: { logout_token?: unknown }) {
    try {
      await this.auth.flow.backchannelLogout(body?.logout_token);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "退出通知无效");
    }
    return { ok: true };
  }
}
