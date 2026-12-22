import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";

export type ApiEnvelope<T> = {
  code: number;
  msg: string;
  data: T;
  requestId: string;
  requestTime: string;
};

export function readRequestId(request: Request) {
  const header = request.headers["x-request-id"];
  const value = Array.isArray(header) ? header[0] : header;
  return value?.trim() || randomUUID();
}

export function apiEnvelope<T>(request: Request, response: Response, code: number, msg: string, data: T): ApiEnvelope<T> {
  const requestId = readRequestId(request);
  response.setHeader("X-Request-Id", requestId);
  return {
    code,
    msg,
    data,
    requestId,
    requestTime: new Date().toISOString(),
  };
}

export function isApiOk<T>(body: ApiEnvelope<T> | null | undefined): body is ApiEnvelope<T> {
  return body?.code === 0;
}
