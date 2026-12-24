import { BadRequestException, Body, Controller, Get, Header, HttpCode, Post, Req, Res } from "@nestjs/common";
import { ApiBody, ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { BackchannelLogoutDto } from "./auth.swagger";
import { Public } from "./public.decorator";

@ApiTags("登录")
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get("login")
  @ApiOperation({ summary: "跳转 Keycloak 登录", description: "浏览器打开后会重定向到 Keycloak，登录成功后写入会话 Cookie。" })
  login(@Req() req: Request, @Res() res: Response) {
    return this.auth.flow.login(req, res);
  }

  @Public()
  @Get("callback")
  @ApiOperation({ summary: "登录回调", description: "Keycloak 登录完成后回到这里，写入会话并跳回 Studio。" })
  callback(@Req() req: Request, @Res() res: Response) {
    return this.auth.flow.callback(req, res);
  }

  @Public()
  @Post("logout")
  @ApiCookieAuth("ai_admin_studio_session")
  @ApiOperation({ summary: "退出登录", description: "清除当前会话 Cookie。" })
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.flow.logout(req, res);
  }

  /** Keycloak 后台退出。任一应用退出后，Studio 这边的会话也立刻失效。 */
  @Public()
  @Post("backchannel-logout")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiOperation({ summary: "Keycloak 后台退出通知", description: "任一应用退出后，Studio 这边的会话也立刻失效。" })
  @ApiBody({ type: BackchannelLogoutDto })
  async backchannelLogout(@Body() body: { logout_token?: unknown }) {
    try {
      await this.auth.flow.backchannelLogout(body?.logout_token);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : "退出通知无效");
    }
    return { ok: true };
  }
}
