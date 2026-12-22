import type { Spec } from "@ai-admin/page-schema";

const PAGE_API_BASE = "/page-api";

export type PublishedPageSummary = {
  id: string;
  key: string;
  name: string;
  publishedVersion: number | null;
  updatedAt: string;
};

export type PublishedPage = PublishedPageSummary & {
  status: string;
  version: number;
  schema: Spec;
  createdAt: string;
};

async function request<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${PAGE_API_BASE}${path}`, {
      headers: { accept: "application/json" },
    });
  } catch {
    throw new Error("页面服务没有连上");
  }
  const body = (await response.json().catch(() => null)) as
    | { code: number; msg?: unknown; data: T }
    | null;
  if (!body || body.code !== 0) {
    const message = body && typeof body.msg === "string" ? body.msg : "页面服务请求失败";
    throw new Error(message);
  }
  return body.data;
}

export function listPublishedPages() {
  return request<PublishedPageSummary[]>("/runtime/pages");
}

export function getPublishedPage(id: string) {
  return request<PublishedPage>(`/runtime/pages/${id}/published`);
}

export function getPublishedPageByKey(key: string) {
  return request<PublishedPage>(`/runtime/pages/by-key/${encodeURIComponent(key)}`);
}
