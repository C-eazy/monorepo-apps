import { createParamDecorator, type ExecutionContext, SetMetadata } from "@nestjs/common";
import type { ClientSession } from "./auth.service";

export const PUBLIC_ROUTE = "auth:public";
export const SESSION_ONLY = "auth:session-only";
export const SessionOnly = () => SetMetadata(SESSION_ONLY, true);

/** 不要求登录的接口 */
export const Public = () => SetMetadata(PUBLIC_ROUTE, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<{ user: ClientSession }>().user,
);
