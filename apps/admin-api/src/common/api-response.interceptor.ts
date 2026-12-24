import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { map, type Observable } from "rxjs";
import { apiEnvelope } from "./api-envelope";
import { formatDates } from "./format-dates";
import { SKIP_ENVELOPE } from "./skip-envelope";

@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const skip =
      Reflect.getMetadata(SKIP_ENVELOPE, context.getHandler()) || Reflect.getMetadata(SKIP_ENVELOPE, context.getClass());
    if (skip) {
      return next.handle();
    }
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    return next.handle().pipe(map((data) => apiEnvelope(request, response, 0, "ok", formatDates(data ?? null))));
  }
}
