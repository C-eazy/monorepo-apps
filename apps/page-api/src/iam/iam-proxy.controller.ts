import type { Session } from "@ai-admin/auth-kit";
import { All, Body, Controller, ForbiddenException, Req, Res } from "@nestjs/common";
import { ApiBody, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { AuthService } from "../auth/auth.service";
import { CurrentUser } from "../auth/public.decorator";

/** Studio 的编辑器权限页走这里。只读要 iam.read，改动要 iam.grant，授权人取当前登录的人。 */
@ApiTags("设计器权限代理")
@ApiCookieAuth("ai_admin_studio_session")
@Controller("iam")
export class IamProxyController {
  constructor(private readonly auth: AuthService) {}

  @All("*path")
  @ApiOperation({
    summary: "转发到 permission-api",
    description: "Studio 的编辑器权限页走这里。只读要 iam.read，改动要 iam.grant，授权人取当前登录的人。",
  })
  @ApiParam({ name: "path", description: "下游路径，例如 subjects、roles、grants" })
  @ApiBody({ required: false, schema: { type: "object", additionalProperties: true } })
  async forward(
    @CurrentUser() user: Session,
    @Req() req: Request,
    @Res() res: Response,
    @Body() body: unknown,
  ) {
    const action = req.method === "GET" ? "iam.read" : "iam.grant";
    if (!(await this.auth.can(user.sub, action))) {
      throw new ForbiddenException(action === "iam.read" ? "没有查看编辑器权限的权限" : "没有分配编辑器权限的权限");
    }
    const path = req.originalUrl.replace(/^.*?\/iam(?=\/|$)/, "");
    const payload =
      req.method === "GET" || req.method === "DELETE"
        ? undefined
        : body && typeof body === "object" && !Array.isArray(body)
          ? { ...body, createdBySub: user.sub }
          : body;
    const result = await this.auth.callPermissionApi(req.method, path, payload);
    res.status(result.status).json(result.body);
  }
}
