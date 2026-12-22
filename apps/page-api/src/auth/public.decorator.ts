import { createParamDecorator, type ExecutionContext, SetMetadata } from "@nestjs/common";
import type { Session } from "@ai-admin/auth-kit";

export const PUBLIC_ROUTE = "auth:public";

/** 不要求登录的接口 */
export const Public = () => SetMetadata(PUBLIC_ROUTE, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<{ user: Session }>().user,
);
