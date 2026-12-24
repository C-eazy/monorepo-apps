import { All, Body, Controller, ForbiddenException, NotFoundException, Req, Res } from "@nestjs/common";
import { ApiBody, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { isApiOk } from "../common/api-envelope";
import { AuthService, type ClientSession } from "../auth/auth.service";
import { CurrentUser } from "../auth/public.decorator";

const uuid = "[0-9a-fA-F-]{36}";

/**
 * 每个接口要哪些权限点。读角色时，用户授权页也要列出角色，所以查看用户授权也能读角色。
 * 角色页要读菜单和套餐，用来勾选角色能进哪些菜单。
 */
function requiredCodes(method: string, pathname: string): string[] | null {
  const write = method !== "GET" && method !== "HEAD";
  if (pathname === "/permissions" || pathname.startsWith("/permissions/")) {
    return write ? ["access.permission.write"] : ["access.permission.read", "access.menu.write"];
  }
  if (pathname === "/menus" || pathname.startsWith("/menus/")) {
    return write ? ["access.menu.write"] : ["access.menu.read", "access.role.read", "access.role.write"];
  }
  if (pathname === "/packages" || pathname.startsWith("/packages/") || pathname.startsWith("/tenants/")) {
    return write ? ["access.package.write"] : ["access.package.read", "access.role.read", "access.role.write"];
  }
  if (pathname === "/roles" || pathname.startsWith("/roles/")) {
    return write ? ["access.role.write"] : ["access.role.read", "access.user.read", "access.user.write"];
  }
  if (pathname === "/subjects" || pathname.startsWith("/subjects/")) {
    return write ? ["access.user.write"] : ["access.user.read"];
  }
  if (pathname === "/userRoles" || pathname.startsWith("/userRoles/")) {
    return write ? ["access.user.write"] : ["access.user.read"];
  }
  return null;
}

/**
 * admin-web 的权限管理页走这里。租户和操作人都以会话为准：
 * 路径里的 tenants/current、查询参数和请求体里的 tenantId 都换成会话里的租户。
 * 改角色或收回授权之前，先确认这条数据属于当前租户。
 */
@ApiTags("权限代理")
@ApiCookieAuth("ai_admin_client_session")
@Controller("access")
export class AccessProxyController {
  constructor(private readonly auth: AuthService) {}

  @All("*path")
  @ApiOperation({
    summary: "转发到 client-permission-api",
    description:
      "admin-web 的权限管理页走这里。先按路径检查权限点，再把 tenants/current、查询参数和请求体里的 tenantId 换成当前会话租户。",
  })
  @ApiParam({ name: "path", description: "下游路径，例如 permissions、roles、userRoles" })
  @ApiBody({ required: false, schema: { type: "object", additionalProperties: true } })
  async forward(
    @CurrentUser() user: ClientSession,
    @Req() req: Request,
    @Res() res: Response,
    @Body() body: unknown,
  ) {
    const url = new URL(req.originalUrl.replace(/^.*?\/access(?=\/|$)/, ""), "http://local");
    const codes = requiredCodes(req.method, url.pathname);
    if (!codes) {
      throw new ForbiddenException("没有这个接口的权限");
    }
    await this.auth.assertAny(user.sub, user.tenantId, codes, "没有这个操作的权限");
    await this.assertOwned(user.tenantId, req.method, url.pathname);

    const pathname = url.pathname.replace(/^\/tenants\/current(?=\/|$)/, `/tenants/${user.tenantId}`);
    if (url.searchParams.has("tenantId")) {
      url.searchParams.set("tenantId", user.tenantId);
    }
    const payload =
      req.method === "GET" || req.method === "DELETE"
        ? undefined
        : body && typeof body === "object" && !Array.isArray(body)
          ? {
              ...body,
              ...("tenantId" in body ? { tenantId: user.tenantId } : {}),
              createdBySub: user.sub,
              updatedBySub: user.sub,
            }
          : body;
    const result = await this.auth.callAccessApi(req.method, `${pathname}${url.search}`, payload);
    res.status(result.status).json(result.body);
  }

  /** 角色和授权的修改地址里只有记录 ID，要先确认它属于当前租户。 */
  private async assertOwned(tenantId: string, method: string, pathname: string) {
    if (method === "GET" || method === "HEAD") {
      return;
    }
    const role = pathname.match(new RegExp(`^/roles/(${uuid})(?:/menus)?$`));
    if (role) {
      const listed = await this.auth.callAccessApi<{ id: string }[]>("GET", `/roles?tenantId=${tenantId}`);
      const ids = isApiOk(listed.body) ? listed.body.data.map((item) => item.id) : [];
      if (!ids.includes(role[1])) {
        throw new NotFoundException("角色不存在");
      }
      return;
    }
    const assignment = pathname.match(new RegExp(`^/userRoles/(${uuid})$`));
    if (assignment) {
      const listed = await this.auth.callAccessApi<{ id: string }[]>("GET", `/userRoles?tenantId=${tenantId}`);
      const ids = isApiOk(listed.body) ? listed.body.data.map((item) => item.id) : [];
      if (!ids.includes(assignment[1])) {
        throw new NotFoundException("角色分配不存在");
      }
    }
  }
}
