import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { apiEnvelope } from "./api-envelope";

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const request = host.switchToHttp().getRequest<Request>();
    const response = host.switchToHttp().getResponse<Response>();
    if (response.headersSent) {
      if (!response.writableEnded) {
        response.end();
      }
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === "string") {
        response.status(status).json(apiEnvelope(request, response, status, body, null));
        return;
      }
      const record = body as { message?: unknown; errors?: unknown };
      const message =
        typeof record.message === "string" ? record.message : exception.message;
      response.status(status).json(
        apiEnvelope(request, response, status, message, record.errors !== undefined ? { errors: record.errors } : null),
      );
      return;
    }

    console.error(exception);
    response.status(500).json(apiEnvelope(request, response, 500, "服务器错误", null));
  }
}
