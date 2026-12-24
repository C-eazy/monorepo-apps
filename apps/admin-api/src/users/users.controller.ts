import { AccountDirectory, type DirectoryUser } from "@ai-admin/auth-kit";
import { Body, Controller, Get, HttpException, Param, Patch, Post, ServiceUnavailableException } from "@nestjs/common";
import { ApiBody, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import { AuthService, type ClientSession } from "../auth/auth.service";
import { CurrentUser, SessionOnly } from "../auth/public.decorator";
import { AccountStatusDto, CreateAccountDto, RegisterMemberDto } from "./users.swagger";

@ApiTags("成员账号")
@ApiCookieAuth("ai_admin_client_session")
@SessionOnly()
@Controller("users")
export class UsersController {
  constructor(private readonly auth: AuthService) {}

  private readonly directory = new AccountDirectory((message, status) => new HttpException(message, status));

  private readonly save = async ({ sub, displayName, email }: DirectoryUser) => {
    const { body } = await this.auth.callAccessApi("PUT", `/subjects/${encodeURIComponent(sub)}`, { displayName, email });
    if (body?.code !== 0) throw new ServiceUnavailableException(body?.msg || "成员登记失败");
    return body.data;
  };

  @Get("accounts")
  @ApiOperation({ summary: "列出账号", description: "需要 access.user.read。有写权限时返回完整目录。" })
  async accounts(@CurrentUser() user: ClientSession) {
    await this.auth.assertAny(user.sub, user.tenantId, ["access.user.read"], "没有查看成员的权限");
    return this.directory.list(user.sub, await this.auth.can(user.sub, user.tenantId, "access.user.write"));
  }

  @Post("members")
  @ApiOperation({ summary: "登记已有账号为成员", description: "需要 access.user.write。按登录名查找 Keycloak 账号并写入当前租户。" })
  @ApiBody({ type: RegisterMemberDto })
  async register(@CurrentUser() user: ClientSession, @Body() input: { username: string }) {
    await this.auth.assertAny(user.sub, user.tenantId, ["access.user.write"], "没有登记成员的权限");
    return this.directory.register(input, this.save);
  }

  @Post("accounts")
  @ApiOperation({ summary: "创建账号", description: "需要 access.user.write。在 Keycloak 创建账号，并登记为当前租户成员。" })
  @ApiBody({ type: CreateAccountDto })
  async create(@CurrentUser() user: ClientSession, @Body() input: Record<string, unknown>) {
    await this.auth.assertAny(user.sub, user.tenantId, ["access.user.write"], "没有创建账号的权限");
    return this.directory.create(user.sub, input, this.save);
  }

  @Patch("accounts/:sub")
  @ApiOperation({ summary: "启用或停用账号", description: "需要 access.user.write。不能改本人、平台管理员或服务账号。" })
  @ApiParam({ name: "sub", description: "Keycloak 用户 ID" })
  @ApiBody({ type: AccountStatusDto })
  async status(@CurrentUser() user: ClientSession, @Param("sub") sub: string, @Body("enabled") enabled: unknown) {
    await this.auth.assertAny(user.sub, user.tenantId, ["access.user.write"], "没有管理账号的权限");
    return this.directory.setEnabled(user.sub, sub, enabled);
  }

  @Get("profile")
  @ApiOperation({ summary: "当前登录用户", description: "返回会话信息和当前租户下的权限点。" })
  async profile(@CurrentUser() user: ClientSession) {
    const codes = await this.auth.currentCodes(user.sub, user.tenantId);
    return {
      sub: user.sub,
      name: user.name,
      email: user.email,
      tenantId: user.tenantId,
      codes,
    };
  }
}
