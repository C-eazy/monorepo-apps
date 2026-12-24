import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { AuthService, type ClientSession } from "./auth.service";
import { PUBLIC_ROUTE, SESSION_ONLY } from "./public.decorator";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [context.getHandler(), context.getClass()]);
    if (isPublic) {
      return true;
    }
    const request = context.switchToHttp().getRequest<Request & { user?: unknown }>();
    const proxyToken = request.headers["x-studio-proxy"];
    const expected = process.env.STUDIO_PROXY_TOKEN?.trim();
    const sessionOnly = this.reflector.getAllAndOverride<boolean>(SESSION_ONLY, [context.getHandler(), context.getClass()]);
    if (!sessionOnly && expected && typeof proxyToken === "string" && proxyToken === expected) {
      const subHeader = request.headers["x-studio-sub"];
      const sub = typeof subHeader === "string" && subHeader.trim() ? subHeader.trim() : "studio";
      request.user = {
        sub,
        name: "Studio",
        email: null,
        tenantId: process.env.DEFAULT_TENANT_ID?.trim() || "00000000-0000-4000-8000-000000000001",
      } as ClientSession;
      return true;
    }
    const session = this.auth.flow.session<{ tenantId?: string }>(request);
    if (!session?.tenantId) {
      throw new UnauthorizedException("未登录");
    }
    request.user = session as ClientSession;
    return true;
  }
}
