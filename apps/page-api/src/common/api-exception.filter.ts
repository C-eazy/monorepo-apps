import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
} from "@nestjs/common";
import type { Response } from "express";

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === "string") {
        response.status(status).json({ success: false, message: body });
        return;
      }
      const record = body as { message?: unknown; errors?: unknown };
      const message =
        typeof record.message === "string" ? record.message : exception.message;
      response.status(status).json({
        success: false,
        message,
        ...(record.errors !== undefined ? { errors: record.errors } : {}),
      });
      return;
    }

    console.error(exception);
    response.status(500).json({ success: false, message: "服务器错误" });
  }
}
